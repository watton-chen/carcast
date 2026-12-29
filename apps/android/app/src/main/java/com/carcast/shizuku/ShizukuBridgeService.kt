package com.carcast.shizuku

import android.annotation.SuppressLint
import android.content.AttributionSource
import android.content.Context
import android.content.ContextWrapper
import android.graphics.Rect
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioRecord
import android.media.MediaRecorder
import android.os.Build
import android.os.IBinder
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.system.Os
import android.view.Display
import android.view.InputDevice
import android.view.InputEvent
import android.view.KeyCharacterMap
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import androidx.annotation.Keep
import dalvik.system.PathClassLoader
import java.io.BufferedReader
import java.io.InputStreamReader
import java.util.concurrent.TimeUnit
import kotlin.system.exitProcess

/**
 * 运行在 Shizuku UID 2000 (com.android.shell) 独立进程中的远程服务。
 * 关键点：通过 ShellFakeContext (packageName="com.android.shell") + 反射 DisplayManager(Context)
 * 绕过 Android 12~15 DisplayManagerService 对 callingUid(2000) 与 packageName 的一致性校验。
 */
@Keep
class ShizukuBridgeService : IShizukuBridge.Stub {

    private var appContext: Context? = null
    private var virtualDisplay: VirtualDisplay? = null
    private val touchLock = Any()
    private var activeDownTime: Long = 0L
    private var virtualWidth: Int = 1600
    private var virtualHeight: Int = 800
    private var activeVirtualDisplayId: Int = -1
    @Volatile
    private var activeVirtualCaps: VirtualDisplayPowerPolicy.Capabilities? = null
    @Volatile
    private var physicalScreenTurnedOff: Boolean = false
    @Volatile
    private var screenTimeoutGuardActive: Boolean = false
    @Volatile
    private var cachedDisplayControlClass: Class<*>? = null
    @Volatile
    private var displayControlInitAttempted: Boolean = false
    @Volatile
    private var displayControlInitError: String = ""
    @Volatile
    private var keepActiveRunning: Boolean = false
    @Volatile
    private var keepActiveThread: Thread? = null
    @Volatile
    private var cachedPowerManagerIface: Any? = null
    @Volatile
    private var cachedDisplayManagerIface: Any? = null
    @Volatile
    private var cachedAtmIface: Any? = null
    private val savedGlobalSettings = LinkedHashMap<String, String>()
    private val savedPowerSettings = LinkedHashMap<Pair<String, String>, String>()

    @Volatile
    private var lastErrorMsg: String = ""

    @Volatile
    private var audioStreamRunning: Boolean = false

    @Volatile
    private var activeAudioRecord: AudioRecord? = null

    @Volatile
    private var activeAudioPolicy: Any? = null

    @Volatile
    private var activeAudioWritePfd: ParcelFileDescriptor? = null

    @Keep
    constructor() : super()

    @Keep
    constructor(context: Context) : super() {
        this.appContext = context
    }

    override fun destroy() {
        stopAudioStream()
        if (physicalScreenTurnedOff || screenTimeoutGuardActive) {
            runCatching { setPhysicalScreenPower(true) }
            runCatching { restoreScreenOffTimeoutGuard() }
        }
        releaseVirtualDisplay()
        restoreGlobalSettings()
        exitProcess(0)
    }

    override fun ping(): Int = 2000

    override fun getLastError(): String = lastErrorMsg

    @SuppressLint("PrivateApi", "DiscouragedPrivateApi")
    override fun createVirtualDisplay(
        name: String,
        width: Int,
        height: Int,
        dpi: Int,
        surface: Surface?
    ): Int {
        releaseVirtualDisplay()
        lastErrorMsg = ""
        if (surface == null) {
            lastErrorMsg = "surface 为空"
            return -1
        }

        val errors = mutableListOf<String>()
        val dmList = buildShellDisplayManagers(errors)
        if (dmList.isEmpty()) {
            lastErrorMsg = "无法构建 shell DisplayManager: ${errors.joinToString(" | ")}"
            return -1
        }

        val flagCandidates = VirtualDisplayPowerPolicy.buildFlagCandidates(Build.VERSION.SDK_INT)

        for ((dmIdx, dm) in dmList.withIndex()) {
            for (flags in flagCandidates) {
                try {
                    val vd = dm.createVirtualDisplay(name, width, height, dpi, surface, flags)
                    if (vd != null) {
                        virtualDisplay = vd
                        virtualWidth = width
                        virtualHeight = height
                        activeVirtualDisplayId = vd.display.displayId
                        val actualFlags = runCatching { vd.display.flags }.getOrDefault(0)
                        val displayState = runCatching { vd.display.state }.getOrDefault(Display.STATE_UNKNOWN)
                        val groupId = queryDisplayGroupId(vd.display)
                        val caps = VirtualDisplayPowerPolicy.Capabilities(
                            requestedFlags = flags,
                            actualDisplayFlags = actualFlags,
                            displayGroupId = groupId,
                            displayState = displayState
                        )
                        activeVirtualCaps = caps
                        lastErrorMsg = caps.formatSummary()
                        startVirtualDisplayKeepActiveLoop()
                        return activeVirtualDisplayId
                    } else {
                        errors += "dm#$dmIdx(flags=$flags)->null"
                    }
                } catch (t: Throwable) {
                    val root = t.cause ?: t
                    errors += "dm#$dmIdx(flags=$flags)->${root.javaClass.simpleName}:${root.message}"
                }
            }
        }

        lastErrorMsg = errors.take(4).joinToString(" ; ")
        return -1
    }

    @SuppressLint("PrivateApi", "DiscouragedPrivateApi")
    private fun buildShellDisplayManagers(errors: MutableList<String>): List<DisplayManager> {
        val result = mutableListOf<DisplayManager>()
        val baseCtx = appContext ?: resolveSystemContext(errors)
        if (baseCtx == null) {
            errors += "baseCtx=null"
            return result
        }

        // 策略 1：正牌 com.android.shell PackageContext + ShellFakeContext
        runCatching {
            val shellPkgCtx = baseCtx.createPackageContext(
                "com.android.shell",
                Context.CONTEXT_INCLUDE_CODE or Context.CONTEXT_IGNORE_SECURITY
            )
            val wrapped = ShellFakeContext(shellPkgCtx)
            val ctor = DisplayManager::class.java.getDeclaredConstructor(Context::class.java)
            ctor.isAccessible = true
            result += ctor.newInstance(wrapped)
        }.onFailure {
            errors += "pkgCtx:${it.javaClass.simpleName}:${it.message}"
        }

        // 策略 2：直接对 systemContext 套 ShellFakeContext + DisplayManager(Context)
        runCatching {
            val wrapped = ShellFakeContext(baseCtx)
            val ctor = DisplayManager::class.java.getDeclaredConstructor(Context::class.java)
            ctor.isAccessible = true
            result += ctor.newInstance(wrapped)
        }.onFailure {
            errors += "fakeCtx:${it.javaClass.simpleName}:${it.message}"
        }

        // 策略 3：systemContext 默认 DisplayManager
        runCatching {
            (baseCtx.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager)?.let {
                result += it
            }
        }
        return result
    }

    override fun resizeVirtualDisplay(width: Int, height: Int, dpi: Int) {
        virtualWidth = width
        virtualHeight = height
        runCatching { virtualDisplay?.resize(width, height, dpi) }
    }

    override fun releaseVirtualDisplay() {
        stopVirtualDisplayKeepActiveLoop()
        val oldId = activeVirtualDisplayId
        if (oldId > 0) {
            runCatching { prepareLandscapeVirtualDisplay(oldId, false) }
        } else {
            runCatching { restoreGlobalSettings() }
        }
        activeVirtualDisplayId = -1
        activeVirtualCaps = null
        runCatching { virtualDisplay?.release() }
        virtualDisplay = null
    }

