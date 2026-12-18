package com.carcast.shizuku

import android.content.Context
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.os.SystemClock
import android.view.InputDevice
import android.view.InputEvent
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.Surface
import androidx.annotation.Keep
import java.io.BufferedReader
import java.io.InputStreamReader
import kotlin.system.exitProcess

/**
 * 运行在 Shizuku UID 2000 (shell) 独立进程中的远程服务：
 * 1. 创建高权限独立虚拟副屏 VirtualDisplay（支持启动任意 App、手机主屏锁屏/操作互不干扰）
 * 2. 通过反射 InputManager(Global).injectInputEvent + setDisplayId 毫秒级注入虚拟副屏触摸与按键
 * 3. 以 shell 权限执行 dumpsys / am start --display 穿透扫描并强拉 OPPO Car+ 隐藏组件
 */
@Keep
class ShizukuBridgeService : IShizukuBridge.Stub {

    private var appContext: Context? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var activeDownTime: Long = 0L

    @Keep
    constructor() : super()

    @Keep
    constructor(context: Context) : super() {
        this.appContext = context
    }

    override fun destroy() {
        releaseVirtualDisplay()
        exitProcess(0)
    }

    override fun ping(): Int = 2000

    override fun createVirtualDisplay(
        name: String,
        width: Int,
        height: Int,
        dpi: Int,
        surface: Surface?
    ): Int {
        releaseVirtualDisplay()
        if (surface == null) return -1

        val ctx = appContext ?: resolveSystemContext() ?: return -1
        val dm = ctx.getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager ?: return -1

        // VIRTUAL_DISPLAY_FLAG_PUBLIC (1)
        // VIRTUAL_DISPLAY_FLAG_PRESENTATION (2)
        // VIRTUAL_DISPLAY_FLAG_OWN_CONTENT_ONLY (8)
        // VIRTUAL_DISPLAY_FLAG_SUPPORTS_TOUCH (64)
        // VIRTUAL_DISPLAY_FLAG_ROTATES_WITH_CONTENT (128)
        // VIRTUAL_DISPLAY_FLAG_TRUSTED (1024)
        val flagCandidates = intArrayOf(
            1 or 2 or 8 or 64 or 128 or 1024,
            1 or 2 or 8 or 64 or 128,
            1 or 2 or 8
        )

        for (flags in flagCandidates) {
            val vd = runCatching {
                dm.createVirtualDisplay(name, width, height, dpi, surface, flags)
            }.getOrNull()
            if (vd != null) {
                virtualDisplay = vd
                return vd.display.displayId
            }
        }
        return -1
    }

    override fun resizeVirtualDisplay(width: Int, height: Int, dpi: Int) {
        runCatching {
            virtualDisplay?.resize(width, height, dpi)
        }
    }

    override fun releaseVirtualDisplay() {
        runCatching { virtualDisplay?.release() }
        virtualDisplay = null
    }

    override fun injectTouch(displayId: Int, action: Int, x: Float, y: Float): Boolean {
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

    override fun injectKey(displayId: Int, keyCode: Int): Boolean {
        val now = SystemClock.uptimeMillis()
        val down = KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0)
        val up = KeyEvent(now, now + 20L, KeyEvent.ACTION_UP, keyCode, 0)
        down.source = InputDevice.SOURCE_KEYBOARD
        up.source = InputDevice.SOURCE_KEYBOARD
        setEventDisplayId(down, displayId)
        setEventDisplayId(up, displayId)
        val ok1 = injectInputEvent(down)
        val ok2 = injectInputEvent(up)
        return ok1 && ok2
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
            proc.waitFor()
            sb.toString()
        } catch (e: Exception) {
            "ERR: ${e.message}"
        }
    }

    private fun setEventDisplayId(event: InputEvent, displayId: Int) {
        if (displayId < 0) return
        runCatching {
            val m = InputEvent::class.java.getMethod("setDisplayId", Int::class.javaPrimitiveType)
            m.invoke(event, displayId)
        }
    }

    private fun injectInputEvent(event: InputEvent): Boolean {
        // Android 14+ 使用 InputManagerGlobal，Android 10~13 使用 InputManager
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
                // INJECT_INPUT_EVENT_MODE_ASYNC = 0
                (method.invoke(instance, event, 0) as? Boolean) ?: true
            }.getOrDefault(false)
            if (injected) return true
        }
        return false
    }

    private fun resolveSystemContext(): Context? {
        return runCatching {
            val atClass = Class.forName("android.app.ActivityThread")
            val current = atClass.getMethod("currentActivityThread").invoke(null)
                ?: atClass.getMethod("systemMain").invoke(null)
            atClass.getMethod("getSystemContext").invoke(current) as? Context
        }.getOrNull()
    }
}
