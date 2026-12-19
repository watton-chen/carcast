package com.carcast.shizuku

import android.content.ComponentName
import android.content.Context
import android.content.ServiceConnection
import android.content.pm.PackageManager
import android.os.IBinder
import android.view.MotionEvent
import android.view.Surface
import com.carcast.BuildConfig
import com.carcast.model.ControlPayload
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import rikka.shizuku.Shizuku
import rikka.shizuku.ShizukuProvider

enum class ShizukuStatus {
    NOT_INSTALLED,
    NOT_RUNNING,
    NEED_PERMISSION,
    CONNECTING,
    READY
}

object ShizukuManager {

    private const val REQUEST_CODE = 10086

    private val _status = MutableStateFlow(ShizukuStatus.NOT_RUNNING)
    val status: StateFlow<ShizukuStatus> = _status

    private val _activeVirtualDisplayId = MutableStateFlow(-1)
    val activeVirtualDisplayId: StateFlow<Int> = _activeVirtualDisplayId

    private val _physicalScreenOff = MutableStateFlow(false)
    val physicalScreenOff: StateFlow<Boolean> = _physicalScreenOff

    @Volatile
    private var bridge: IShizukuBridge? = null

    @Volatile
    private var initialized = false

    @Volatile
    private var appContext: Context? = null

    private val serviceArgs: Shizuku.UserServiceArgs by lazy {
        Shizuku.UserServiceArgs(
            ComponentName(BuildConfig.APPLICATION_ID, ShizukuBridgeService::class.java.name)
        )
            .daemon(false)
            .processNameSuffix("shizuku_bridge")
            .debuggable(BuildConfig.DEBUG)
            .version(BuildConfig.VERSION_CODE)
    }

    private val connection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName?, binder: IBinder?) {
            if (binder != null && binder.pingBinder()) {
                bridge = IShizukuBridge.Stub.asInterface(binder)
                _status.value = ShizukuStatus.READY
            }
        }

        override fun onServiceDisconnected(name: ComponentName?) {
            bridge = null
            _activeVirtualDisplayId.value = -1
            refreshStatus()
        }
    }

    fun init(context: Context) {
        appContext = context.applicationContext
        if (initialized) {
            refreshStatus()
            return
        }
        initialized = true

        Shizuku.addBinderReceivedListenerSticky {
            refreshStatus()
            if (hasPermission() && bridge == null) {
                bindBridge()
            }
        }
        Shizuku.addBinderDeadListener {
            bridge = null
            _activeVirtualDisplayId.value = -1
            refreshStatus()
        }
        Shizuku.addRequestPermissionResultListener { requestCode, grantResult ->
            if (requestCode == REQUEST_CODE) {
                if (grantResult == PackageManager.PERMISSION_GRANTED) {
                    bindBridge()
                } else {
                    refreshStatus()
                }
            }
        }
        refreshStatus()
    }

    fun isShizukuAppInstalled(context: Context): Boolean {
        return runCatching {
            context.packageManager.getPackageInfo("moe.shizuku.privileged.api", 0)
            true
        }.getOrDefault(false)
    }

    fun hasPermission(): Boolean {
        return runCatching {
            Shizuku.pingBinder() && Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED
        }.getOrDefault(false)
    }

    fun isReady(): Boolean = bridge != null && bridge!!.asBinder().pingBinder()

    fun refreshStatus() {
        val ctx = appContext
        val binderAlive = runCatching { Shizuku.pingBinder() }.getOrDefault(false)
        if (!binderAlive && ctx != null) {
            runCatching { ShizukuProvider.requestBinderForNonProviderProcess(ctx) }
        }
        val aliveAfter = runCatching { Shizuku.pingBinder() }.getOrDefault(false)
        if (ctx != null && !isShizukuAppInstalled(ctx) && !aliveAfter) {
            _status.value = ShizukuStatus.NOT_INSTALLED
            return
        }
        if (!aliveAfter) {
            _status.value = ShizukuStatus.NOT_RUNNING
            return
        }
        if (!hasPermission()) {
            _status.value = ShizukuStatus.NEED_PERMISSION
            return
        }
        if (isReady()) {
            _status.value = ShizukuStatus.READY
        } else {
            _status.value = ShizukuStatus.CONNECTING
            bindBridge()
        }
    }

    fun requestPermission() {
        if (!runCatching { Shizuku.pingBinder() }.getOrDefault(false)) {
            refreshStatus()
            return
        }
        if (hasPermission()) {
            bindBridge()
        } else {
            runCatching { Shizuku.requestPermission(REQUEST_CODE) }
        }
    }

    fun bindBridge() {
        if (isReady()) {
            _status.value = ShizukuStatus.READY
            return
        }
        if (!hasPermission()) {
            _status.value = ShizukuStatus.NEED_PERMISSION
            return
        }
        _status.value = ShizukuStatus.CONNECTING
        runCatching { Shizuku.bindUserService(serviceArgs, connection) }
            .onFailure { _status.value = ShizukuStatus.NOT_RUNNING }
    }

    fun createVirtualDisplay(name: String, width: Int, height: Int, dpi: Int, surface: Surface): Int {
        val svc = bridge ?: return -1
        val id = runCatching { svc.createVirtualDisplay(name, width, height, dpi, surface) }.getOrDefault(-1)
        _activeVirtualDisplayId.value = id
        return id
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
    }

    fun setPhysicalScreenPower(on: Boolean): Boolean {
        val svc = bridge ?: return false
        val ok = runCatching { svc.setPhysicalScreenPower(on) }.getOrDefault(false)
        if (ok) _physicalScreenOff.value = !on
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
        val svc = bridge ?: return "ERR: Shizuku 服务未就绪"
        return runCatching { svc.execShell(command) }.getOrElse { "ERR: ${it.message}" }
    }

    /**
     * 将车机发来的归一化反控事件通过 Shizuku 精准注入到指定 displayId（无需无障碍服务！）。
     */
    fun handleControl(payload: ControlPayload, displayId: Int, width: Int, height: Int): Boolean {
        val svc = bridge ?: return false
        if (width <= 0 || height <= 0) return false
        return when (payload.t) {
            "touch" -> {
                val nx = (payload.x ?: return false).coerceIn(0.0, 1.0)
                val ny = (payload.y ?: return false).coerceIn(0.0, 1.0)
                val px = (nx * width).toFloat()
                val py = (ny * height).toFloat()
                val motionAction = when (payload.action) {
                    "down" -> MotionEvent.ACTION_DOWN
                    "move" -> MotionEvent.ACTION_MOVE
                    "up" -> MotionEvent.ACTION_UP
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