    override fun injectTouch(displayId: Int, action: Int, x: Float, y: Float): Boolean {
        synchronized(touchLock) {
            val now = SystemClock.uptimeMillis()
            if (action == MotionEvent.ACTION_DOWN || activeDownTime == 0L) {
                activeDownTime = now
            }
            val event = MotionEvent.obtain(activeDownTime, now, action, x, y, 0)
            event.source = InputDevice.SOURCE_TOUCHSCREEN
            setEventDisplayId(event, displayId)
            val ok = injectInputEvent(event)
            event.recycle()
            if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_CANCEL) {
                activeDownTime = 0L
            }
            return ok
        }
    }

    override fun injectMultiTouch(
        displayId: Int,
        actionMasked: Int,
        actionIndex: Int,
        pointerIds: IntArray?,
        xs: FloatArray?,
        ys: FloatArray?
    ): Boolean {
        if (pointerIds == null || xs == null || ys == null) return false
        val count = minOf(pointerIds.size, xs.size, ys.size).coerceAtMost(5)
        if (count <= 0) return false
        synchronized(touchLock) {
            val now = SystemClock.uptimeMillis()
            if (actionMasked == MotionEvent.ACTION_DOWN || activeDownTime == 0L) {
                activeDownTime = now
            }
            val safeIndex = actionIndex.coerceIn(0, count - 1)
            val packedAction = when (actionMasked) {
                MotionEvent.ACTION_POINTER_DOWN,
                MotionEvent.ACTION_POINTER_UP ->
                    actionMasked or (safeIndex shl MotionEvent.ACTION_POINTER_INDEX_SHIFT)
                else -> actionMasked
            }
            val props = Array(count) { i ->
                MotionEvent.PointerProperties().apply {
                    id = pointerIds[i]
                    toolType = MotionEvent.TOOL_TYPE_FINGER
                }
            }
            val coords = Array(count) { i ->
                MotionEvent.PointerCoords().apply {
                    x = xs[i]
                    y = ys[i]
                    pressure = 1.0f
                    size = 1.0f
                }
            }
            val event = MotionEvent.obtain(
                activeDownTime,
                now,
                packedAction,
                count,
                props,
                coords,
                0,
                0,
                1.0f,
                1.0f,
                0,
                0,
                InputDevice.SOURCE_TOUCHSCREEN,
                0
            )
            setEventDisplayId(event, displayId)
            val ok = injectInputEvent(event)
            event.recycle()
            if (actionMasked == MotionEvent.ACTION_UP || actionMasked == MotionEvent.ACTION_CANCEL) {
                activeDownTime = 0L
            }
            return ok
        }
    }

    @SuppressLint("PrivateApi")
    private fun getActivityTaskManagerIface(): Any? {
        cachedAtmIface?.let { return it }
        return runCatching {
            val atmCls = Class.forName("android.app.ActivityTaskManager")
            atmCls.getMethod("getService").invoke(null)?.also {
                cachedAtmIface = it
            }
        }.getOrNull() ?: runCatching {
            val sm = Class.forName("android.os.ServiceManager")
            val binder = sm.getMethod("getService", String::class.java).invoke(null, "activity_task") as? IBinder
                ?: return@runCatching null
            val stub = Class.forName("android.app.IActivityTaskManager\$Stub")
            stub.getMethod("asInterface", IBinder::class.java).invoke(null, binder)?.also {
                cachedAtmIface = it
            }
        }.getOrNull()
    }

    override fun listRunningTasks(): String {
        val raw = readCmdOutput(listOf("dumpsys", "activity", "activities"))
        val parsed = VirtualDesktopLayout.parseDumpsysRunningTasks(raw)
        return VirtualDesktopLayout.encodeTaskEntries(parsed)
    }

    override fun moveTaskToDisplay(
        taskId: Int,
        targetDisplayId: Int,
        windowingMode: Int,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int
    ): Boolean {
        if (taskId <= 0 || targetDisplayId < 0) return false
        if (targetDisplayId > 0 && windowingMode == VirtualDesktopLayout.WINDOWING_MODE_FREEFORM) {
            applyGlobalCarDisplayTuning()
        }
        var moved = false
        val atm = getActivityTaskManagerIface()
        if (atm != null) {
            moved = runCatching {
                val m = atm.javaClass.getMethod(
                    "moveRootTaskToDisplay",
                    Int::class.javaPrimitiveType,
                    Int::class.javaPrimitiveType
                )
                m.invoke(atm, taskId, targetDisplayId)
                true
            }.getOrDefault(false)
            if (!moved) {
                moved = runCatching {
                    val m = atm.javaClass.getMethod(
                        "moveStackToDisplay",
                        Int::class.javaPrimitiveType,
                        Int::class.javaPrimitiveType
                    )
                    m.invoke(atm, taskId, targetDisplayId)
                    true
                }.getOrDefault(false)
            }
        }
        if (!moved) {
            moved = runCmdArgs(listOf("am", "display", "move-stack", taskId.toString(), targetDisplayId.toString()))
        }
        if (!moved) return false
        val hasBounds = right > left && bottom > top
        if (windowingMode == VirtualDesktopLayout.WINDOWING_MODE_FREEFORM && hasBounds) {
            resizeTaskBounds(taskId, windowingMode, left, top, right, bottom)
        } else if (windowingMode == VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN) {
            resizeTaskBounds(taskId, VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN, 0, 0, 0, 0)
        }
        return true
    }

    override fun resizeTaskBounds(
        taskId: Int,
        windowingMode: Int,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int
    ): Boolean {
        if (taskId <= 0) return false
        val hasBounds = right > left && bottom > top
        val wantFreeform = windowingMode == VirtualDesktopLayout.WINDOWING_MODE_FREEFORM && hasBounds
        if (wantFreeform) {
            applyGlobalCarDisplayTuning()
        }
        val atm = getActivityTaskManagerIface()
        var ok = false
        if (atm != null) {
            runCatching {
                val m = atm.javaClass.getMethod(
                    "setTaskWindowingMode",
                    Int::class.javaPrimitiveType,
                    Int::class.javaPrimitiveType,
                    Boolean::class.javaPrimitiveType
                )
                m.invoke(atm, taskId, if (wantFreeform) 5 else 1, true)
                ok = true
            }
            if (wantFreeform) {
                val rect = Rect(left, top, right, bottom)
                val resized = runCatching {
                    val m = atm.javaClass.getMethod(
                        "resizeTask",
                        Int::class.javaPrimitiveType,
                        Rect::class.java,
                        Int::class.javaPrimitiveType
                    )
                    m.invoke(atm, taskId, rect, 0)
                    true
                }.getOrDefault(false)
                if (resized) ok = true
            } else {
                // 恢复全屏时清空自由窗口 bounds
                runCatching {
                    val m = atm.javaClass.getMethod(
                        "resizeTask",
                        Int::class.javaPrimitiveType,
                        Rect::class.java,
                        Int::class.javaPrimitiveType
                    )
                    m.invoke(atm, taskId, null, 0)
                    ok = true
                }
            }
        }
        if (wantFreeform && !ok) {
            ok = runCmdArgs(
                listOf("am", "task", "resize", taskId.toString(), left.toString(), top.toString(), right.toString(), bottom.toString())
            )
        }
        return ok
    }

    override fun launchAppWithBounds(
        packageName: String,
        activityName: String,
        displayId: Int,
        windowingMode: Int,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int
    ): Boolean {
        val safeRegex = Regex("^[A-Za-z0-9._/$]+$")
        if (!safeRegex.matches(packageName) || (activityName.isNotEmpty() && !safeRegex.matches(activityName))) {
            lastErrorMsg = "非法组件名"
            return false
        }
        val targetDisplay = if (displayId > 0) displayId else 0
        val hasBounds = right > left && bottom > top
        val wantFreeform = targetDisplay > 0 && windowingMode == VirtualDesktopLayout.WINDOWING_MODE_FREEFORM && hasBounds
        if (wantFreeform) {
            applyGlobalCarDisplayTuning()
        }

        // 优先无损复用活体任务（手机主屏或副屏已有运行实例 -> 零重启搬运并套用窗口矩形）
        val tasks = VirtualDesktopLayout.parseDumpsysRunningTasks(readCmdOutput(listOf("dumpsys", "activity", "activities")))
        val live = tasks.firstOrNull { it.packageName == packageName && it.displayId == targetDisplay }
            ?: tasks.firstOrNull { it.packageName == packageName }
        if (live != null && targetDisplay > 0) {
            val moved = if (live.displayId == targetDisplay) {
                resizeTaskBounds(live.taskId, if (wantFreeform) 5 else 1, left, top, right, bottom)
            } else {
                moveTaskToDisplay(live.taskId, targetDisplay, if (wantFreeform) 5 else 1, left, top, right, bottom)
            }
            if (moved) {
                // 确保该任务置顶获得焦点
                val component = resolveLauncherComponent(packageName, activityName)
                if (component.isNotEmpty()) {
                    runCmdWithOutput(
                        listOf(
                            "am", "start",
                            "--display", targetDisplay.toString(),
                            "-a", "android.intent.action.MAIN",
                            "-c", "android.intent.category.LAUNCHER",
                            "-f", "0x10200000",
                            "--activity-reorder-to-front",
                            "-n", component
                        )
                    )
                }
                if (wantFreeform) {
                    resizeTaskBounds(live.taskId, 5, left, top, right, bottom)
                }
                return true
            }
        }

        // 冷启动到目标副屏，再捕获新任务 taskId 套用精确坐标
        val launched = launchAppWithMode(packageName, activityName, targetDisplay, if (wantFreeform) 5 else 1)
        if (!launched) return false
        if (wantFreeform) {
            for (attempt in 0 until 4) {
                Thread.sleep(if (attempt == 0) 180L else 140L)
                val fresh = VirtualDesktopLayout.parseDumpsysRunningTasks(readCmdOutput(listOf("dumpsys", "activity", "activities")))
                val found = fresh.firstOrNull { it.packageName == packageName && it.displayId == targetDisplay }
                    ?: fresh.firstOrNull { it.packageName == packageName }
                if (found != null) {
                    resizeTaskBounds(found.taskId, 5, left, top, right, bottom)
                    break
                }
            }
        }
        return true
    }

    override fun removeTask(taskId: Int): Boolean {
        if (taskId <= 0) return false
        val atm = getActivityTaskManagerIface()
        if (atm != null) {
            val ok = runCatching {
                val m = atm.javaClass.getMethod("removeTask", Int::class.javaPrimitiveType)
                (m.invoke(atm, taskId) as? Boolean) ?: true
            }.getOrDefault(false)
            if (ok) return true
        }
        return runCmdArgs(listOf("am", "task", "remove", taskId.toString()))
    }

    override fun injectKey(displayId: Int, keyCode: Int): Boolean {
        val now = SystemClock.uptimeMillis()
        val down = KeyEvent(
            now, now, KeyEvent.ACTION_DOWN, keyCode, 0, 0,
            KeyCharacterMap.VIRTUAL_KEYBOARD, 0, 0, InputDevice.SOURCE_KEYBOARD
        )
        val up = KeyEvent(
            now, now + 20L, KeyEvent.ACTION_UP, keyCode, 0, 0,
            KeyCharacterMap.VIRTUAL_KEYBOARD, 0, 0, InputDevice.SOURCE_KEYBOARD
        )
        setEventDisplayId(down, displayId)
        setEventDisplayId(up, displayId)
        val ok1 = injectInputEvent(down)
        val ok2 = injectInputEvent(up)
        return ok1 && ok2
    }

    private fun waitForBounded(proc: Process, timeoutSeconds: Long = 8L): Int {
        return if (proc.waitFor(timeoutSeconds, TimeUnit.SECONDS)) {
            proc.exitValue()
        } else {
            runCatching { proc.destroyForcibly() }
            -124
        }
    }

    override fun execShell(command: String): String {
        return try {
            val proc = ProcessBuilder("sh", "-c", command)
                .redirectErrorStream(true)
                .start()
            val sb = StringBuilder()
            BufferedReader(InputStreamReader(proc.inputStream)).use { reader ->
                var line = reader.readLine()
                while (line != null && sb.length < 220_000) {
                    sb.append(line).append('\n')
                    line = reader.readLine()
                }
            }
            waitForBounded(proc, 8L)
            sb.toString()
        } catch (e: Exception) {
            "ERR: ${e.message}"
        }
    }

    @SuppressLint("PrivateApi", "DiscouragedPrivateApi", "BlockedPrivateApi", "SoonBlockedPrivateApi")
    override fun setPhysicalScreenPower(on: Boolean): Boolean {
        val mode = if (on) 2 else 0 // SurfaceControl.POWER_MODE_NORMAL = 2, POWER_MODE_OFF = 0
        val errors = mutableListOf<String>()
        val (sourceTag, tokens) = resolvePhysicalDisplayTokens(errors)
        var applied = false
        var usedMethod = sourceTag

        if (tokens.isNotEmpty()) {
            applied = runCatching {
                val scClass = Class.forName("android.view.SurfaceControl")
                val setPower = scClass.getMethod(
                    "setDisplayPowerMode",
                    IBinder::class.java,
                    Int::class.javaPrimitiveType
                )
                for (token in tokens) {
                    setPower.invoke(null, token, mode)
                }
                true
            }.onFailure {
                errors += "setDisplayPowerMode:${it.cause?.javaClass?.simpleName ?: it.javaClass.simpleName}:${it.cause?.message ?: it.message}"
            }.getOrDefault(false)
        }

        // 兜底：若极少数 Android 15+ ROM 屏蔽 SurfaceControl，则回退 IDisplayManager.requestDisplayPower
        if (!applied && Build.VERSION.SDK_INT >= 35) {
            if (requestDisplayPower(Display.DEFAULT_DISPLAY, on)) {
                applied = true
                usedMethod = "IDisplayManager.requestDisplayPower"
            } else {
                errors += "requestDisplayPower(0,$on)=false"
            }
        }

        if (!applied) {
            lastErrorMsg = "物理熄屏失败(sdk=${Build.VERSION.SDK_INT} dcErr=$displayControlInitError): ${errors.joinToString(" | ")}"
            return false
        }

        physicalScreenTurnedOff = !on
        if (!on) {
            // scrcpy 同款防锁屏护航：关闭物理 OLED 后临时延长自动锁屏超时并开启充电常亮，避免 30s 后触发系统锁屏黑车机
            val guardOk = applyScreenOffTimeoutGuard()
            lastErrorMsg = "ok(on=false via=$usedMethod tokens=${tokens.size} timeoutGuard=$guardOk)"
        } else {
            restoreScreenOffTimeoutGuard()
            // OPPO / ColorOS ApolloService 在恢复供电后偶尔背光未刷新，轻推主屏 userActivity 触发亮度重算
            sendUserActivity(Display.DEFAULT_DISPLAY)
            lastErrorMsg = "ok(on=true via=$usedMethod tokens=${tokens.size})"
        }
        return true
    }

    private fun applyScreenOffTimeoutGuard(): Boolean {
        return synchronized(savedPowerSettings) {
            val targets = listOf(
                ("system" to "screen_off_timeout") to "86400000",
                ("global" to "stay_on_while_plugged_in") to "7"
            )
            var anyOk = false
            for ((key, value) in targets) {
                if (!savedPowerSettings.containsKey(key)) {
                    savedPowerSettings[key] = readCmdOutput(listOf("settings", "get", key.first, key.second)).trim()
                }
                if (runCmdArgs(listOf("settings", "put", key.first, key.second, value))) {
                    anyOk = true
                }
            }
            screenTimeoutGuardActive = anyOk
            anyOk
        }
    }

    private fun restoreScreenOffTimeoutGuard() {
        synchronized(savedPowerSettings) {
            for ((key, orig) in savedPowerSettings) {
                if (orig.isEmpty() || orig == "null") {
                    runCmdArgs(listOf("settings", "delete", key.first, key.second))
                } else {
                    runCmdArgs(listOf("settings", "put", key.first, key.second, orig))
                }
            }
            savedPowerSettings.clear()
            screenTimeoutGuardActive = false
        }
    }

    override fun ensureVirtualDisplayAwake(displayId: Int): Boolean {
        val vd = virtualDisplay
        val curId = activeVirtualDisplayId
        if (displayId <= 0 || curId <= 0 || displayId != curId || vd == null) {
            lastErrorMsg = "vd_not_active(req=$displayId cur=$curId)"
            return false
        }
        var caps = activeVirtualCaps
        if (caps != null && caps.displayGroupId < 0) {
            val refreshedGroup = queryDisplayGroupId(vd.display)
            if (refreshedGroup >= 0) {
                caps = caps.copy(displayGroupId = refreshedGroup)
                activeVirtualCaps = caps
            }
        }
        if (caps == null || !caps.canSafelyWakeIndependently) {
            lastErrorMsg = "coupled_default_group(${caps?.formatSummary() ?: "none"})"
            return false
        }
        val stateBefore = runCatching { vd.display.state }.getOrDefault(Display.STATE_UNKNOWN)
        val interactiveBefore = isDisplayInteractive(displayId)
        val woke = if (VirtualDisplayPowerPolicy.shouldWakeIsolatedDisplay(displayId, caps, stateBefore, interactiveBefore)) {
            wakeIsolatedDisplayInternal(displayId)
        } else {
            sendUserActivity(displayId)
        }
        val stateAfter = runCatching { vd.display.state }.getOrDefault(Display.STATE_UNKNOWN)
        val interactiveAfter = isDisplayInteractive(displayId)
        lastErrorMsg = "vd=#$displayId group=${caps.displayGroupId} state=$stateBefore->$stateAfter " +
            "interactive=$interactiveBefore->$interactiveAfter woke=$woke"
        return stateAfter == Display.STATE_ON || interactiveAfter == true
    }

    private fun startVirtualDisplayKeepActiveLoop() {
        stopVirtualDisplayKeepActiveLoop()
        keepActiveRunning = true
        val t = Thread({
            var tick = 0
            try {
                while (keepActiveRunning && activeVirtualDisplayId > 0) {
                    Thread.sleep(3000L)
                    if (!keepActiveRunning) break
                    val vdId = activeVirtualDisplayId
                    val vd = virtualDisplay
                    val caps = activeVirtualCaps
                    if (vdId <= 0 || vd == null) break
                    tick += 1

                    if (caps != null && caps.canSafelyWakeIndependently) {
                        val st = runCatching { vd.display.state }.getOrDefault(Display.STATE_UNKNOWN)
                        val inter = isDisplayInteractive(vdId)
                        if (VirtualDisplayPowerPolicy.shouldWakeIsolatedDisplay(vdId, caps, st, inter)) {
                            wakeIsolatedDisplayInternal(vdId)
                        } else {
                            sendUserActivity(vdId)
                        }
                    }

                    // 仅当未成功写入 24h screen_off_timeout 护航时，才轻推主屏 userActivity（避免 ColorOS ApolloService 误点亮背光）
                    if (physicalScreenTurnedOff && !screenTimeoutGuardActive && tick % 4 == 0) {
                        sendUserActivity(Display.DEFAULT_DISPLAY)
                    }
                }
            } catch (_: InterruptedException) {
                // 正常退出
            } catch (_: Throwable) {
                // 忽略异常以免影响守护进程
            }
        }, "JYCastVdKeepActive")
        t.isDaemon = true
        keepActiveThread = t
        t.start()
    }

    private fun stopVirtualDisplayKeepActiveLoop() {
        keepActiveRunning = false
        val t = keepActiveThread
        keepActiveThread = null
        runCatching { t?.interrupt() }
    }

    private fun wakeIsolatedDisplayInternal(displayId: Int): Boolean {
        if (displayId <= 0) return false
        var anyOk = false
        // 按 scrcpy Device.java 实践：优先通过虚拟键盘向目标 displayId 发送 KEYCODE_WAKEUP + userActivity
        if (injectKey(displayId, KeyEvent.KEYCODE_WAKEUP)) anyOk = true
        if (sendUserActivity(displayId)) anyOk = true
        if (!anyOk && Build.VERSION.SDK_INT >= 35) {
            if (requestDisplayPower(displayId, true)) anyOk = true
        }
        return anyOk
    }

    @SuppressLint("PrivateApi")
    private fun getPowerManagerIface(): Any? {
        cachedPowerManagerIface?.let { return it }
        return runCatching {
            val sm = Class.forName("android.os.ServiceManager")
            val binder = sm.getMethod("getService", String::class.java).invoke(null, "power") as? IBinder
                ?: return@runCatching null
            val stub = Class.forName("android.os.IPowerManager\$Stub")
            stub.getMethod("asInterface", IBinder::class.java).invoke(null, binder)?.also {
                cachedPowerManagerIface = it
            }
        }.getOrNull()
    }

    @SuppressLint("PrivateApi")
    private fun getDisplayManagerIface(): Any? {
        cachedDisplayManagerIface?.let { return it }
        return runCatching {
            val sm = Class.forName("android.os.ServiceManager")
            val binder = sm.getMethod("getService", String::class.java).invoke(null, "display") as? IBinder
                ?: return@runCatching null
            val stub = Class.forName("android.hardware.display.IDisplayManager\$Stub")
            stub.getMethod("asInterface", IBinder::class.java).invoke(null, binder)?.also {
                cachedDisplayManagerIface = it
            }
        }.getOrNull()
    }

    private fun isDisplayInteractive(displayId: Int): Boolean? {
        val pm = getPowerManagerIface() ?: return null
        return runCatching {
            if (Build.VERSION.SDK_INT >= 34) {
                pm.javaClass.getMethod("isDisplayInteractive", Int::class.javaPrimitiveType)
                    .invoke(pm, displayId) as? Boolean
            } else {
                null
            }
        }.getOrNull()
    }

    private fun sendUserActivity(displayId: Int): Boolean {
        val pm = getPowerManagerIface() ?: return false
        val now = SystemClock.uptimeMillis()
        return runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                val m = pm.javaClass.getMethod(
                    "userActivity",
                    Int::class.javaPrimitiveType,
                    Long::class.javaPrimitiveType,
                    Int::class.javaPrimitiveType,
                    Int::class.javaPrimitiveType
                )
                m.invoke(pm, displayId, now, 0, 0)
                true
            } else if (displayId == Display.DEFAULT_DISPLAY) {
                val m = pm.javaClass.getMethod(
                    "userActivity",
                    Long::class.javaPrimitiveType,
                    Int::class.javaPrimitiveType,
                    Int::class.javaPrimitiveType
                )
                m.invoke(pm, now, 0, 0)
                true
            } else {
                false
            }
        }.getOrDefault(false)
    }

    private fun requestDisplayPower(displayId: Int, on: Boolean): Boolean {
        val dm = getDisplayManagerIface() ?: return false
        return runCatching {
            val m = dm.javaClass.getMethod(
                "requestDisplayPower",
                Int::class.javaPrimitiveType,
                Boolean::class.javaPrimitiveType
            )
            (m.invoke(dm, displayId, on) as? Boolean) ?: true
        }.getOrDefault(false)
    }

    @SuppressLint("PrivateApi")
    private fun queryDisplayGroupId(display: Display): Int {
        runCatching {
            val infoCls = Class.forName("android.view.DisplayInfo")
            val info = infoCls.getDeclaredConstructor().newInstance()
            val getInfo = Display::class.java.getMethod("getDisplayInfo", infoCls)
            val ok = (getInfo.invoke(display, info) as? Boolean) ?: false
            if (ok) {
                val f = infoCls.getField("displayGroupId")
                return f.getInt(info)
            }
        }
        runCatching {
            val dm = getDisplayManagerIface() ?: return@runCatching
            val info = dm.javaClass.getMethod("getDisplayInfo", Int::class.javaPrimitiveType)
                .invoke(dm, display.displayId) ?: return@runCatching
            val f = info.javaClass.getField("displayGroupId")
            return f.getInt(info)
        }
        return -1
    }

    override fun launchAppOnDisplay(packageName: String, activityName: String, displayId: Int): Boolean {
        return launchAppWithMode(packageName, activityName, displayId, 1)
    }

    override fun launchAppWithMode(
        packageName: String,
        activityName: String,
        displayId: Int,
        windowingMode: Int
    ): Boolean {
        val safeRegex = Regex("^[A-Za-z0-9._/$]+$")
        if (!safeRegex.matches(packageName) || (activityName.isNotEmpty() && !safeRegex.matches(activityName))) {
            lastErrorMsg = "非法组件名"
            return false
        }
        val targetDisplay = if (displayId > 0) displayId else 0
        if (targetDisplay > 0) {
            if (windowingMode == 5) {
                applyGlobalCarDisplayTuning()
            }
            // 若手机主屏处于非密码锁屏/息屏态且 ROM 拒绝了 ALWAYS_UNLOCKED，轻量唤醒副屏并解除无密锁屏拦截
            runCatching {
                val (kgOk, kgOut) = runCmdWithOutput(listOf("dumpsys", "window", "policy"))
                if (kgOk && (kgOut.contains("mShowingLockscreen=true") || kgOut.contains("isStatusBarKeyguard=true"))) {
                    runCmdWithOutput(listOf("wm", "dismiss-keyguard"))
                }
            }
        }

        val component = resolveLauncherComponent(packageName, activityName)
        if (component.isEmpty()) {
            lastErrorMsg = "未找到可启动入口：$packageName"
            return false
        }

        // 检查目标应用当前是否正被困在手机主屏 (Display 0) 或已在当前虚拟副屏上运行
        val existingDisplay = if (targetDisplay > 0) findPackageTaskDisplay(packageName) else -1

        fun buildAmArgs(forceStop: Boolean, reorderFront: Boolean, withWinMode: Boolean): List<String> {
            val args = mutableListOf("am", "start")
            if (forceStop) args += "-S"
            args += listOf("--display", targetDisplay.toString())
            if (withWinMode && targetDisplay > 0 && windowingMode == 5) {
                args += listOf("--windowingMode", "5")
            }
            args += listOf(
                "-a", "android.intent.action.MAIN",
                "-c", "android.intent.category.LAUNCHER",
                "-f", "0x10200000" // FLAG_ACTIVITY_NEW_TASK | FLAG_ACTIVITY_RESET_TASK_IF_NEEDED
            )
            if (reorderFront) args += "--activity-reorder-to-front"
            args += listOf("-n", component)
            return args
        }

        // 场景 1：应用已在当前虚拟副屏运行 -> 直接置顶切换（不杀进程，保导航/播放进度）
        if (targetDisplay > 0 && existingDisplay == targetDisplay) {
            val (ok, _) = runCmdWithOutput(buildAmArgs(forceStop = false, reorderFront = true, withWinMode = false))
            if (ok) return true
        }

        // 场景 2：应用正运行在手机主屏 Display 0 -> 优先无损迁移任务（零杀进程、保导航/播放进度），失败再降级 -S
        if (targetDisplay > 0 && existingDisplay >= 0 && existingDisplay != targetDisplay) {
            val liveTask = VirtualDesktopLayout.parseDumpsysRunningTasks(
                readCmdOutput(listOf("dumpsys", "activity", "activities"))
            ).firstOrNull { it.packageName == packageName && it.displayId == existingDisplay }
            if (liveTask != null && moveTaskToDisplay(liveTask.taskId, targetDisplay, windowingMode, 0, 0, 0, 0)) {
                runCmdWithOutput(buildAmArgs(forceStop = false, reorderFront = true, withWinMode = false))
                return true
            }
            val (ok, _) = runCmdWithOutput(buildAmArgs(forceStop = true, reorderFront = false, withWinMode = windowingMode == 5))
            if (ok) return true
        }

        // 场景 3：正常冷启动到目标屏
        val (okNormal, outNormal) = runCmdWithOutput(buildAmArgs(forceStop = false, reorderFront = false, withWinMode = windowingMode == 5))
        if (okNormal && !outNormal.contains("Warning: Activity not started", ignoreCase = true)) {
            return true
        }

        // 兜底：若出现 "Warning: Activity not started"（后台任务卡在主屏）或窗口模式被 ROM 拒绝，直接 -S 纯净拉起到虚拟副屏
        val (okForce, _) = runCmdWithOutput(buildAmArgs(forceStop = true, reorderFront = false, withWinMode = false))
        return okForce
    }

    private fun resolveLauncherComponent(packageName: String, hintActivity: String): String {
        val resolved = readCmdOutput(
            listOf(
                "cmd", "package", "resolve-activity",
                "--brief",
                "-a", "android.intent.action.MAIN",
                "-c", "android.intent.category.LAUNCHER",
                packageName
            )
        )
        val candidate = resolved.lineSequence()
            .map { it.trim() }
            .lastOrNull { it.contains("/") && !it.startsWith("priority=") && !it.contains(" ") }
        if (!candidate.isNullOrBlank()) {
            return candidate
        }
        return if (hintActivity.isNotEmpty()) "$packageName/$hintActivity" else ""
    }

    private fun findPackageTaskDisplay(packageName: String): Int {
        val raw = readCmdOutput(listOf("dumpsys", "activity", "activities"))
        if (raw.isBlank()) return -1
        var currentDisplay = -1
        val displayRegex = Regex("""Display #(\d+)""")
        for (rawLine in raw.lineSequence()) {
            val line = rawLine.trim()
            val dm = displayRegex.find(line)
            if (dm != null) {
                currentDisplay = dm.groupValues[1].toIntOrNull() ?: -1
                continue
            }
            if (currentDisplay >= 0 && (line.contains("realActivity=$packageName/") || line.contains(":$packageName ") || line.contains("A=$packageName "))) {
                return currentDisplay
            }
        }
        return -1
    }

    private fun runCmdWithOutput(args: List<String>): Pair<Boolean, String> {
        return runCatching {
            val proc = ProcessBuilder(args).redirectErrorStream(true).start()
            val out = BufferedReader(InputStreamReader(proc.inputStream)).use { it.readText() }
            val code = waitForBounded(proc, 8L)
            val failed = code != 0 ||
                out.contains("Error:", ignoreCase = true) ||
                out.contains("Exception", ignoreCase = true)
            if (failed) {
                lastErrorMsg = if (code == -124) "shell command timed out" else out.take(240)
            }
            (!failed) to out
        }.onFailure {
            lastErrorMsg = it.message ?: "exec failed"
        }.getOrDefault(false to "")
    }

    override fun prepareLandscapeVirtualDisplay(displayId: Int, enable: Boolean): Boolean {
        if (enable) {
            applyGlobalCarDisplayTuning()
            if (displayId <= 0) return true
            val ok1 = runCmdArgs(listOf("wm", "set-ignore-orientation-request", "-d", displayId.toString(), "true"))
            val ok2 = runCmdArgs(listOf("wm", "fixed-to-user-rotation", "-d", displayId.toString(), "enabled"))
            runCmdArgs(listOf("wm", "user-rotation", "-d", displayId.toString(), "lock", "0"))
            return ok1 || ok2
        } else {
            if (displayId > 0) {
                runCmdArgs(listOf("wm", "set-ignore-orientation-request", "-d", displayId.toString(), "false"))
                runCmdArgs(listOf("wm", "fixed-to-user-rotation", "-d", displayId.toString(), "default"))
                runCmdArgs(listOf("wm", "user-rotation", "-d", displayId.toString(), "free"))
            }
            restoreGlobalSettings()
            return true
        }
    }

    private fun applyGlobalCarDisplayTuning() {
        val keys = listOf(
            "force_resizable_activities",
            "enable_freeform_support",
            "enable_non_resizable_multi_window"
        )
        synchronized(savedGlobalSettings) {
            for (k in keys) {
                if (!savedGlobalSettings.containsKey(k)) {
                    savedGlobalSettings[k] = readCmdOutput(listOf("settings", "get", "global", k)).trim()
                }
                runCmdArgs(listOf("settings", "put", "global", k, "1"))
            }
        }
    }

    private fun restoreGlobalSettings() {
        synchronized(savedGlobalSettings) {
            for ((k, orig) in savedGlobalSettings) {
                if (orig.isEmpty() || orig == "null") {
                    runCmdArgs(listOf("settings", "delete", "global", k))
                } else {
                    runCmdArgs(listOf("settings", "put", "global", k, orig))
                }
            }
            savedGlobalSettings.clear()
        }
    }

    private fun readCmdOutput(args: List<String>): String {
        return runCatching {
            val proc = ProcessBuilder(args).redirectErrorStream(true).start()
            val out = BufferedReader(InputStreamReader(proc.inputStream)).use { it.readText() }
            waitForBounded(proc, 8L)
            out
        }.getOrDefault("")
    }

    override fun setVirtualDisplayDensity(displayId: Int, dpi: Int): Boolean {
        val safeDpi = dpi.coerceIn(140, 480)
        runCatching { virtualDisplay?.resize(virtualWidth, virtualHeight, safeDpi) }
        if (displayId <= 0) return true
        return runCmdArgs(listOf("wm", "density", safeDpi.toString(), "-d", displayId.toString()))
    }

    override fun setIgnoreOrientationRequest(displayId: Int, ignore: Boolean): Boolean {
        if (displayId <= 0) return false
        val ok1 = runCmdArgs(listOf("wm", "set-ignore-orientation-request", "-d", displayId.toString(), if (ignore) "true" else "false"))
        val ok2 = runCmdArgs(listOf("wm", "fixed-to-user-rotation", "-d", displayId.toString(), if (ignore) "enabled" else "default"))
        return ok1 || ok2
    }

    override fun grantProjectMediaOp(packageName: String): Boolean {
        if (!Regex("^[A-Za-z0-9._]+$").matches(packageName)) return false
        return runCmdArgs(listOf("appops", "set", packageName, "PROJECT_MEDIA", "allow"))
    }

    override fun launchUriOnDisplay(
        uri: String,
        packageName: String,
        displayId: Int,
        windowingMode: Int
    ): Boolean {
        val cleanUri = uri.trim()
        if (cleanUri.isEmpty() || cleanUri.contains('\n') || cleanUri.contains('\r')) {
            lastErrorMsg = "非法导航 URI"
            return false
        }
        val cleanPkg = packageName.trim()
        if (cleanPkg.isNotEmpty() && !Regex("^[A-Za-z0-9._]+$").matches(cleanPkg)) {
            lastErrorMsg = "非法包名"
            return false
        }
        val targetDisplay = if (displayId > 0) displayId else 0
        if (targetDisplay > 0 && cleanPkg.isNotEmpty()) {
            val existing = findPackageTaskDisplay(cleanPkg)
            if (existing >= 0 && existing != targetDisplay) {
                runCmdArgs(listOf("am", "force-stop", cleanPkg))
            }
        }
        val args = mutableListOf(
            "am", "start",
            "--display", targetDisplay.toString(),
            "-a", "android.intent.action.VIEW",
            "-f", "0x10000000",
            "-d", cleanUri
        )
        if (cleanPkg.isNotEmpty()) {
            args += "-p"
            args += cleanPkg
        }
        val (ok, _) = runCmdWithOutput(args)
        return ok
    }

    override fun getNowPlayingSummary(): String {
        val raw = readCmdOutput(listOf("dumpsys", "media_session"))
        if (raw.isBlank()) return ""
        var currentPkg = ""
        var currentPlaying = false
        var currentActive = false
        var currentDesc = ""
        var currentPosMs = 0L
        var bestResult = ""

        fun flushCandidate() {
            if (currentDesc.isNotBlank() && (currentPlaying || bestResult.isEmpty())) {
                val parts = currentDesc.split(",").map { it.trim() }.filter { it.isNotEmpty() && it != "null" }
                val title = parts.getOrNull(0).orEmpty().replace("|", " ")
                val artist = parts.getOrNull(1).orEmpty().replace("|", " ")
                if (title.isNotEmpty()) {
                    val candidate = "${if (currentPlaying) "1" else "0"}|$title|$artist|${currentPkg.replace("|", "")}|$currentPosMs|0"
                    if (currentPlaying || bestResult.isEmpty()) {
                        bestResult = candidate
                    }
                }
            }
        }

        val posRegex = Regex("""position=(\d+)""")
        for (rawLine in raw.lineSequence()) {
            val line = rawLine.trim()
            if (line.startsWith("package=")) {
                flushCandidate()
                currentPkg = line.removePrefix("package=").substringBefore(" ").trim()
                currentPlaying = false
                currentActive = false
                currentDesc = ""
                currentPosMs = 0L
            } else if (line.startsWith("active=")) {
                currentActive = line.startsWith("active=true")
            } else if (line.startsWith("state=PlaybackState")) {
                // PlaybackState.STATE_PLAYING == 3, STATE_BUFFERING == 6
                val isPlay = line.contains("state=3") || line.contains("state=PLAYING") || line.contains("state=6")
                currentPlaying = isPlay && (currentActive || true)
                posRegex.find(line)?.groupValues?.getOrNull(1)?.toLongOrNull()?.let { currentPosMs = it }
            } else if (line.startsWith("metadata:") && line.contains("description=")) {
                currentDesc = line.substringAfter("description=").trim()
            }
        }
        flushCandidate()
        return bestResult
    }

    private fun runCmdArgs(args: List<String>): Boolean {
        return runCatching {
            val proc = ProcessBuilder(args).redirectErrorStream(true).start()
            val out = BufferedReader(InputStreamReader(proc.inputStream)).use { it.readText() }
            val code = waitForBounded(proc, 8L)
            if (code != 0 || out.contains("Error:", ignoreCase = true)) {
                lastErrorMsg = if (code == -124) "shell command timed out" else out.take(240)
                false
            } else {
                true
            }
        }.onFailure {
            lastErrorMsg = it.message ?: "exec failed"
        }.getOrDefault(false)
    }

    /**
     * scrcpy v3.x 同款 Android 14–17 DisplayControl 加载器：
     * Android 14 起 getPhysicalDisplayIds / getPhysicalDisplayToken 从 SurfaceControl 迁入 services.jar
     * 内的 com.android.server.display.DisplayControl，且 JNI 依赖 libandroid_servers.so，必须经由
     * SYSTEMSERVERCLASSPATH ClassLoader + Runtime.loadLibrary0("android_servers") 加载。
     */
    @SuppressLint("PrivateApi", "DiscouragedPrivateApi", "BlockedPrivateApi", "SoonBlockedPrivateApi")
    private fun resolveDisplayControlClass(): Class<*>? {
        cachedDisplayControlClass?.let { return it }
        if (displayControlInitAttempted) return null
        displayControlInitAttempted = true
        val errs = mutableListOf<String>()

        val sysCp = runCatching { Os.getenv("SYSTEMSERVERCLASSPATH") }.getOrNull()
            ?.takeIf { it.isNotBlank() }
            ?: "/system/framework/services.jar"

        val classLoader: ClassLoader? = runCatching {
            val clf = Class.forName("com.android.internal.os.ClassLoaderFactory")
            val createCl = clf.getDeclaredMethod(
                "createClassLoader",
                String::class.java,
                String::class.java,
                String::class.java,
                ClassLoader::class.java,
                Int::class.javaPrimitiveType,
                Boolean::class.javaPrimitiveType,
                String::class.java
            )
            createCl.invoke(null, sysCp, null, null, ClassLoader.getSystemClassLoader(), 0, true, null) as? ClassLoader
        }.onFailure {
            val c = it.cause ?: it
            errs += "clf:${c.javaClass.simpleName}:${c.message}"
        }.getOrNull() ?: runCatching {
            PathClassLoader(sysCp, ClassLoader.getSystemClassLoader())
        }.onFailure {
            errs += "pcl:${it.javaClass.simpleName}:${it.message}"
        }.getOrNull()

        if (classLoader == null) {
            displayControlInitError = errs.joinToString(";")
            return null
        }

        val dcCls = runCatching {
            classLoader.loadClass("com.android.server.display.DisplayControl")
        }.onFailure {
            errs += "loadCls:${it.javaClass.simpleName}:${it.message}"
        }.getOrNull()

        if (dcCls == null) {
            displayControlInitError = errs.joinToString(";")
            return null
        }

        // 绑定 DisplayControl 对应的 native JNI（libandroid_servers.so）
        val libLoaded = runCatching {
            val loadLib0 = Runtime::class.java.getDeclaredMethod(
                "loadLibrary0",
                Class::class.java,
                String::class.java
            )
            loadLib0.isAccessible = true
            loadLib0.invoke(Runtime.getRuntime(), dcCls, "android_servers")
            true
        }.onFailure {
            val c = it.cause ?: it
            errs += "loadLib0:${c.javaClass.simpleName}:${c.message}"
        }.getOrDefault(false)

        if (!libLoaded) {
            runCatching {
                val loadLib0Loader = Runtime::class.java.getDeclaredMethod(
                    "loadLibrary0",
                    ClassLoader::class.java,
                    Class::class.java,
                    String::class.java
                )
                loadLib0Loader.isAccessible = true
                loadLib0Loader.invoke(Runtime.getRuntime(), classLoader, dcCls, "android_servers")
            }.onFailure {
                val c = it.cause ?: it
                errs += "loadLib0v2:${c.javaClass.simpleName}:${c.message}"
            }
        }

        if (errs.isNotEmpty()) {
            displayControlInitError = errs.joinToString(";")
        }
        cachedDisplayControlClass = dcCls
        return dcCls
    }

    @SuppressLint("PrivateApi", "DiscouragedPrivateApi", "BlockedPrivateApi", "SoonBlockedPrivateApi")
    private fun resolvePhysicalDisplayTokens(errors: MutableList<String>): Pair<String, List<IBinder>> {
        val tokens = mutableListOf<IBinder>()

        // Honor Android 14 特例：优先 getInternalDisplayToken
        if (Build.VERSION.SDK_INT >= 34 && Build.BRAND.equals("honor", ignoreCase = true)) {
            runCatching {
                val sc = Class.forName("android.view.SurfaceControl")
                (sc.getMethod("getInternalDisplayToken").invoke(null) as? IBinder)?.let { tokens += it }
            }
            if (tokens.isNotEmpty()) return "SurfaceControl.getInternalDisplayToken(honor)" to tokens
        }

        // 策略 1：Android 14–17 经由 SYSTEMSERVERCLASSPATH 加载 com.android.server.display.DisplayControl
        if (Build.VERSION.SDK_INT >= 34) {
            val dcCls = resolveDisplayControlClass()
            if (dcCls != null) {
                runCatching {
                    val getIds = dcCls.getMethod("getPhysicalDisplayIds")
                    val getToken = dcCls.getMethod("getPhysicalDisplayToken", Long::class.javaPrimitiveType)
                    val ids = getIds.invoke(null) as? LongArray
                    if (ids != null) {
                        for (id in ids) {
                            (getToken.invoke(null, id) as? IBinder)?.let { if (it !in tokens) tokens += it }
                        }
                    } else {
                        errors += "DisplayControl.getPhysicalDisplayIds=null"
                    }
                }.onFailure {
                    val c = it.cause ?: it
                    errors += "DisplayControl:${c.javaClass.simpleName}:${c.message}"
                }
                if (tokens.isNotEmpty()) return "DisplayControl" to tokens
            }
        }

        // 策略 2：Android 10–13 / OEM 保留 SurfaceControl.getPhysicalDisplayIds
        runCatching {
            val sc = Class.forName("android.view.SurfaceControl")
            val getIds = sc.getMethod("getPhysicalDisplayIds")
            val getToken = sc.getMethod("getPhysicalDisplayToken", Long::class.javaPrimitiveType)
            val ids = getIds.invoke(null) as? LongArray
            if (ids != null) {
                for (id in ids) {
                    (getToken.invoke(null, id) as? IBinder)?.let { if (it !in tokens) tokens += it }
                }
            }
        }.onFailure {
            val c = it.cause ?: it
            errors += "SC.physIds:${c.javaClass.simpleName}"
        }
        if (tokens.isNotEmpty()) return "SurfaceControl.getPhysicalDisplayIds" to tokens

        // 策略 3：Android 10–13 fallback: SurfaceControl.getInternalDisplayToken()
        runCatching {
            val sc = Class.forName("android.view.SurfaceControl")
            (sc.getMethod("getInternalDisplayToken").invoke(null) as? IBinder)?.let { tokens += it }
        }.onFailure {
            val c = it.cause ?: it
            errors += "SC.internal:${c.javaClass.simpleName}"
        }
        if (tokens.isNotEmpty()) return "SurfaceControl.getInternalDisplayToken" to tokens

        return "none" to tokens
    }

    private fun setEventDisplayId(event: InputEvent, displayId: Int) {
        if (displayId < 0) return
        runCatching {
            val m = InputEvent::class.java.getMethod("setDisplayId", Int::class.javaPrimitiveType)
            m.invoke(event, displayId)
        }
    }

    private fun injectInputEvent(event: InputEvent): Boolean {
        val classNames = arrayOf(
            "android.hardware.input.InputManagerGlobal",
            "android.hardware.input.InputManager"
        )
        for (clsName in classNames) {
            val injected = runCatching {
                val cls = Class.forName(clsName)
                val instance = cls.getMethod("getInstance").invoke(null) ?: return@runCatching false
                val method = cls.getMethod(
                    "injectInputEvent",
                    InputEvent::class.java,
                    Int::class.javaPrimitiveType
                )
                (method.invoke(instance, event, 0) as? Boolean) ?: true
            }.getOrDefault(false)
            if (injected) return true
        }
        return false
    }

    @SuppressLint("MissingPermission", "NewApi")
    override fun openAudioStream(): ParcelFileDescriptor? {
        stopAudioStream()
        lastErrorMsg = ""

        val sampleRate = 48000
        val channelMask = AudioFormat.CHANNEL_IN_STEREO
        val encoding = AudioFormat.ENCODING_PCM_16BIT
        val minBuf = AudioRecord.getMinBufferSize(sampleRate, channelMask, encoding).coerceAtLeast(3840)
        val format = AudioFormat.Builder()
            .setEncoding(encoding)
            .setSampleRate(sampleRate)
            .setChannelMask(channelMask)
            .build()

        val errors = mutableListOf<String>()
        val record = buildShellSubmixAudioRecord(format, minBuf * 4, errors)
            ?: buildAudioPolicyRecord(format, errors)
        if (record == null || record.state != AudioRecord.STATE_INITIALIZED) {
            runCatching { record?.release() }
            unregisterActiveAudioPolicy()
            lastErrorMsg = "UID 2000 音频采集初始化失败: ${errors.joinToString(" | ")}"
            return null
        }

        val pipe = try {
            ParcelFileDescriptor.createPipe()
        } catch (t: Throwable) {
            runCatching { record.release() }
            lastErrorMsg = "createPipe 失败: ${t.message}"
            return null
        }

        val readEnd = pipe[0]
        val writeEnd = pipe[1]

        try {
            record.startRecording()
        } catch (t: Throwable) {
            runCatching { record.release() }
            runCatching { readEnd.close() }
            runCatching { writeEnd.close() }
            lastErrorMsg = "startRecording 失败: ${t.javaClass.simpleName}: ${t.message}"
            return null
        }

        activeAudioRecord = record
        activeAudioWritePfd = writeEnd
        audioStreamRunning = true

        val writerThread = Thread({
            val out = ParcelFileDescriptor.AutoCloseOutputStream(writeEnd)
            val buf = ByteArray(3840) // 20ms @ 48kHz stereo Int16LE
            try {
                while (audioStreamRunning && activeAudioRecord === record) {
                    val read = record.read(buf, 0, buf.size)
                    if (read > 0) {
                        out.write(buf, 0, read)
                    } else if (read < 0) {
                        break
                    }
                }
            } catch (_: Throwable) {
                // 读端关闭（车机关声音或停止投屏）会正常触发 EPIPE 退出循环
            } finally {
                runCatching { out.close() }
                runCatching { record.stop() }
                runCatching { record.release() }
                if (activeAudioRecord === record) {
                    activeAudioRecord = null
                    activeAudioWritePfd = null
                    audioStreamRunning = false
                    unregisterActiveAudioPolicy()
                }
            }
        }, "JYCastUid2000Audio")
        writerThread.isDaemon = true
        writerThread.start()

        return readEnd
    }

    override fun stopAudioStream() {
        audioStreamRunning = false
        val rec = activeAudioRecord
        val pfd = activeAudioWritePfd
        activeAudioRecord = null
        activeAudioWritePfd = null
        runCatching { rec?.stop() }
        runCatching { rec?.release() }
        runCatching { pfd?.close() }
        unregisterActiveAudioPolicy()
    }

    @SuppressLint("PrivateApi")
    private fun unregisterActiveAudioPolicy() {
        val policy = activeAudioPolicy ?: return
        activeAudioPolicy = null
        runCatching {
            val policyCls = Class.forName("android.media.audiopolicy.AudioPolicy")
            val m = AudioManager::class.java.getDeclaredMethod("unregisterAudioPolicyAsyncStatic", policyCls)
            m.isAccessible = true
            m.invoke(null, policy)
        }
    }

    /**
     * scrcpy 同款 Android 13~17 音频回环兜底（AudioPolicy + AudioMixingRule + ROUTE_FLAG_LOOP_BACK）：
     * 当 OEM ROM 禁止直接打开 REMOTE_SUBMIX 时，通过 UID 2000 权限注册动态 AudioPolicy 接管全部系统媒体/导航音频。
     */
    @SuppressLint("PrivateApi", "DiscouragedPrivateApi")
    private fun buildAudioPolicyRecord(
        format: AudioFormat,
        errors: MutableList<String>
    ): AudioRecord? {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return null
        val baseCtx = appContext ?: resolveSystemContext(errors) ?: return null
        val fakeCtx = ShellFakeContext(baseCtx)
        return try {
            val ruleCls = Class.forName("android.media.audiopolicy.AudioMixingRule")
            val ruleBuilderCls = Class.forName("android.media.audiopolicy.AudioMixingRule\$Builder")
            val ruleBuilder = ruleBuilderCls.getConstructor().newInstance()

            val mixRolePlayers = ruleCls.getField("MIX_ROLE_PLAYERS").getInt(null)
            ruleBuilderCls.getMethod("setTargetMixRole", Int::class.javaPrimitiveType)
                .invoke(ruleBuilder, mixRolePlayers)

            val usages = intArrayOf(
                AudioAttributes.USAGE_MEDIA,
                AudioAttributes.USAGE_GAME,
                AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE,
                AudioAttributes.USAGE_ASSISTANT,
                AudioAttributes.USAGE_ASSISTANCE_SONIFICATION,
                AudioAttributes.USAGE_UNKNOWN
            )
            val ruleMatchUsage = ruleCls.getField("RULE_MATCH_ATTRIBUTE_USAGE").getInt(null)
            val addMixRule = ruleBuilderCls.getMethod("addMixRule", Int::class.javaPrimitiveType, Any::class.java)
            for (u in usages) {
                val attr = AudioAttributes.Builder().setUsage(u).build()
                addMixRule.invoke(ruleBuilder, ruleMatchUsage, attr)
            }
            val mixingRule = ruleBuilderCls.getMethod("build").invoke(ruleBuilder)

            val mixCls = Class.forName("android.media.audiopolicy.AudioMix")
            val mixBuilderCls = Class.forName("android.media.audiopolicy.AudioMix\$Builder")
            val mixBuilder = mixBuilderCls.getConstructor(ruleCls).newInstance(mixingRule)
            mixBuilderCls.getMethod("setFormat", AudioFormat::class.java).invoke(mixBuilder, format)
            val routeLoopback = mixCls.getField("ROUTE_FLAG_LOOP_BACK").getInt(null)
            mixBuilderCls.getMethod("setRouteFlags", Int::class.javaPrimitiveType).invoke(mixBuilder, routeLoopback)
            val audioMix = mixBuilderCls.getMethod("build").invoke(mixBuilder)

            val policyCls = Class.forName("android.media.audiopolicy.AudioPolicy")
            val policyBuilderCls = Class.forName("android.media.audiopolicy.AudioPolicy\$Builder")
            val policyBuilder = policyBuilderCls.getConstructor(Context::class.java).newInstance(fakeCtx)
            policyBuilderCls.getMethod("addMix", mixCls).invoke(policyBuilder, audioMix)
            val policy = policyBuilderCls.getMethod("build").invoke(policyBuilder)

            val regStatic = AudioManager::class.java.getDeclaredMethod("registerAudioPolicyStatic", policyCls)
            regStatic.isAccessible = true
            val res = regStatic.invoke(null, policy) as Int
            if (res != 0) {
                errors += "audioPolicy:reg=$res"
                return null
            }
            activeAudioPolicy = policy

            val createSink = policyCls.getMethod("createAudioRecordSink", mixCls)
            val rec = createSink.invoke(policy, audioMix) as? AudioRecord
            if (rec == null || rec.state != AudioRecord.STATE_INITIALIZED) {
                runCatching { rec?.release() }
                unregisterActiveAudioPolicy()
                errors += "audioPolicy:sink_uninitialized"
                return null
            }
            rec
        } catch (t: Throwable) {
            val cause = t.cause ?: t
            unregisterActiveAudioPolicy()
            errors += "audioPolicy:${cause.javaClass.simpleName}:${cause.message}"
            null
        }
    }

    @SuppressLint("MissingPermission", "NewApi")
    private fun buildShellSubmixAudioRecord(
        format: AudioFormat,
        bufferSizeBytes: Int,
        errors: MutableList<String>
    ): AudioRecord? {
        val baseCtx = appContext ?: resolveSystemContext(errors)
        val ctxCandidates = mutableListOf<Context?>()
        if (baseCtx != null) {
            runCatching {
                val pkgCtx = baseCtx.createPackageContext(
                    "com.android.shell",
                    Context.CONTEXT_INCLUDE_CODE or Context.CONTEXT_IGNORE_SECURITY
                )
                ctxCandidates += ShellFakeContext(pkgCtx)
            }.onFailure { errors += "pkgCtx:${it.message}" }
            ctxCandidates += ShellFakeContext(baseCtx)
        }
        ctxCandidates += null

        for ((idx, candidateCtx) in ctxCandidates.withIndex()) {
            try {
                val builder = AudioRecord.Builder()
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && candidateCtx != null) {
                    builder.setContext(candidateCtx)
                }
                builder.setAudioSource(MediaRecorder.AudioSource.REMOTE_SUBMIX)
                builder.setAudioFormat(format)
                builder.setBufferSizeInBytes(bufferSizeBytes)
                val rec = builder.build()
                if (rec.state == AudioRecord.STATE_INITIALIZED) {
                    return rec
                }
                rec.release()
                errors += "ctx#$idx:uninitialized"
            } catch (t: Throwable) {
                val cause = t.cause ?: t
                errors += "ctx#$idx:${cause.javaClass.simpleName}:${cause.message}"
            }
        }
        return null
    }

    @SuppressLint("PrivateApi")
    private fun resolveSystemContext(errors: MutableList<String>? = null): Context? {
        return runCatching {
            val atClass = Class.forName("android.app.ActivityThread")
            val current = atClass.getMethod("currentActivityThread").invoke(null)
                ?: atClass.getMethod("systemMain").invoke(null)
            atClass.getMethod("getSystemContext").invoke(current) as? Context
        }.onFailure {
            val cause = it.cause ?: it
            errors?.add("sysCtx:${cause.javaClass.simpleName}:${cause.message}")
        }.getOrNull()
    }

    private class ShellFakeContext(base: Context) : ContextWrapper(base) {
        override fun getPackageName(): String = "com.android.shell"
        override fun getOpPackageName(): String = "com.android.shell"
        override fun getApplicationContext(): Context = this
        override fun getAttributionTag(): String? = null

        @SuppressLint("NewApi")
        override fun getAttributionSource(): AttributionSource {
            return AttributionSource.Builder(2000)
                .setPackageName("com.android.shell")
                .build()
        }

        @SuppressLint("NewApi")
        override fun getDeviceId(): Int = 0
    }
}
