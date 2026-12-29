package com.carcast.shizuku

import android.content.Context
import android.os.IBinder
import android.os.ParcelFileDescriptor
import android.view.MotionEvent
import android.view.Surface
import com.carcast.model.ControlPayload
import com.carcast.util.LogBook
import com.carcast.shell.BuiltInAdbEngine
import com.carcast.shell.ShellTokenStore
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch

enum class ShizukuStatus {
    NOT_PAIRED,
    NOT_RUNNING,
    CONNECTING,
    READY
}

/**
 * 原生 UID 2000 硬件级增强引擎管理器（已彻底摆脱外部 Shizuku App 依赖）。
 *
 * 通过内置无线调试引擎（BuiltInAdbEngine）拉起自宿主 UID 2000 LocalShellDaemon，
 * 并经 ShellBridgeProvider 接收活体 IShizukuBridge IBinder，支持：
 * - 独立虚拟车载副屏（跨进程 Surface）
 * - Display 级硬件触摸与按键注入
 * - 真·物理熄屏防烧屏
 * - 同开机周期断网/关无线调试后毫秒级离线重连
 */
object ShizukuManager {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _status = MutableStateFlow(ShizukuStatus.NOT_PAIRED)
    val status: StateFlow<ShizukuStatus> = _status

    private val _activeVirtualDisplayId = MutableStateFlow(-1)
    val activeVirtualDisplayId: StateFlow<Int> = _activeVirtualDisplayId

    private val _physicalScreenOff = MutableStateFlow(false)
    val physicalScreenOff: StateFlow<Boolean> = _physicalScreenOff

    private val _virtualDisplayLockIsolated = MutableStateFlow(true)
    val virtualDisplayLockIsolated: StateFlow<Boolean> = _virtualDisplayLockIsolated

    private val _daemonPid = MutableStateFlow(-1)
    val daemonPid: StateFlow<Int> = _daemonPid

    @Volatile
    private var bridge: IShizukuBridge? = null

    @Volatile
    private var appContext: Context? = null

    @Volatile
    private var reattachInFlight = false

    private val deathRecipient = IBinder.DeathRecipient {
        LogBook.w("SHELL-MGR", "UID 2000 bridge binder died")
        bridge = null
        _daemonPid.value = -1
        _activeVirtualDisplayId.value = -1
        _physicalScreenOff.value = false
        updateIdleStatus()
    }

    fun init(context: Context) {
        val ctx = context.applicationContext
        appContext = ctx
        BuiltInAdbEngine.init(ctx)
        refreshStatus()
    }

    /**
     * 由 ShellBridgeProvider 在收到 UID 2000 LocalShellDaemon 投递的活体 IBinder 时回调。
     */
    fun attachNativeBridge(context: Context, binder: IBinder, daemonPid: Int) {
        appContext = context.applicationContext
        val existingBinder = bridge?.asBinder()
        if (existingBinder === binder && _daemonPid.value == daemonPid && _status.value == ShizukuStatus.READY) {
            return
        }
        runCatching { existingBinder?.unlinkToDeath(deathRecipient, 0) }
        val iface = IShizukuBridge.Stub.asInterface(binder)
        bridge = iface
        _daemonPid.value = daemonPid
        runCatching { binder.linkToDeath(deathRecipient, 0) }
        _status.value = ShizukuStatus.READY
    }

    fun markConnecting() {
        if (!isReady()) {
            _status.value = ShizukuStatus.CONNECTING
        }
    }

    fun isReady(): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.asBinder().pingBinder() }.getOrDefault(false)
    }

    fun refreshStatus() {
        val ctx = appContext
        if (isReady()) {
            _status.value = ShizukuStatus.READY
            return
        }
        bridge = null
        _daemonPid.value = -1
        updateIdleStatus()

        // 后台静默尝试一次离线抽象套接字重连：若本开机周期守护进程仍存活，毫秒级自动恢复 READY
        if (ctx != null && !reattachInFlight) {
            reattachInFlight = true
            scope.launch {
                try {
                    val ok = BuiltInAdbEngine.tryOfflineReattach(ctx)
                    if (!ok && !isReady()) {
                        updateIdleStatus()
                    }
                } finally {
                    reattachInFlight = false
                }
            }
        }
    }

    fun stopNativeDaemon(context: Context): Boolean {
        val ctx = context.applicationContext
        if (_physicalScreenOff.value) {
            runCatching { setPhysicalScreenPower(true) }
        }
        releaseVirtualDisplay()
        val ok = BuiltInAdbEngine.stopDaemon(ctx)
        bridge = null
        _daemonPid.value = -1
        updateIdleStatus()
        return ok
    }

    private fun updateIdleStatus() {
        val ctx = appContext
        if (isReady()) {
            _status.value = ShizukuStatus.READY
        } else if (ctx != null && ShellTokenStore.isPaired(ctx)) {
            _status.value = ShizukuStatus.NOT_RUNNING
        } else {
            _status.value = ShizukuStatus.NOT_PAIRED
        }
    }

    fun createVirtualDisplay(name: String, width: Int, height: Int, dpi: Int, surface: Surface): Int {
        val svc = bridge ?: return -1
        val id = runCatching { svc.createVirtualDisplay(name, width, height, dpi, surface) }.getOrDefault(-1)
        _activeVirtualDisplayId.value = id
        if (id > 0) {
            val summary = getLastBridgeError()
            _virtualDisplayLockIsolated.value = VirtualDisplayPowerPolicy.isLockIsolatedFromSummary(summary)
        }
        return id
    }

    fun ensureVirtualDisplayAwake(displayId: Int): Boolean {
        val svc = bridge ?: return false
        val ok = runCatching { svc.ensureVirtualDisplayAwake(displayId) }.getOrDefault(false)
        val detail = getLastBridgeError()
        if (detail.startsWith("coupled_default_group")) {
            _virtualDisplayLockIsolated.value = false
        }
        return ok
    }

    fun getLastBridgeError(): String {
        return runCatching { bridge?.getLastError().orEmpty() }.getOrDefault("")
    }

    fun resizeVirtualDisplay(width: Int, height: Int, dpi: Int) {
        runCatching { bridge?.resizeVirtualDisplay(width, height, dpi) }
    }

    fun releaseVirtualDisplay() {
        runCatching { bridge?.releaseVirtualDisplay() }
        _activeVirtualDisplayId.value = -1
        _virtualDisplayLockIsolated.value = true
    }

    fun setPhysicalScreenPower(on: Boolean): Boolean {
        val svc = bridge ?: return false
        val ok = runCatching { svc.setPhysicalScreenPower(on) }.getOrDefault(false)
        val detail = getLastBridgeError()
        if (ok) {
            _physicalScreenOff.value = !on
            LogBook.i("POWER", "setPhysicalScreenPower(on=$on) succeeded: $detail")
        } else {
            LogBook.w("POWER", "setPhysicalScreenPower(on=$on) failed: $detail")
        }
        return ok
    }

    fun launchAppOnDisplay(packageName: String, activityName: String, displayId: Int): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.launchAppOnDisplay(packageName, activityName, displayId) }.getOrDefault(false)
    }

    fun launchAppWithMode(packageName: String, activityName: String, displayId: Int, windowingMode: Int): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.launchAppWithMode(packageName, activityName, displayId, windowingMode) }.getOrDefault(false)
    }

    fun listRunningTasks(): List<VirtualDesktopLayout.RunningTaskEntry> {
        val svc = bridge ?: return emptyList()
        val raw = runCatching { svc.listRunningTasks().orEmpty() }.getOrDefault("")
        return VirtualDesktopLayout.decodeTaskEntries(raw)
    }

    fun moveTaskToDisplay(
        taskId: Int,
        targetDisplayId: Int,
        windowingMode: Int = VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN,
        bounds: VirtualDesktopLayout.Bounds? = null
    ): Boolean {
        val svc = bridge ?: return false
        val l = bounds?.left ?: 0
        val t = bounds?.top ?: 0
        val r = bounds?.right ?: 0
        val b = bounds?.bottom ?: 0
        return runCatching { svc.moveTaskToDisplay(taskId, targetDisplayId, windowingMode, l, t, r, b) }.getOrDefault(false)
    }

    fun launchAppWithBounds(
        packageName: String,
        activityName: String,
        displayId: Int,
        windowingMode: Int,
        bounds: VirtualDesktopLayout.Bounds?
    ): Boolean {
        val svc = bridge ?: return false
        val l = bounds?.left ?: 0
        val t = bounds?.top ?: 0
        val r = bounds?.right ?: 0
        val b = bounds?.bottom ?: 0
        return runCatching { svc.launchAppWithBounds(packageName, activityName, displayId, windowingMode, l, t, r, b) }.getOrDefault(false)
    }

    fun resizeTaskBounds(
        taskId: Int,
        windowingMode: Int,
        bounds: VirtualDesktopLayout.Bounds?
    ): Boolean {
        val svc = bridge ?: return false
        val l = bounds?.left ?: 0
        val t = bounds?.top ?: 0
        val r = bounds?.right ?: 0
        val b = bounds?.bottom ?: 0
        return runCatching { svc.resizeTaskBounds(taskId, windowingMode, l, t, r, b) }.getOrDefault(false)
    }

    fun removeTask(taskId: Int): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.removeTask(taskId) }.getOrDefault(false)
    }

    fun prepareLandscapeVirtualDisplay(displayId: Int, enable: Boolean): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.prepareLandscapeVirtualDisplay(displayId, enable) }.getOrDefault(false)
    }

    fun launchUriOnDisplay(uri: String, packageName: String, displayId: Int, windowingMode: Int): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.launchUriOnDisplay(uri, packageName, displayId, windowingMode) }.getOrDefault(false)
    }

    fun getNowPlayingSummary(): String {
        val svc = bridge ?: return ""
        return runCatching { svc.getNowPlayingSummary().orEmpty() }.getOrDefault("")
    }

    fun setVirtualDisplayDensity(displayId: Int, dpi: Int): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.setVirtualDisplayDensity(displayId, dpi) }.getOrDefault(false)
    }

    fun setIgnoreOrientationRequest(displayId: Int, ignore: Boolean): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.setIgnoreOrientationRequest(displayId, ignore) }.getOrDefault(false)
    }

    fun grantProjectMediaOp(packageName: String): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.grantProjectMediaOp(packageName) }.getOrDefault(false)
    }

    fun injectKey(displayId: Int, keyCode: Int): Boolean {
        val svc = bridge ?: return false
        return runCatching { svc.injectKey(displayId, keyCode) }.getOrDefault(false)
    }

    fun execShell(command: String): String {
        val svc = bridge ?: return "ERR: 内置 UID 2000 引擎未激活"
        return runCatching { svc.execShell(command) }.getOrElse { "ERR: ${it.message}" }
    }

    fun openAudioStream(): ParcelFileDescriptor? {
        val svc = bridge ?: return null
        return runCatching { svc.openAudioStream() }.getOrNull()
    }

    fun stopAudioStream() {
        runCatching { bridge?.stopAudioStream() }
    }

    /**
     * 将车机发来的归一化反控事件通过内置 UID 2000 引擎精准注入到指定 displayId（无需无障碍服务！）。
     */
    fun handleControl(payload: ControlPayload, displayId: Int, width: Int, height: Int): Boolean {
        val svc = bridge ?: return false
        if (width <= 0 || height <= 0) return false
        return when (payload.t) {
            "multi_touch" -> {
                val pts = payload.pointers
                if (pts.isNullOrEmpty()) return false
                val count = pts.size.coerceAtMost(5)
                val ids = IntArray(count)
                val xs = FloatArray(count)
                val ys = FloatArray(count)
                for (i in 0 until count) {
                    ids[i] = pts[i].id
                    xs[i] = (pts[i].x.coerceIn(0.0, 1.0) * width).toFloat()
                    ys[i] = (pts[i].y.coerceIn(0.0, 1.0) * height).toFloat()
                }
                val actionMasked = when (payload.action) {
                    "down" -> MotionEvent.ACTION_DOWN
                    "pointer_down" -> MotionEvent.ACTION_POINTER_DOWN
                    "move" -> MotionEvent.ACTION_MOVE
                    "pointer_up" -> MotionEvent.ACTION_POINTER_UP
                    "up" -> MotionEvent.ACTION_UP
                    "cancel" -> MotionEvent.ACTION_CANCEL
                    else -> return false
                }
                val actionIndex = (payload.actionIndex ?: 0).coerceIn(0, count - 1)
                runCatching { svc.injectMultiTouch(displayId, actionMasked, actionIndex, ids, xs, ys) }.getOrDefault(false)
            }
            "touch" -> {
                val nx = (payload.x ?: return false).coerceIn(0.0, 1.0)
                val ny = (payload.y ?: return false).coerceIn(0.0, 1.0)
                val px = (nx * width).toFloat()
                val py = (ny * height).toFloat()
                val motionAction = when (payload.action) {
                    "down" -> MotionEvent.ACTION_DOWN
                    "move" -> MotionEvent.ACTION_MOVE
                    "up" -> MotionEvent.ACTION_UP
                    "cancel" -> MotionEvent.ACTION_CANCEL
                    else -> return false
                }
                runCatching { svc.injectTouch(displayId, motionAction, px, py) }.getOrDefault(false)
            }
            "key" -> {
                when (payload.code) {
                    "BACK", "ESC" -> runCatching { svc.injectKey(displayId, 4) }.getOrDefault(false)
                    "HOME" -> runCatching { svc.injectKey(displayId, 3) }.getOrDefault(false)
                    "RECENTS" -> runCatching { svc.injectKey(displayId, 187) }.getOrDefault(false)
                    "VOL_UP" -> runCatching { svc.injectKey(0, 24) }.getOrDefault(false)
                    "VOL_DOWN" -> runCatching { svc.injectKey(0, 25) }.getOrDefault(false)
                    "MUTE" -> runCatching { svc.injectKey(0, 164) }.getOrDefault(false)
                    "MEDIA_PREV" -> runCatching { svc.injectKey(0, 88) }.getOrDefault(false)
                    "MEDIA_PLAY_PAUSE", "SPACE" -> runCatching { svc.injectKey(0, 85) }.getOrDefault(false)
                    "MEDIA_NEXT" -> runCatching { svc.injectKey(0, 87) }.getOrDefault(false)
                    "PASTE" -> runCatching { svc.injectKey(displayId, 279) }.getOrDefault(false)
                    else -> false
                }
            }
            else -> false
        }
    }
}
