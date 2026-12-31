package com.carcast.server

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.ActivityInfo
import android.content.pm.ServiceInfo
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Point
import android.hardware.display.DisplayManager
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.provider.Settings
import android.view.Display
import android.view.KeyEvent
import android.view.WindowManager
import androidx.core.app.NotificationCompat
import androidx.documentfile.provider.DocumentFile
import com.carcast.MainActivity
import com.carcast.carlink.CarLinkController
import com.carcast.carlink.CarLinkSourceProfile
import com.carcast.carlink.CarLinkUiState
import com.carcast.control.CarCastAccessibilityService
import com.carcast.data.ConfigStore
import com.carcast.model.ControlPayload
import com.carcast.model.HostInfo
import com.carcast.model.LaunchableAppDTO
import com.carcast.model.MediaItemDTO
import com.carcast.model.MediaListDTO
import com.carcast.model.MediaRootDTO
import com.carcast.model.NowPlayingDTO
import com.carcast.model.PortalConfig
import com.carcast.model.VirtualDesktopStateDTO
import com.carcast.model.VirtualTaskDTO
import com.carcast.rtc.AndroidScreenRtcEngine
import com.carcast.security.AppMeta
import com.carcast.security.PinCheckResult
import com.carcast.security.SecurityGuard
import com.carcast.shizuku.ShizukuManager
import com.carcast.shizuku.ShizukuStatus
import com.carcast.shizuku.VirtualDesktopLayout
import com.carcast.shizuku.VirtualDisplayPowerPolicy
import com.carcast.telemetry.PhoneTelemetryEngine
import com.carcast.ui.BlackoutShieldActivity
import com.carcast.util.LogBook
import com.carcast.util.MdnsResponder
import com.carcast.util.NetworkUtils
import com.carcast.util.ViewportScaler
import io.ktor.http.ContentType
import io.ktor.http.Headers
import io.ktor.http.HttpHeaders
import io.ktor.http.HttpStatusCode
import io.ktor.http.content.OutgoingContent
import io.ktor.server.application.ApplicationCall
import io.ktor.server.application.ApplicationCallPipeline
import io.ktor.server.application.call
import io.ktor.server.application.install
import io.ktor.server.cio.CIO
import io.ktor.server.engine.ApplicationEngine
import io.ktor.server.engine.embeddedServer
import io.ktor.server.plugins.autohead.AutoHeadResponse
import io.ktor.server.plugins.partialcontent.PartialContent
import io.ktor.server.request.receiveText
import io.ktor.server.response.header
import io.ktor.server.response.respond
import io.ktor.server.response.respondBytes
import io.ktor.server.response.respondFile
import io.ktor.server.response.respondText
import io.ktor.utils.io.ByteWriteChannel
import io.ktor.utils.io.writeFully
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.routing
import io.ktor.server.websocket.DefaultWebSocketServerSession
import io.ktor.server.websocket.WebSockets
import io.ktor.server.websocket.pingPeriod
import io.ktor.server.websocket.timeout
import io.ktor.server.websocket.webSocket
import io.ktor.websocket.CloseReason
import io.ktor.websocket.Frame
import io.ktor.websocket.close
import io.ktor.websocket.readText
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.floatOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.URLEncoder
import java.time.Duration
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

class CarCastServerService : Service() {

    companion object {
        const val ACTION_START_SERVER = "com.carcast.START_SERVER"
        const val ACTION_STOP_SERVER = "com.carcast.STOP_SERVER"
        const val ACTION_START_CAST = "com.carcast.START_CAST"
        const val ACTION_START_VIRTUAL_CAST = "com.carcast.START_VIRTUAL_CAST"
        const val ACTION_START_SYNTHETIC_CAST = "com.carcast.START_SYNTHETIC_CAST"
        const val ACTION_UPDATE_QUALITY = "com.carcast.UPDATE_QUALITY"
        const val ACTION_STOP_CAST = "com.carcast.STOP_CAST"
        const val ACTION_RELOAD_CONFIG = "com.carcast.RELOAD_CONFIG"
        const val ACTION_PHOTO_FRAME_CMD = "com.carcast.PHOTO_FRAME_CMD"
        const val ACTION_SET_AUDIO_ROUTE = "com.carcast.SET_AUDIO_ROUTE"
        const val ACTION_START_CARLINK = "com.carcast.START_CARLINK"
        const val ACTION_STOP_CARLINK = "com.carcast.STOP_CARLINK"
        const val ACTION_UPDATE_CARLINK_PREFS = "com.carcast.UPDATE_CARLINK_PREFS"
        const val ACTION_CAR_BT_CONNECTED = "com.carcast.CAR_BT_CONNECTED"
        const val ACTION_CAR_BT_DISCONNECTED = "com.carcast.CAR_BT_DISCONNECTED"
        const val ACTION_TOGGLE_SMART_BLACKOUT = "com.carcast.TOGGLE_SMART_BLACKOUT"
        const val ACTION_HANDOFF_TO_VIRTUAL = "com.carcast.HANDOFF_TO_VIRTUAL"
        const val EXTRA_PHOTO_FRAME_ACTION = "photoFrameAction"
        const val EXTRA_AUDIO_ROUTE = "audioRoute"
        const val EXTRA_AUTO_VIEWPORT = "autoViewport"

        const val EXTRA_RESULT_CODE = "resultCode"
        const val EXTRA_DATA_INTENT = "dataIntent"
        const val EXTRA_WIDTH = "width"
        const val EXTRA_HEIGHT = "height"
        const val EXTRA_DPI = "dpi"
        const val EXTRA_FPS = "fps"
        const val EXTRA_AUDIO = "audio"
        const val EXTRA_CONTROL = "control"

        private const val CHANNEL_ID = "carcast_service"
        private const val NOTIFICATION_ID = 1001

        private val _running = MutableStateFlow(false)
        val running: StateFlow<Boolean> = _running

        private val _casting = MutableStateFlow(false)
        val casting: StateFlow<Boolean> = _casting

        private val _virtualMode = MutableStateFlow(false)
        val virtualMode: StateFlow<Boolean> = _virtualMode

        private val _syntheticMode = MutableStateFlow(false)
        val syntheticMode: StateFlow<Boolean> = _syntheticMode

        private val _detectedCarViewport = MutableStateFlow<Pair<Int, Int>?>(null)
        val detectedCarViewport: StateFlow<Pair<Int, Int>?> = _detectedCarViewport

        private val _virtualDisplayId = MutableStateFlow(-1)
        val virtualDisplayId: StateFlow<Int> = _virtualDisplayId

        private val _clientCount = MutableStateFlow(0)
        val clientCount: StateFlow<Int> = _clientCount

        private val _lastError = MutableStateFlow<String?>(null)
        val lastError: StateFlow<String?> = _lastError

        private val _audioRoute = MutableStateFlow("phone")
        val audioRoute: StateFlow<String> = _audioRoute

        private val _localIps = MutableStateFlow<List<String>>(emptyList())
        val localIps: StateFlow<List<String>> = _localIps

        private val _carLinkState = MutableStateFlow(CarLinkUiState())
        val carLinkState: StateFlow<CarLinkUiState> = _carLinkState

        /**
         * 折叠屏自适应投屏分辨率计算（兼容外屏窄竖屏、展开内屏近正方形如 Z Fold、普通宽横屏）：
         * 保证 60fps 硬编像素预算稳定不卡顿，同时保持画面原始纵横比。
         */
        fun computeAdaptiveCaptureDimensions(displayW: Int, displayH: Int, shortSideTarget: Int): Pair<Int, Int> {
            val w = displayW.coerceAtLeast(1)
            val h = displayH.coerceAtLeast(1)
            val clampedTarget = shortSideTarget.coerceIn(480, 1080)
            val ratio = w.toDouble() / h.toDouble()
            val maxLongSide = if (clampedTarget <= 800) 1600 else 1920

            // 折叠屏展开态近正方形屏幕（如 Z Fold8 Ultra 内屏 ~0.75..1.35 纵横比）：按像素总量控上限，防 60fps 编码过载
            if (ratio in 0.75..1.35) {
                val maxPixels = if (clampedTarget <= 800) 1_050_000.0 else 1_450_000.0
                val scale = kotlin.math.sqrt(maxPixels / (w.toDouble() * h.toDouble())).coerceAtMost(1.0)
                val outW = (w * scale).toInt().coerceIn(480, maxLongSide)
                val outH = (h * scale).toInt().coerceIn(480, maxLongSide)
                return outW to outH
            }

            return if (w >= h) {
                // 宽横屏：限制最大长边为 1600/1920
                var outH = clampedTarget
                var outW = (outH * ratio).toInt()
                if (outW > maxLongSide) {
                    outW = maxLongSide
                    outH = (outW / ratio).toInt().coerceAtLeast(360)
                }
                outW to outH
            } else {
                // 竖屏（含折叠屏窄外屏）：高度放宽至 1280，保证小字清晰锐利
                val outH = clampedTarget.coerceAtLeast(1280).coerceAtMost(1440)
                val outW = (outH * ratio).toInt().coerceAtLeast(420)
                outW to outH
            }
        }
    }

    private data class WsPeer(
        val session: DefaultWebSocketServerSession,
        @Volatile var wantAudio: Boolean = false,
        val serverIp: String? = null,
        val remoteIp: String? = null
    )

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
    private val controlDispatcher = Dispatchers.IO.limitedParallelism(1)
    private val audioBroadcastChannel = Channel<ByteArray>(
        capacity = 8,
        onBufferOverflow = BufferOverflow.DROP_OLDEST
    )
    private val mainHandler = Handler(Looper.getMainLooper())
    private val json = Json { ignoreUnknownKeys = true; encodeDefaults = true }
    private lateinit var configStore: ConfigStore
    private lateinit var rtcEngine: AndroidScreenRtcEngine
    private lateinit var mdnsResponder: MdnsResponder
    private lateinit var keepAliveManager: BackgroundKeepAliveManager
    private lateinit var carLinkController: CarLinkController
    private lateinit var telemetryEngine: PhoneTelemetryEngine

    @Volatile
    private var dataSyncTimedOut = false

    @Volatile
    private var mediaProjectionFgsActive = false
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    private val securityGuard = SecurityGuard()
    private var ktorServer: ApplicationEngine? = null
    private var activeHttpPort: Int = 8889
    private val wsClients = ConcurrentHashMap<String, WsPeer>()
    private val lastRtcJoinAtMs = ConcurrentHashMap<String, Long>()
    private val compatAudioQueue = ArrayDeque<ByteArray>(20)

    @Volatile
    private var lastCompatAudioRequestMs = 0L

    private val compatAudioIdleRelease = Runnable {
        syncAudioCaptureDemand()
    }

    @Volatile
    private var activeRtcViewerId: String? = null

    @Volatile
    private var autoViewportMatch = true

    @Volatile
    private var lastClientViewport: Pair<Int, Int>? = null

    @Volatile
    private var audioEnabled = false

    @Volatile
    private var preferredAudioRoute = "phone"

    @Volatile
    private var controlEnabled = true

    @Volatile
    private var lastTargetHeight = 800

    @Volatile
    private var lastFps = 60

    @Volatile
    private var lastVirtualDpi = 200

    @Volatile
    private var forceLandscapeEnabled = true

    @Volatile
    private var virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE

    @Volatile
    private var virtualLeftPkg = ""

    @Volatile
    private var virtualRightPkg = ""

    private val iconCache = ConcurrentHashMap<String, ByteArray>()

    @Volatile
    private var lastObservedDisplayBounds: Pair<Int, Int> = 0 to 0

    private val pendingDisplayResize = Runnable {
        if (::rtcEngine.isInitialized && rtcEngine.isCasting && !rtcEngine.isVirtualMode) {
            val (outW, outH) = computeCaptureDimensions(lastTargetHeight)
            val alignedW = AndroidScreenRtcEngine.align16(outW)
            val alignedH = AndroidScreenRtcEngine.align16(outH)
            if (alignedW != rtcEngine.currentWidth || alignedH != rtcEngine.currentHeight) {
                rtcEngine.updateOrientation(outW, outH, lastFps)
            }
        }
    }

    private val displayListener = object : DisplayManager.DisplayListener {
        override fun onDisplayAdded(displayId: Int) = Unit
        override fun onDisplayRemoved(displayId: Int) = Unit
        override fun onDisplayChanged(displayId: Int) {
            if (::rtcEngine.isInitialized && rtcEngine.isCasting && rtcEngine.isVirtualMode &&
                displayId > 0 && displayId == rtcEngine.activeDisplayId
            ) {
                val dm = getSystemService(Context.DISPLAY_SERVICE) as? DisplayManager
                val vdState = runCatching { dm?.getDisplay(displayId)?.state }.getOrNull()
                if (vdState != null && vdState != Display.STATE_ON) {
                    scheduleVirtualDisplayWakeRecovery("display_state_$vdState")
                }
                return
            }
            if (displayId != Display.DEFAULT_DISPLAY) return
            val bounds = currentDefaultDisplayBounds()
            if (bounds == lastObservedDisplayBounds) return
            lastObservedDisplayBounds = bounds
            if (::rtcEngine.isInitialized && rtcEngine.isCasting && !rtcEngine.isVirtualMode) {
                mainHandler.removeCallbacks(pendingDisplayResize)
                mainHandler.postDelayed(pendingDisplayResize, 350L)
            }
        }
    }

    @Volatile
    private var lastVdRecoveryTriggerMs: Long = 0L

    private val screenPowerReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            val action = intent?.action ?: return
            when (action) {
                Intent.ACTION_SCREEN_OFF -> {
                    // 若此前处于物理熄屏护航态，但用户主动按了实体电源键锁屏，恢复超时设定以免泄漏 24h 超时
                    if (ShizukuManager.physicalScreenOff.value) {
                        scope.launch(Dispatchers.IO) {
                            ShizukuManager.setPhysicalScreenPower(true)
                            broadcastStatus()
                        }
                    }
                    if (::rtcEngine.isInitialized && rtcEngine.isCasting && rtcEngine.isVirtualMode &&
                        rtcEngine.activeDisplayId > 0
                    ) {
                        scheduleVirtualDisplayWakeRecovery("action_screen_off")
                    }
                }
                Intent.ACTION_SCREEN_ON, Intent.ACTION_USER_PRESENT -> {
                    if (ShizukuManager.physicalScreenOff.value) {
                        scope.launch(Dispatchers.IO) {
                            ShizukuManager.setPhysicalScreenPower(true)
                            broadcastStatus()
                        }
                    }
                }
            }
        }
    }

    private fun scheduleVirtualDisplayWakeRecovery(reason: String) {
        val now = System.currentTimeMillis()
        if (now - lastVdRecoveryTriggerMs < 250L) return
        lastVdRecoveryTriggerMs = now
        val targetDisplayId = if (::rtcEngine.isInitialized) rtcEngine.activeDisplayId else -1
        if (targetDisplayId <= 0) return

        scope.launch {
            var coupledWarned = false
            var recoveredAny = false
            var prevDelay = 0L
            for (delayMs in VirtualDisplayPowerPolicy.SCREEN_OFF_RECOVERY_DELAYS_MS) {
                val wait = (delayMs - prevDelay).coerceAtLeast(0L)
                prevDelay = delayMs
                if (wait > 0L) delay(wait)
                if (!::rtcEngine.isInitialized || !rtcEngine.isCasting || !rtcEngine.isVirtualMode ||
                    rtcEngine.activeDisplayId != targetDisplayId
                ) {
                    break
                }
                val awake = ShizukuManager.ensureVirtualDisplayAwake(targetDisplayId)
                val detail = ShizukuManager.getLastBridgeError()
                if (detail.startsWith("coupled_default_group")) {
                    if (!coupledWarned) {
                        coupledWarned = true
                        LogBook.w(
                            "VD-POWER",
                            "ROM coupled virtual display #$targetDisplayId to default group 0 on $reason ($detail); use 熄屏 instead of power-button lock"
                        )
                    }
                    break
                }
                if (awake) {
                    recoveredAny = true
                    rtcEngine.nudgeVirtualDisplayKeyFrame()
                    LogBook.i("VD-POWER", "Recovered virtual display #$targetDisplayId after $reason (+${delayMs}ms): $detail")
                    if (delayMs >= 420L) break
                } else {
                    LogBook.w("VD-POWER", "Virtual display #$targetDisplayId still asleep after $reason (+${delayMs}ms): $detail")
                }
            }
            if (recoveredAny) {
                broadcastStatus()
            }
        }
    }

    @Volatile
    private var pendingTargetViewport: Pair<Int, Int>? = null

    private val pendingViewportResize = Runnable {
        val vp = pendingTargetViewport ?: return@Runnable
        if (!autoViewportMatch || !rtcEngine.isCasting || !rtcEngine.isVirtualMode) return@Runnable
        val (targetW, targetH) = ViewportScaler.computeAdaptiveVirtualSize(vp.first, vp.second)
        val dw = kotlin.math.abs(targetW - rtcEngine.currentWidth)
        val dh = kotlin.math.abs(targetH - rtcEngine.currentHeight)
        if (dw >= 16 || dh >= 16) {
            rtcEngine.updateOrientation(targetW, targetH, lastFps, lastVirtualDpi)
            val displayId = rtcEngine.activeDisplayId
            if (displayId > 0 && virtualLayoutRatio != VirtualDesktopLayout.RATIO_SINGLE &&
                virtualLeftPkg.isNotEmpty() && virtualRightPkg.isNotEmpty()
            ) {
                scope.launch {
                    delay(120)
                    val tasks = ShizukuManager.listRunningTasks().filter { it.displayId == displayId }
                    val split = VirtualDesktopLayout.computeSplitBounds(targetW, targetH, virtualLayoutRatio)
                    tasks.firstOrNull { it.packageName == virtualLeftPkg }?.let {
                        ShizukuManager.resizeTaskBounds(it.taskId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.left)
                    }
                    tasks.firstOrNull { it.packageName == virtualRightPkg }?.let {
                        ShizukuManager.resizeTaskBounds(it.taskId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.right)
                    }
                }
            }
        }
    }

    private val pendingNetworkRefresh = Runnable {
        val fresh = NetworkUtils.localIPv4Addresses()
        val changed = fresh != _localIps.value
        _localIps.value = fresh
        if (::mdnsResponder.isInitialized && _running.value) {
            mdnsResponder.announceNow()
        }
        if (changed && _running.value) {
            LogBook.i("NET", "Network changed -> local IPs=${fresh.joinToString(",")}")
            broadcastStatus()
            updateNotification()
            JyCastTileService.requestRefresh(applicationContext)
        }
    }

    private val hotspotStateReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == "android.net.wifi.WIFI_AP_STATE_CHANGED") {
                mainHandler.removeCallbacks(pendingNetworkRefresh)
                mainHandler.postDelayed(pendingNetworkRefresh, 200L)
            }
        }
    }

    private val pendingBtAutoStop = Runnable {
        val prefs = configStore.load()
        if (CarBluetoothPolicy.shouldAutoStopAfterGrace(
                prefs = prefs,
                connectedClients = wsClients.size,
                casting = _casting.value,
                carLinkActive = _carLinkState.value.active
            )
        ) {
            LogBook.i("BT-AUTO", "30s grace elapsed with zero active car clients -> auto-stopping server")
            keepAliveManager.setServiceShouldRun(false)
            dataSyncTimedOut = false
            mediaProjectionFgsActive = false
            if (::carLinkController.isInitialized) carLinkController.stop()
            stopCastingInternal()
            stopHttpServer()
            keepAliveManager.releaseLocks()
            JyCastTileService.requestRefresh(applicationContext)
            stopForeground(STOP_FOREGROUND_REMOVE)
            stopSelf()
        } else {
            LogBook.i("BT-AUTO", "Cancelled auto-stop (active clients=${wsClients.size}, casting=${_casting.value}, carLink=${_carLinkState.value.active})")
        }
    }

    override fun onCreate() {
        super.onCreate()
        configStore = ConfigStore(applicationContext)
        mdnsResponder = MdnsResponder(applicationContext)
        keepAliveManager = BackgroundKeepAliveManager(applicationContext)
        telemetryEngine = PhoneTelemetryEngine(applicationContext)
        _localIps.value = NetworkUtils.localIPv4Addresses()
        val initRoute = normalizeAudioRoute(configStore.load().castAudioRoute)
        preferredAudioRoute = initRoute
        audioEnabled = initRoute == "car"
        _audioRoute.value = initRoute
        lastObservedDisplayBounds = currentDefaultDisplayBounds()
        runCatching {
            val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
            dm.registerDisplayListener(displayListener, mainHandler)
        }
        runCatching {
            val filter = IntentFilter().apply {
                addAction(Intent.ACTION_SCREEN_OFF)
                addAction(Intent.ACTION_SCREEN_ON)
                addAction(Intent.ACTION_USER_PRESENT)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(screenPowerReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
            } else {
                registerReceiver(screenPowerReceiver, filter)
            }
        }
        runCatching {
            val apFilter = IntentFilter("android.net.wifi.WIFI_AP_STATE_CHANGED")
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                registerReceiver(hotspotStateReceiver, apFilter, Context.RECEIVER_EXPORTED)
            } else {
                registerReceiver(hotspotStateReceiver, apFilter)
            }
        }
        runCatching {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val cb = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    mainHandler.removeCallbacks(pendingNetworkRefresh)
                    mainHandler.postDelayed(pendingNetworkRefresh, 250L)
                }

                override fun onLinkPropertiesChanged(network: Network, linkProperties: LinkProperties) {
                    mainHandler.removeCallbacks(pendingNetworkRefresh)
                    mainHandler.postDelayed(pendingNetworkRefresh, 250L)
                }

                override fun onLost(network: Network) {
                    mainHandler.removeCallbacks(pendingNetworkRefresh)
                    mainHandler.postDelayed(pendingNetworkRefresh, 250L)
                }
            }
            // 移除 NET_CAPABILITY_INTERNET 限制，确保无外网车机热点与手机热点网卡切换都能 250ms 内实时触发
            val allLanReq = NetworkRequest.Builder()
                .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            cm.registerNetworkCallback(allLanReq, cb)
            networkCallback = cb
        }
        // 有界背压音频广播协程（随 scope 在 onDestroy 自动销毁，单客户端阻塞超时隔离，零协程堆积与滞后）
        scope.launch {
            for (packet in audioBroadcastChannel) {
                for (peer in wsClients.values) {
                    if (peer.wantAudio) {
                        runCatching {
                            withTimeoutOrNull(1200L) {
                                peer.session.send(Frame.Binary(true, packet))
                            }
                        }
                    }
                }
            }
        }
        rtcEngine = AndroidScreenRtcEngine(
            context = applicationContext,
            onSendJson = { clientId, text ->
                scope.launch {
                    wsClients[clientId]?.session?.let {
                        runCatching {
                            withTimeoutOrNull(1500L) { it.send(Frame.Text(text)) }
                        }
                    }
                }
            },
            onAudioPcm = { packet ->
                synchronized(compatAudioQueue) {
                    if (compatAudioQueue.size >= 16) compatAudioQueue.removeFirst()
                    compatAudioQueue.addLast(packet)
                }
                if (wsClients.values.any { it.wantAudio }) {
                    audioBroadcastChannel.trySend(packet)
                }
            },
            onControlPayload = { payload ->
                dispatchControlPayload(payload)
            },
            onCaptureStopped = { reason ->
                _casting.value = false
                _virtualMode.value = false
                _syntheticMode.value = false
                _virtualDisplayId.value = -1
                if (!reason.isNullOrBlank()) {
                    _lastError.value = reason
                    LogBook.w("CAST", "Capture stopped: $reason")
                }
                updateNotification()
                broadcastStatus()
            },
            onAudioStateChanged = {
                broadcastStatus()
            }
        )
        ensureNotificationChannel()
        carLinkController = CarLinkController(
            context = applicationContext,
            onStopNormalCast = { stopCastingInternal() }
        )
        syncCarLinkPrefsFromStore()
        scope.launch {
            carLinkController.state.collect { st ->
                val prevActive = _carLinkState.value.active
                _carLinkState.value = st
                if (prevActive != st.active && _running.value) {
                    updateNotification()
                    broadcastStatus()
                }
            }
        }
        scope.launch {
            ShizukuManager.status.collect { st ->
                if (st == ShizukuStatus.READY && _running.value) {
                    keepAliveManager.maybeApplyUid2000BackgroundWhitelist(scope)
                }
            }
        }
    }

    private fun syncCarLinkPrefsFromStore() {
        if (!::carLinkController.isInitialized) return
        val p = configStore.load()
        carLinkController.updatePreferences(
            source = CarLinkSourceProfile.fromId(p.carLinkSource),
            width = p.carLinkWidth,
            height = p.carLinkHeight,
            fps = p.carLinkFps,
            defaultBrowserAudio = p.carLinkBrowserAudio,
            enableEasyConn = p.carLinkEasyConnEnabled,
            ecHost = p.carLinkEasyConnHost,
        )
        carLinkController.updateNightMode(p.portalConfig.theme != "light")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null) {
            if (BackgroundKeepAlivePolicy.shouldRestoreOnNullIntent(keepAliveManager.wasServiceRunning())) {
                LogBook.i("KEEPALIVE", "START_STICKY restart detected -> restoring foreground LAN server")
                dataSyncTimedOut = false
                promoteForeground(includeMediaProjection = false)
                startHttpServer()
                return START_STICKY
            }
            stopSelf(startId)
            return START_NOT_STICKY
        }

        when (intent.action) {
            ACTION_START_SERVER, ACTION_CAR_BT_CONNECTED -> {
                mainHandler.removeCallbacks(pendingBtAutoStop)
                keepAliveManager.setServiceShouldRun(true)
                dataSyncTimedOut = false
                promoteForeground(includeMediaProjection = false)
                startHttpServer()
                JyCastTileService.requestRefresh(applicationContext)
            }
            ACTION_CAR_BT_DISCONNECTED -> {
                mainHandler.removeCallbacks(pendingBtAutoStop)
                mainHandler.postDelayed(pendingBtAutoStop, CarBluetoothPolicy.DISCONNECT_GRACE_MS)
            }
            ACTION_TOGGLE_SMART_BLACKOUT -> {
                val wantOff = currentScreenOffMode() == "off"
                setSmartScreenOff(wantOff)
                broadcastStatus()
            }
            ACTION_HANDOFF_TO_VIRTUAL -> {
                scope.launch {
                    val (displayId, autoStarted) = ensureVirtualDisplayReady()
                    if (displayId > 0) {
                        if (autoStarted) delay(280)
                        val tasks = ShizukuManager.listRunningTasks()
                        val phoneTop = tasks.firstOrNull { it.displayId == Display.DEFAULT_DISPLAY }
                        if (phoneTop != null) {
                            ShizukuManager.moveTaskToDisplay(
                                phoneTop.taskId,
                                displayId,
                                VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN,
                                null
                            )
                            virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
                            virtualLeftPkg = phoneTop.packageName
                            virtualRightPkg = ""
                            applyPerAppDpiIfSaved(phoneTop.packageName, displayId)
                            broadcastStatus()
                        }
                    }
                }
            }
            ACTION_STOP_SERVER -> {
                mainHandler.removeCallbacks(pendingBtAutoStop)
                keepAliveManager.setServiceShouldRun(false)
                dataSyncTimedOut = false
                mediaProjectionFgsActive = false
                if (::carLinkController.isInitialized) carLinkController.stop()
                stopCastingInternal()
                stopHttpServer()
                keepAliveManager.releaseLocks()
                JyCastTileService.requestRefresh(applicationContext)
                stopForeground(STOP_FOREGROUND_REMOVE)
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_START_CARLINK -> {
                _lastError.value = null
                keepAliveManager.setServiceShouldRun(true)
                promoteForeground(includeMediaProjection = false)
                if (ktorServer == null) startHttpServer()
                syncCarLinkPrefsFromStore()
                val vp = lastClientViewport
                val out = carLinkController.start(vp?.first ?: 0, vp?.second ?: 0, launchOemApp = true)
                if (!out.launched) {
                    _lastError.value = out.summary
                }
                updateNotification()
                broadcastStatus()
            }
            ACTION_STOP_CARLINK -> {
                if (::carLinkController.isInitialized) carLinkController.stop()
                updateNotification()
                broadcastStatus()
            }
            ACTION_UPDATE_CARLINK_PREFS -> {
                syncCarLinkPrefsFromStore()
                broadcastStatus()
            }
            ACTION_START_CAST -> {
                _lastError.value = null
                keepAliveManager.setServiceShouldRun(true)
                if (::carLinkController.isInitialized && _carLinkState.value.active) {
                    carLinkController.stop()
                }
                runCatching {
                    promoteForeground(includeMediaProjection = true)
                    if (ktorServer == null) startHttpServer()
                    val resultCode = intent.getIntExtra(EXTRA_RESULT_CODE, 0)
                    val dataIntent: Intent? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        intent.getParcelableExtra(EXTRA_DATA_INTENT, Intent::class.java)
                    } else {
                        @Suppress("DEPRECATION")
                        intent.getParcelableExtra(EXTRA_DATA_INTENT)
                    }
                    val targetHeight = intent.getIntExtra(EXTRA_HEIGHT, 800)
                    val fps = intent.getIntExtra(EXTRA_FPS, 60)
                    lastTargetHeight = targetHeight
                    lastFps = fps
                    val routeFromPrefs = normalizeAudioRoute(configStore.load().castAudioRoute)
                    val wantAudioOnStart = intent.getBooleanExtra(EXTRA_AUDIO, routeFromPrefs == "car")
                    preferredAudioRoute = if (wantAudioOnStart) "car" else "phone"
                    _audioRoute.value = preferredAudioRoute
                    audioEnabled = wantAudioOnStart
                    controlEnabled = intent.getBooleanExtra(EXTRA_CONTROL, true)

                    if (dataIntent == null) {
                        throw IllegalStateException("未收到录屏授权数据")
                    }
                    lastObservedDisplayBounds = currentDefaultDisplayBounds()
                    val (outW, outH) = computeCaptureDimensions(targetHeight)
                    rtcEngine.startCapture(resultCode, dataIntent, outW, outH, fps, audioEnabled && wsClients.isNotEmpty())
                    _casting.value = true
                    _virtualMode.value = false
                    _virtualDisplayId.value = -1
                    syncAudioCaptureDemand()
                    updateNotification()
                    broadcastStatus()
                }.onFailure { err ->
                    stopCastingInternal()
                    _lastError.value = "启动投屏失败：${err.javaClass.simpleName}: ${err.message}"
                    updateNotification()
                    broadcastStatus()
                }
            }
            ACTION_START_VIRTUAL_CAST -> {
                _lastError.value = null
                keepAliveManager.setServiceShouldRun(true)
                if (::carLinkController.isInitialized && _carLinkState.value.active) {
                    carLinkController.stop()
                }
                runCatching {
                    promoteForeground(includeMediaProjection = false)
                    if (ktorServer == null) startHttpServer()
                    ShizukuManager.init(applicationContext)
                    val w = intent.getIntExtra(EXTRA_WIDTH, 1600)
                    val h = intent.getIntExtra(EXTRA_HEIGHT, 800)
                    val dpi = intent.getIntExtra(EXTRA_DPI, 200)
                    val fps = intent.getIntExtra(EXTRA_FPS, 60)
                    autoViewportMatch = intent.getBooleanExtra(EXTRA_AUTO_VIEWPORT, true)
                    controlEnabled = intent.getBooleanExtra(EXTRA_CONTROL, true)
                    val (effW, effH) = if (autoViewportMatch && lastClientViewport != null) {
                        val vp = lastClientViewport!!
                        ViewportScaler.computeAdaptiveVirtualSize(vp.first, vp.second)
                    } else {
                        w to h
                    }
                    startVirtualDisplayInternal(effW, effH, dpi, fps)
                }.onFailure { err ->
                    stopCastingInternal()
                    _lastError.value = "启动独立虚拟副屏失败：${err.message}"
                    LogBook.e("CAST", "Virtual cast failed", err)
                    updateNotification()
                    broadcastStatus()
                }
            }
            ACTION_START_SYNTHETIC_CAST -> {
                _lastError.value = null
                keepAliveManager.setServiceShouldRun(true)
                runCatching {
                    promoteForeground(includeMediaProjection = false)
                    if (ktorServer == null) startHttpServer()
                    val vp = lastClientViewport
                    val (w, h) = if (vp != null) {
                        ViewportScaler.computeAdaptiveVirtualSize(vp.first, vp.second)
                    } else {
                        1600 to 800
                    }
                    rtcEngine.startSyntheticDiagnosticCapture(w, h, 60)
                    _casting.value = true
                    _virtualMode.value = false
                    _syntheticMode.value = true
                    _virtualDisplayId.value = -1
                    updateNotification()
                    broadcastStatus()
                }.onFailure { err ->
                    stopCastingInternal()
                    _lastError.value = "启动诊断测试画面失败：${err.message}"
                    LogBook.e("CAST", "Synthetic cast failed", err)
                    updateNotification()
                    broadcastStatus()
                }
            }
            ACTION_UPDATE_QUALITY -> {
                val fps = intent.getIntExtra(EXTRA_FPS, lastFps)
                lastFps = fps
                autoViewportMatch = intent.getBooleanExtra(EXTRA_AUTO_VIEWPORT, autoViewportMatch)
                if (rtcEngine.isCasting) {
                    if (rtcEngine.isVirtualMode) {
                        val (w, h) = if (autoViewportMatch && lastClientViewport != null) {
                            val vp = lastClientViewport!!
                            ViewportScaler.computeAdaptiveVirtualSize(vp.first, vp.second)
                        } else {
                            intent.getIntExtra(EXTRA_WIDTH, rtcEngine.currentWidth) to
                                intent.getIntExtra(EXTRA_HEIGHT, rtcEngine.currentHeight)
                        }
                        rtcEngine.updateOrientation(w, h, fps)
                    } else if (!rtcEngine.isSyntheticMode) {
                        val targetHeight = intent.getIntExtra(EXTRA_HEIGHT, lastTargetHeight)
                        lastTargetHeight = targetHeight
                        val (outW, outH) = computeCaptureDimensions(targetHeight)
                        rtcEngine.updateOrientation(outW, outH, fps)
                    }
                }
            }
            ACTION_STOP_CAST -> {
                stopCastingInternal()
                updateNotification()
                broadcastStatus()
            }
            ACTION_RELOAD_CONFIG -> {
                val curPrefs = configStore.load()
                if (ktorServer != null && curPrefs.port != activeHttpPort) {
                    LogBook.i("NET", "HTTP port changed $activeHttpPort -> ${curPrefs.port}, restarting local server")
                    stopHttpServer()
                    startHttpServer()
                }
                val savedRoute = normalizeAudioRoute(curPrefs.castAudioRoute)
                if (savedRoute != preferredAudioRoute) {
                    applyAudioRoute(savedRoute, persist = false)
                }
                syncCarLinkPrefsFromStore()
                broadcastConfig()
                broadcastStatus()
            }
            ACTION_SET_AUDIO_ROUTE -> {
                val nextRoute = normalizeAudioRoute(intent.getStringExtra(EXTRA_AUDIO_ROUTE))
                applyAudioRoute(nextRoute, persist = true)
            }
            ACTION_PHOTO_FRAME_CMD -> {
                val frameAction = intent.getStringExtra(EXTRA_PHOTO_FRAME_ACTION)?.trim().orEmpty()
                if (frameAction in setOf("enter", "exit", "next", "prev")) {
                    broadcastPhotoFrameCommand(frameAction)
                }
            }
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onTaskRemoved(rootIntent: Intent?) {
        if (_running.value) {
            LogBook.i("KEEPALIVE", "Task removed from Recents; keeping foreground service and locks alive")
            if (::keepAliveManager.isInitialized) {
                keepAliveManager.acquireLocks()
            }
            runCatching { updateNotification() }
        }
        super.onTaskRemoved(rootIntent)
    }

    override fun onTimeout(startId: Int, fgsType: Int) {
        if (BackgroundKeepAlivePolicy.isDataSyncTimeout(fgsType)) {
            dataSyncTimedOut = true
            LogBook.w("KEEPALIVE", "Android 15 dataSync FGS timeout reached -> continuing with mediaPlayback FGS")
            if (_running.value) {
                runCatching { promoteForeground(includeMediaProjection = mediaProjectionFgsActive) }
            } else {
                stopSelf(startId)
            }
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        if (rtcEngine.isCasting && !rtcEngine.isVirtualMode) {
            val (outW, outH) = computeCaptureDimensions(lastTargetHeight)
            rtcEngine.updateOrientation(outW, outH, lastFps)
        }
    }

    @Suppress("DEPRECATION")
    private fun currentDefaultDisplayBounds(): Pair<Int, Int> {
        runCatching {
            val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
            val d = dm.getDisplay(Display.DEFAULT_DISPLAY)
            if (d != null) {
                val pt = Point()
                d.getRealSize(pt)
                if (pt.x > 0 && pt.y > 0) return pt.x to pt.y
            }
        }
        val m = resources.displayMetrics
        return m.widthPixels.coerceAtLeast(1) to m.heightPixels.coerceAtLeast(1)
    }

    private fun computeCaptureDimensions(shortSideTarget: Int): Pair<Int, Int> {
        val (w, h) = currentDefaultDisplayBounds()
        return computeAdaptiveCaptureDimensions(w, h, shortSideTarget)
    }

    private fun dispatchControlPayload(payload: ControlPayload) {
        if (rtcEngine.isSyntheticMode && payload.t == "touch" && payload.x != null && payload.y != null) {
            rtcEngine.recordDiagnosticTouch(payload.x, payload.y)
            return
        }
        val prefs = configStore.load()
        val isMediaKey = payload.t == "key" && payload.code in setOf(
            "VOL_UP", "VOL_DOWN", "MUTE", "MEDIA_PREV", "MEDIA_PLAY_PAUSE", "MEDIA_NEXT"
        )
        if (!isMediaKey && (!controlEnabled || !prefs.allowRemoteControl)) return

        val shizukuAllowed = ShizukuManager.isReady()
        if (rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0 && shizukuAllowed) {
            val dispId = rtcEngine.activeDisplayId
            val vw = rtcEngine.currentWidth
            val vh = rtcEngine.currentHeight
            scope.launch(controlDispatcher) {
                ShizukuManager.handleControl(
                    payload = payload,
                    displayId = dispId,
                    width = vw,
                    height = vh
                )
            }
            return
        }

        // 媒体与音量按键无需 Shizuku 或无障碍，直接通过标准 Android AudioManager 控制手机
        if (isMediaKey) {
            if (shizukuAllowed) {
                val dm = resources.displayMetrics
                val dw = dm.widthPixels
                val dh = dm.heightPixels
                scope.launch(controlDispatcher) { ShizukuManager.handleControl(payload, 0, dw, dh) }
            } else {
                handleStandardMediaKey(payload.code)
            }
            return
        }

        // 主屏模式：高级模式且 Shizuku 就绪时优先走硬件注入，否则走标准无障碍服务
        if (shizukuAllowed) {
            val (dw, dh) = currentDefaultDisplayBounds()
            scope.launch(controlDispatcher) {
                ShizukuManager.handleControl(payload, 0, dw, dh)
            }
        } else {
            CarCastAccessibilityService.instance?.handleControl(payload)
        }
    }

    private fun handleStandardMediaKey(code: String?): Boolean {
        val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager ?: return false
        return runCatching {
            when (code) {
                "VOL_UP" -> {
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
                    true
                }
                "VOL_DOWN" -> {
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
                    true
                }
                "MUTE" -> {
                    am.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_TOGGLE_MUTE, AudioManager.FLAG_SHOW_UI)
                    true
                }
                "MEDIA_PREV" -> {
                    am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PREVIOUS))
                    am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PREVIOUS))
                    true
                }
                "MEDIA_PLAY_PAUSE", "SPACE" -> {
                    am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE))
                    am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE))
                    true
                }
                "MEDIA_NEXT" -> {
                    am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_NEXT))
                    am.dispatchMediaKeyEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_NEXT))
                    true
                }
                else -> false
            }
        }.getOrDefault(false)
    }

    private fun launchIntentStandard(intent: Intent): Pair<Boolean, String> {
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)
        if (CarCastAccessibilityService.startActivityFromService(intent)) {
            return true to ""
        }
        return runCatching {
            applicationContext.startActivity(intent)
            true to ""
        }.getOrElse { err ->
            val hint = if (!Settings.canDrawOverlays(applicationContext) && !CarCastAccessibilityService.isEnabled()) {
                "请在手机 JY Cast「我的」开启「后台拉起应用（悬浮窗）」或「无障碍」权限"
            } else {
                err.message ?: "启动应用失败"
            }
            false to hint
        }
    }

    override fun onDestroy() {
        mainHandler.removeCallbacks(pendingDisplayResize)
        mainHandler.removeCallbacks(pendingViewportResize)
        mainHandler.removeCallbacks(compatAudioIdleRelease)
        mainHandler.removeCallbacks(pendingNetworkRefresh)
        mainHandler.removeCallbacks(pendingBtAutoStop)
        runCatching {
            val cm = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            networkCallback?.let { cm.unregisterNetworkCallback(it) }
            networkCallback = null
        }
        runCatching {
            unregisterReceiver(hotspotStateReceiver)
        }
        runCatching {
            unregisterReceiver(screenPowerReceiver)
        }
        runCatching {
            val dm = getSystemService(Context.DISPLAY_SERVICE) as DisplayManager
            dm.unregisterDisplayListener(displayListener)
        }
        if (::carLinkController.isInitialized) {
            carLinkController.stop()
        }
        if (::telemetryEngine.isInitialized) {
            telemetryEngine.stop()
        }
        stopCastingInternal()
        stopHttpServer()
        if (::keepAliveManager.isInitialized) {
            keepAliveManager.releaseLocks()
        }
        audioBroadcastChannel.close()
        scope.cancel()
        super.onDestroy()
    }

    private fun startHttpServer() {
        if (ktorServer != null) return
        val port = configStore.load().port
        activeHttpPort = port

        ktorServer = embeddedServer(CIO, port = port, host = "0.0.0.0") {
            install(WebSockets) {
                pingPeriod = Duration.ofSeconds(15)
                timeout = Duration.ofSeconds(30)
            }
            install(AutoHeadResponse)
            install(PartialContent)

            intercept(ApplicationCallPipeline.Plugins) {
                call.response.header("X-Content-Type-Options", "nosniff")
                call.response.header("X-Frame-Options", "SAMEORIGIN")
                call.response.header("Referrer-Policy", "no-referrer")
            }

            routing {
                get("/api/auth/status") {
                    val prefs = configStore.load()
                    val ip = call.request.local.remoteHost
                    val authed = !prefs.pinEnabled || SecurityGuard.constantTimeEquals(extractPin(call).orEmpty(), prefs.accessPin)
                    val locked = securityGuard.lockRemainingSeconds(ip)
                    val payload = """{"pinRequired":${prefs.pinEnabled},"authenticated":$authed,"lockedSeconds":$locked,"version":"${AppMeta.VERSION_NAME}","platform":"android"}"""
                    call.respondText(payload, ContentType.Application.Json)
                }

                post("/api/auth/verify") {
                    val prefs = configStore.load()
                    if (!prefs.pinEnabled) {
                        call.respondText("""{"ok":true}""", ContentType.Application.Json)
                        return@post
                    }
                    val ip = call.request.local.remoteHost
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val bodyPin = runCatching {
                        json.parseToJsonElement(body).jsonObject["pin"]?.jsonPrimitive?.content
                    }.getOrNull()
                    val provided = bodyPin ?: extractPin(call)
                    when (val res = securityGuard.verifyPin(ip, provided, prefs.accessPin)) {
                        is PinCheckResult.Allowed -> {
                            call.response.header("Set-Cookie", "carcast_pin=${prefs.accessPin}; Path=/; SameSite=Strict")
                            call.respondText("""{"ok":true}""", ContentType.Application.Json)
                        }
                        is PinCheckResult.Denied -> {
                            call.respondText(
                                """{"ok":false,"error":"安全码错误","remainingAttempts":${res.remainingAttempts}}""",
                                ContentType.Application.Json,
                                HttpStatusCode.Unauthorized
                            )
                        }
                        is PinCheckResult.Locked -> {
                            call.respondText(
                                """{"ok":false,"error":"尝试次数过多，请稍后再试","lockedSeconds":${res.retryAfterSeconds}}""",
                                ContentType.Application.Json,
                                HttpStatusCode.TooManyRequests
                            )
                        }
                    }
                }

                get("/api/info") {
                    if (!ensureAuthorized(call)) return@get
                    call.respondText(json.encodeToString(buildHostInfo()), ContentType.Application.Json)
                }

                get("/api/telemetry") {
                    if (!ensureAuthorized(call)) return@get
                    val snap = telemetryEngine.getSnapshot()
                    call.respondText(json.encodeToString(snap), ContentType.Application.Json)
                }

                post("/api/telemetry/calibrate") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val mountMode = obj?.get("mountMode")?.jsonPrimitive?.content
                    val seaLevelHpa = obj?.get("seaLevelPressureHpa")?.jsonPrimitive?.floatOrNull
                    val knownAlt = obj?.get("knownAltitudeMeters")?.jsonPrimitive?.floatOrNull
                    val syncQnhFromGps = obj?.get("syncQnhFromGps")?.jsonPrimitive?.booleanOrNull ?: false
                    val snap = telemetryEngine.calibrateLevel(
                        mountModeCode = mountMode,
                        seaLevelHpaOverride = seaLevelHpa,
                        knownAltitudeMeters = knownAlt,
                        syncQnhFromGps = syncQnhFromGps
                    )
                    call.respondText(json.encodeToString(snap), ContentType.Application.Json)
                }

                post("/api/telemetry/options") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val nvhEnabled = obj?.get("nvhEnabled")?.jsonPrimitive?.booleanOrNull
                    val armLaunch = obj?.get("armLaunch")?.jsonPrimitive?.booleanOrNull ?: false
                    val snap = telemetryEngine.updateOptions(
                        nvhEnabled = nvhEnabled,
                        armLaunch = armLaunch
                    )
                    call.respondText(json.encodeToString(snap), ContentType.Application.Json)
                }

                post("/api/telemetry/reset-peaks") {
                    if (!ensureAuthorized(call)) return@post
                    val snap = telemetryEngine.resetPeaks()
                    call.respondText(json.encodeToString(snap), ContentType.Application.Json)
                }

                get("/api/config") {
                    if (!ensureAuthorized(call)) return@get
                    call.respondText(json.encodeToString(configStore.load().portalConfig), ContentType.Application.Json)
                }

                put("/api/config") {
                    if (!ensureAuthorized(call)) return@put
                    val body = call.receiveText()
                    val updated = runCatching { json.decodeFromString<PortalConfig>(body) }.getOrNull()
                    if (updated == null) {
                        call.respondText("""{"error":"invalid config"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                    } else {
                        configStore.updatePortalConfig(updated)
                        broadcastConfig()
                        call.respondText(json.encodeToString(updated), ContentType.Application.Json)
                    }
                }

                get("/api/wallpapers") {
                    if (!ensureAuthorized(call)) return@get
                    val album = configStore.existingWallpaperAlbum()
                    call.respondText(json.encodeToString(album), ContentType.Application.Json)
                }

                get("/api/wallpaper") {
                    if (!ensureAuthorized(call)) return@get
                    val reqId = call.request.queryParameters["id"]?.trim().orEmpty()
                    val wantThumb = call.request.queryParameters["thumb"] == "1"
                    val wpFile = when {
                        wantThumb && reqId.isNotEmpty() -> configStore.wallpaperThumbFileFor(reqId)
                        reqId.isNotEmpty() -> configStore.wallpaperFileFor(reqId)
                        else -> configStore.resolveActiveWallpaperFile()
                    }
                    if (wpFile == null || !wpFile.exists() || !wpFile.isFile) {
                        call.respondText("""{"error":"wallpaper not configured"}""", ContentType.Application.Json, HttpStatusCode.NotFound)
                        return@get
                    }
                    call.response.header(HttpHeaders.CacheControl, "public, max-age=86400")
                    val ext = wpFile.extension.lowercase()
                    when (ext) {
                        "mp4", "webm", "mov" -> {
                            // Ktor PartialContent + respondFile 原生支持 206 Byte-Range 分片流，大视频壁纸零内存占用且无缝循环
                            call.respondFile(wpFile)
                        }
                        "gif" -> call.respondBytes(wpFile.readBytes(), ContentType.Image.GIF)
                        "webp" -> call.respondBytes(wpFile.readBytes(), ContentType.parse("image/webp"))
                        else -> call.respondBytes(wpFile.readBytes(), ContentType.Image.JPEG)
                    }
                }

                // ===== 浏览器 pagehide 快速释放与老旧车机 ES5 兼容模式端点 =====
                post("/api/cast/release") {
                    if (!ensureAuthorized(call)) return@post
                    val active = activeRtcViewerId
                    if (active != null && !wsClients.containsKey(active)) {
                        rtcEngine.closeSession(active)
                        activeRtcViewerId = null
                    }
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                get("/api/compat/frame") {
                    if (!ensureAuthorized(call)) return@get
                    if (!rtcEngine.isCasting) {
                        call.respond(HttpStatusCode.NoContent)
                        return@get
                    }
                    val jpg = rtcEngine.getCompatJpegFrame()
                    if (jpg == null) {
                        call.respond(HttpStatusCode.NoContent)
                        return@get
                    }
                    call.response.header(HttpHeaders.CacheControl, "no-store")
                    call.respondBytes(jpg, ContentType.Image.JPEG)
                }

                get("/api/compat/audio") {
                    if (!ensureAuthorized(call)) return@get
                    lastCompatAudioRequestMs = System.currentTimeMillis()
                    syncAudioCaptureDemand()
                    mainHandler.removeCallbacks(compatAudioIdleRelease)
                    mainHandler.postDelayed(compatAudioIdleRelease, 4500L)
                    val pkt = synchronized(compatAudioQueue) {
                        if (compatAudioQueue.isEmpty()) null else compatAudioQueue.removeFirst()
                    }
                    if (pkt == null) {
                        call.respond(HttpStatusCode.NoContent)
                        return@get
                    }
                    call.response.header(HttpHeaders.CacheControl, "no-store")
                    call.respondBytes(pkt, ContentType.Application.OctetStream)
                }

                post("/api/compat/touch") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val payload = runCatching { json.decodeFromString<ControlPayload>(body) }.getOrNull()
                    if (payload == null) {
                        call.respondText("""{"ok":false}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    dispatchControlPayload(payload)
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                post("/api/audio/route") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val rawRoute = obj?.get("route")?.jsonPrimitive?.content
                        ?: if (obj?.get("enabled")?.jsonPrimitive?.booleanOrNull == true) "car" else "phone"
                    val nextRoute = normalizeAudioRoute(rawRoute)
                    applyAudioRoute(nextRoute, persist = true)
                    call.respondText(
                        """{"ok":true,"audioRoute":"$nextRoute","audioEnabled":${rtcEngine.activeAudioCapturing}}""",
                        ContentType.Application.Json
                    )
                }

                // ===== 原厂手车互联（CarLife 4.0 + libdatachannel 零转码 H.264 + Opus RED）=====
                post("/api/carlink/claim") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val existing = runCatching {
                        json.parseToJsonElement(body).jsonObject["token"]?.jsonPrimitive?.content
                    }.getOrNull()
                    val token = carLinkController.claimBrowserSession(existing)
                    call.respondText("""{"ok":true,"token":"$token"}""", ContentType.Application.Json)
                }

                get("/api/carlink/state") {
                    if (!ensureAuthorized(call)) return@get
                    call.respondText(json.encodeToString(carLinkController.state.value), ContentType.Application.Json)
                }

                post("/api/carlink/start") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val vw = obj?.get("viewportWidth")?.jsonPrimitive?.intOrNull ?: lastClientViewport?.first ?: 0
                    val vh = obj?.get("viewportHeight")?.jsonPrimitive?.intOrNull ?: lastClientViewport?.second ?: 0
                    if (vw > 0 && vh > 0) {
                        lastClientViewport = vw to vh
                        _detectedCarViewport.value = vw to vh
                    }
                    syncCarLinkPrefsFromStore()
                    val outcome = carLinkController.start(vw, vh, launchOemApp = true, forceRestart = false)
                    call.respondText(
                        """{"ok":${outcome.launched},"summary":${json.encodeToString(outcome.summary)},"state":${json.encodeToString(carLinkController.state.value)}}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/carlink/disconnect") {
                    if (!ensureAuthorized(call)) return@post
                    carLinkController.stop()
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                post("/api/carlink/offer") {
                    if (!ensureAuthorized(call)) return@post
                    runCatching {
                        if (!carLinkController.state.value.active) {
                            val vp = lastClientViewport
                            syncCarLinkPrefsFromStore()
                            carLinkController.start(vp?.first ?: 0, vp?.second ?: 0, launchOemApp = false)
                        }
                        val (peerId, offerSdp) = carLinkController.createBrowserOffer()
                        call.respondText(
                            """{"ok":true,"peerId":${json.encodeToString(peerId)},"sdp":${json.encodeToString(offerSdp)}}""",
                            ContentType.Application.Json
                        )
                    }.onFailure { err ->
                        LogBook.e("CARLINK-RTC", "Create offer failed: ${err.message}", err)
                        call.respondText(
                            """{"ok":false,"error":${json.encodeToString(err.message ?: "offer_failed")}}""",
                            ContentType.Application.Json,
                            HttpStatusCode.ServiceUnavailable
                        )
                    }
                }

                post("/api/carlink/answer") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val peerId = obj?.get("peerId")?.jsonPrimitive?.content.orEmpty()
                    val sdp = obj?.get("sdp")?.jsonPrimitive?.content.orEmpty()
                    if (peerId.isBlank() || sdp.isBlank()) {
                        call.respondText("""{"ok":false,"error":"invalid_answer"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val ok = runCatching { carLinkController.applyBrowserAnswer(peerId, sdp) }.getOrDefault(false)
                    call.respondText("""{"ok":$ok}""", ContentType.Application.Json)
                }

                post("/api/carlink/release") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val peerId = runCatching {
                        json.parseToJsonElement(body).jsonObject["peerId"]?.jsonPrimitive?.content
                    }.getOrNull()
                    carLinkController.releaseBrowserPeer(peerId)
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                post("/api/carlink/audio-mode") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val enabled = runCatching {
                        json.parseToJsonElement(body).jsonObject["browserAudio"]?.jsonPrimitive?.booleanOrNull
                    }.getOrNull() ?: true
                    carLinkController.setBrowserAudio(enabled)
                    call.respondText("""{"ok":true,"browserAudio":$enabled}""", ContentType.Application.Json)
                }

                post("/api/carlink/recover-video") {
                    if (!ensureAuthorized(call)) return@post
                    carLinkController.requestKeyFrame()
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                post("/api/carlink/media-status") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val audioActive = obj?.get("audioActive")?.jsonPrimitive?.booleanOrNull
                    if (audioActive != null) {
                        carLinkController.reportBrowserAudioState(audioActive)
                    }
                    LogBook.i("CARLINK-WEB", "Browser media-status: ${body.take(180)}")
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                get("/api/carlink/compat/frame") {
                    if (!ensureAuthorized(call)) return@get
                    val (seq, jpg) = carLinkController.getCompatJpeg()
                    if (jpg == null) {
                        call.respond(HttpStatusCode.NoContent)
                        return@get
                    }
                    call.response.header(HttpHeaders.CacheControl, "no-store")
                    call.response.header("X-Frame-Seq", seq.toString())
                    call.respondBytes(jpg, ContentType.Image.JPEG)
                }

                get("/api/carlink/compat/audio") {
                    if (!ensureAuthorized(call)) return@get
                    val pcm = carLinkController.drainCompatPcm()
                    if (pcm.isEmpty()) {
                        call.respond(HttpStatusCode.NoContent)
                        return@get
                    }
                    call.response.header(HttpHeaders.CacheControl, "no-store")
                    call.respondBytes(pcm, ContentType.Application.OctetStream)
                }

                post("/api/carlink/compat/touch") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val action = obj?.get("action")?.jsonPrimitive?.content ?: "move"
                    val x = obj?.get("x")?.jsonPrimitive?.content?.toFloatOrNull() ?: 0f
                    val y = obj?.get("y")?.jsonPrimitive?.content?.toFloatOrNull() ?: 0f
                    carLinkController.sendCompatTouch(action, x, y)
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                get("/api/media/roots") {
                    if (!ensureAuthorized(call)) return@get
                    val roots = configStore.load().mediaRoots.map { MediaRootDTO(it.id, it.name) }
                    call.respondText(json.encodeToString(roots), ContentType.Application.Json)
                }

                get("/api/media/list") {
                    if (!ensureAuthorized(call)) return@get
                    val rootId = call.request.queryParameters["rootId"] ?: ""
                    val relPath = call.request.queryParameters["path"] ?: ""
                    val root = configStore.load().mediaRoots.firstOrNull { it.id == rootId }
                    if (root == null) {
                        call.respondText("""{"error":"root not found"}""", ContentType.Application.Json, HttpStatusCode.NotFound)
                        return@get
                    }
                    val dir = resolveDocumentFile(Uri.parse(root.treeUri), relPath)
                    if (dir == null || !dir.isDirectory) {
                        call.respondText(json.encodeToString(MediaListDTO(rootId, relPath, emptyList())), ContentType.Application.Json)
                        return@get
                    }
                    val items = dir.listFiles().mapNotNull { doc ->
                        val name = doc.name ?: return@mapNotNull null
                        val childRel = if (relPath.isEmpty()) name else "$relPath/$name"
                        if (doc.isDirectory) {
                            MediaItemDTO(name, childRel, true, 0L, "dir", null)
                        } else {
                            val kind = NetworkUtils.mediaKind(name)
                            if (kind == "video" || kind == "audio") {
                                MediaItemDTO(name, childRel, false, doc.length(), kind, NetworkUtils.mimeType(name))
                            } else null
                        }
                    }.sortedWith(compareBy<MediaItemDTO> { !it.isDir }.thenBy { it.name.lowercase() })

                    call.respondText(json.encodeToString(MediaListDTO(rootId, relPath, items)), ContentType.Application.Json)
                }

                get("/api/media/stream") {
                    if (!ensureAuthorized(call)) return@get
                    val rootId = call.request.queryParameters["rootId"] ?: ""
                    val relPath = call.request.queryParameters["path"] ?: ""
                    val root = configStore.load().mediaRoots.firstOrNull { it.id == rootId }
                    val doc = root?.let { resolveDocumentFile(Uri.parse(it.treeUri), relPath) }
                    if (doc == null || !doc.isFile) {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                        return@get
                    }
                    streamDocumentWithRange(doc, call.request.headers[HttpHeaders.Range], call)
                }

                // ===== 标准原生车机/HD 应用拉起、导航与媒体控制（无需 Shizuku！高级模式自动升级虚拟副屏） =====
                get("/api/apps") {
                    if (!ensureAuthorized(call)) return@get
                    val includeAll = call.request.queryParameters["includeAll"] == "1"
                    val apps = queryLaunchableApps(carAndHdOnly = !includeAll)
                    call.respondText(json.encodeToString(apps), ContentType.Application.Json)
                }

                get("/api/apps/icon") {
                    if (!ensureAuthorized(call)) return@get
                    val pkg = call.request.queryParameters["pkg"]?.trim().orEmpty()
                    if (!Regex("^[A-Za-z0-9._]+$").matches(pkg)) {
                        call.respondText("Bad Request", status = HttpStatusCode.BadRequest)
                        return@get
                    }
                    val iconBytes = loadAppIconWebp(pkg)
                    if (iconBytes == null) {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                        return@get
                    }
                    call.response.header(HttpHeaders.CacheControl, "public, max-age=86400")
                    call.respondBytes(iconBytes, ContentType.parse("image/webp"))
                }

                post("/api/apps/launch") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val pkg = obj?.get("packageName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val act = obj?.get("activityName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val mode = obj?.get("mode")?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "fullscreen" }
                    if (pkg.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"missing packageName"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val prefs = configStore.load()
                    val shizukuActive = ShizukuManager.isReady()
                    if (shizukuActive) {
                        val (displayId, autoStarted) = ensureVirtualDisplayReady()
                        if (displayId > 0) {
                            if (autoStarted) delay(280)
                            val winMode = if (mode == "freeform") 5 else 1
                            val ok = ShizukuManager.launchAppWithMode(pkg, act, displayId, winMode)
                            if (ok) {
                                virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
                                virtualLeftPkg = pkg
                                virtualRightPkg = ""
                                applyPerAppDpiIfSaved(pkg, displayId)
                                broadcastStatus()
                            }
                            val err = if (ok) "" else ShizukuManager.getLastBridgeError().replace("\"", "'").replace("\n", " ")
                            call.respondText(
                                """{"ok":$ok,"mode":"virtual","displayId":$displayId,"casting":true,"needMirrorStart":false,"error":"$err"}""",
                                ContentType.Application.Json
                            )
                            return@post
                        }
                    }

                    // 标准模式（免 Shizuku）：直接在手机主屏拉起车机版/HD 版应用
                    val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
                        ?: if (act.isNotEmpty()) {
                            Intent(Intent.ACTION_MAIN).apply {
                                addCategory(Intent.CATEGORY_LAUNCHER)
                                component = ComponentName(pkg, act)
                            }
                        } else null
                    if (launchIntent == null) {
                        call.respondText("""{"ok":false,"error":"未找到该应用的可启动入口"}""", ContentType.Application.Json, HttpStatusCode.NotFound)
                        return@post
                    }
                    val (ok, errMsg) = launchIntentStandard(launchIntent)
                    val safeErr = errMsg.replace("\"", "'").replace("\n", " ")
                    val canBal = Settings.canDrawOverlays(applicationContext) || CarCastAccessibilityService.isEnabled()
                    call.respondText(
                        """{"ok":$ok,"mode":"main_screen","casting":${rtcEngine.isCasting},"needMirrorStart":${!rtcEngine.isCasting},"balReady":$canBal,"error":"$safeErr"}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/apps/navigate") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val dest = obj?.get("destination")?.jsonPrimitive?.content?.trim().orEmpty()
                    val providerPref = obj?.get("provider")?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "auto" }
                    if (dest.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"请输入目的地"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val resolved = resolveNavigationTarget(dest, providerPref)
                    if (resolved == null) {
                        call.respondText("""{"ok":false,"error":"未检测到高德地图或百度地图，请先在手机安装"}""", ContentType.Application.Json, HttpStatusCode.NotFound)
                        return@post
                    }
                    val prefs = configStore.load()
                    val shizukuActive = ShizukuManager.isReady()
                    if (shizukuActive) {
                        val (displayId, autoStarted) = ensureVirtualDisplayReady()
                        if (displayId > 0) {
                            if (autoStarted) delay(280)
                            val ok = launchNavigationTargetOnDisplay(resolved, displayId)
                            val err = if (ok) "" else ShizukuManager.getLastBridgeError().replace("\"", "'").replace("\n", " ")
                            call.respondText(
                                """{"ok":$ok,"mode":"virtual","displayId":$displayId,"provider":"${resolved.providerLabel}","casting":$ok,"needMirrorStart":false,"error":"$err"}""",
                                ContentType.Application.Json
                            )
                            return@post
                        }
                    }

                    // 标准模式（免 Shizuku）：依次尝试深链 URI 与通用 geo 协议拉起高德/百度原生导航
                    val (ok, errMsg) = launchNavigationTargetStandard(resolved)
                    val safeErr = errMsg.replace("\"", "'").replace("\n", " ")
                    val canBal = Settings.canDrawOverlays(applicationContext) || CarCastAccessibilityService.isEnabled()
                    call.respondText(
                        """{"ok":$ok,"mode":"main_screen","provider":"${resolved.providerLabel}","casting":${rtcEngine.isCasting},"needMirrorStart":${!rtcEngine.isCasting},"balReady":$canBal,"error":"$safeErr"}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/media-control") {
                    if (!ensureAuthorized(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val code = obj?.get("code")?.jsonPrimitive?.content?.trim().orEmpty()
                    val ok = handleStandardMediaKey(code)
                    call.respondText("""{"ok":$ok}""", ContentType.Application.Json)
                }

                get("/api/now-playing") {
                    if (!ensureAuthorized(call)) return@get
                    val prefs = configStore.load()
                    val shizukuActive = ShizukuManager.isReady()
                    val dto = if (shizukuActive) {
                        parseNowPlayingRaw(ShizukuManager.getNowPlayingSummary())
                    } else {
                        val am = getSystemService(Context.AUDIO_SERVICE) as? AudioManager
                        val isPlaying = runCatching { am?.isMusicActive == true }.getOrDefault(false)
                        if (isPlaying) {
                            NowPlayingDTO(
                                active = true,
                                playing = true,
                                title = "手机音乐播放中",
                                artist = "蓝牙 / 局域网音频播放中"
                            )
                        } else {
                            NowPlayingDTO(active = false, playing = false)
                        }
                    }
                    call.respondText(json.encodeToString(dto), ContentType.Application.Json)
                }

                // ===== 高级实验模式（Shizuku 增强）专属端点 =====
                get("/api/shizuku/apps") {
                    if (!ensureAuthorized(call)) return@get
                    if (!ensureShizukuAdvanced(call)) return@get
                    val includeAll = call.request.queryParameters["includeAll"] == "1"
                    val apps = queryLaunchableApps(carAndHdOnly = !includeAll)
                    call.respondText(json.encodeToString(apps), ContentType.Application.Json)
                }

                get("/api/shizuku/icon") {
                    if (!ensureAuthorized(call)) return@get
                    if (!ensureShizukuAdvanced(call)) return@get
                    val pkg = call.request.queryParameters["pkg"]?.trim().orEmpty()
                    if (!Regex("^[A-Za-z0-9._]+$").matches(pkg)) {
                        call.respondText("Bad Request", status = HttpStatusCode.BadRequest)
                        return@get
                    }
                    val iconBytes = loadAppIconWebp(pkg)
                    if (iconBytes == null) {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                        return@get
                    }
                    call.response.header(HttpHeaders.CacheControl, "public, max-age=86400")
                    call.respondBytes(iconBytes, ContentType.parse("image/webp"))
                }

                post("/api/shizuku/launch") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val pkg = obj?.get("packageName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val act = obj?.get("activityName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val mode = obj?.get("mode")?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "auto" }
                    val portraitLocked = obj?.get("portraitLocked")?.jsonPrimitive?.booleanOrNull ?: false
                    if (pkg.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"missing packageName"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val targetDisplay = if (rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0) rtcEngine.activeDisplayId else 0
                    val windowingMode = when {
                        targetDisplay <= 0 -> 0
                        mode == "freeform" -> 5
                        else -> 1
                    }
                    val ok = ShizukuManager.launchAppWithMode(pkg, act, targetDisplay, windowingMode)
                    val err = if (ok) "" else ShizukuManager.getLastBridgeError().replace("\"", "'").replace("\n", " ")
                    call.respondText("""{"ok":$ok,"displayId":$targetDisplay,"windowingMode":$windowingMode,"error":"$err"}""", ContentType.Application.Json)
                }

                post("/api/shizuku/quick-launch") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val pkg = obj?.get("packageName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val act = obj?.get("activityName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val mode = obj?.get("mode")?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "fullscreen" }
                    if (pkg.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"missing packageName"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val (displayId, autoStarted) = ensureVirtualDisplayReady()
                    if (displayId <= 0) {
                        call.respondText("""{"ok":false,"error":"启动虚拟副屏失败，请先在手机端激活内置无线调试引擎"}""", ContentType.Application.Json, HttpStatusCode.InternalServerError)
                        return@post
                    }
                    if (autoStarted) delay(280)
                    val windowingMode = if (mode == "freeform") 5 else 1
                    val ok = ShizukuManager.launchAppWithMode(pkg, act, displayId, windowingMode)
                    val err = if (ok) "" else ShizukuManager.getLastBridgeError().replace("\"", "'").replace("\n", " ")
                    call.respondText(
                        """{"ok":$ok,"displayId":$displayId,"windowingMode":$windowingMode,"autoStartedCast":$autoStarted,"error":"$err"}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/shizuku/navigate") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val dest = obj?.get("destination")?.jsonPrimitive?.content?.trim().orEmpty()
                    val providerPref = obj?.get("provider")?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "auto" }
                    if (dest.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"请输入目的地"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val resolved = resolveNavigationTarget(dest, providerPref)
                    if (resolved == null) {
                        call.respondText("""{"ok":false,"error":"未检测到高德地图或百度地图，请先在手机安装"}""", ContentType.Application.Json, HttpStatusCode.NotFound)
                        return@post
                    }
                    val (displayId, autoStarted) = ensureVirtualDisplayReady()
                    if (displayId <= 0) {
                        call.respondText("""{"ok":false,"error":"启动虚拟副屏失败，请先在手机端激活内置无线调试引擎"}""", ContentType.Application.Json, HttpStatusCode.InternalServerError)
                        return@post
                    }
                    if (autoStarted) delay(280)
                    val ok = launchNavigationTargetOnDisplay(resolved, displayId)
                    val err = if (ok) "" else ShizukuManager.getLastBridgeError().replace("\"", "'").replace("\n", " ")
                    call.respondText(
                        """{"ok":$ok,"displayId":$displayId,"provider":"${resolved.providerLabel}","autoStartedCast":$autoStarted,"error":"$err"}""",
                        ContentType.Application.Json
                    )
                }

                get("/api/shizuku/now-playing") {
                    if (!ensureAuthorized(call)) return@get
                    if (!ensureShizukuAdvanced(call)) return@get
                    val dto = parseNowPlayingRaw(ShizukuManager.getNowPlayingSummary())
                    call.respondText(json.encodeToString(dto), ContentType.Application.Json)
                }

                post("/api/shizuku/start-virtual") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val (displayId, autoStarted) = ensureVirtualDisplayReady()
                    if (displayId >= 0) {
                        updateNotification()
                        broadcastStatus()
                        JyCastTileService.requestRefresh(applicationContext)
                    }
                    call.respondText(
                        """{"ok":${displayId >= 0},"displayId":$displayId,"autoStarted":$autoStarted}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/shizuku/stop-virtual") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    if (rtcEngine.isCasting && rtcEngine.isVirtualMode) {
                        stopCastingInternal()
                        updateNotification()
                        broadcastStatus()
                    }
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                post("/api/shizuku/screen") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val on = obj?.get("on")?.jsonPrimitive?.booleanOrNull ?: true
                    val (ok, mode) = setSmartScreenOff(off = !on)
                    broadcastStatus()
                    call.respondText(
                        """{"ok":$ok,"screenOff":${mode != "off"},"screenOffMode":"$mode"}""",
                        ContentType.Application.Json
                    )
                }

                // ===== 独立副屏 Pro：双窗分屏、无损任务流转、应用专属 DPI =====
                get("/api/virtual/state") {
                    if (!ensureAuthorized(call)) return@get
                    if (!ensureShizukuAdvanced(call)) return@get
                    val dto = buildVirtualDesktopState()
                    call.respondText(json.encodeToString(dto), ContentType.Application.Json)
                }

                post("/api/virtual/split") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val leftPkg = obj?.get("leftPkg")?.jsonPrimitive?.content?.trim().orEmpty()
                    val rightPkg = obj?.get("rightPkg")?.jsonPrimitive?.content?.trim().orEmpty()
                    val ratio = VirtualDesktopLayout.normalizeRatio(obj?.get("ratio")?.jsonPrimitive?.content)
                    if (leftPkg.isEmpty() || rightPkg.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"请选择左右两个应用"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val (displayId, autoStarted) = ensureVirtualDisplayReady()
                    if (displayId <= 0) {
                        call.respondText("""{"ok":false,"error":"启动独立副屏失败"}""", ContentType.Application.Json, HttpStatusCode.InternalServerError)
                        return@post
                    }
                    if (autoStarted) delay(280)
                    val w = rtcEngine.currentWidth.coerceAtLeast(1280)
                    val h = rtcEngine.currentHeight.coerceAtLeast(640)
                    val split = VirtualDesktopLayout.computeSplitBounds(w, h, ratio)
                    val okLeft = ShizukuManager.launchAppWithBounds(
                        leftPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.left
                    )
                    delay(120)
                    val okRight = ShizukuManager.launchAppWithBounds(
                        rightPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.right
                    )
                    if (okLeft || okRight) {
                        virtualLayoutRatio = ratio
                        virtualLeftPkg = leftPkg
                        virtualRightPkg = rightPkg
                        broadcastStatus()
                    }
                    call.respondText(
                        """{"ok":${okLeft && okRight},"layout":"$virtualLayoutRatio","leftPkg":"$virtualLeftPkg","rightPkg":"$virtualRightPkg"}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/virtual/layout") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val act = obj?.get("action")?.jsonPrimitive?.content?.trim().orEmpty()
                    val displayId = if (rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0) rtcEngine.activeDisplayId else -1
                    if (displayId <= 0) {
                        call.respondText("""{"ok":false,"error":"独立副屏未启动"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val tasks = ShizukuManager.listRunningTasks().filter { it.displayId == displayId }
                    val w = rtcEngine.currentWidth.coerceAtLeast(1280)
                    val h = rtcEngine.currentHeight.coerceAtLeast(640)
                    var ok = false
                    when (act) {
                        "ratio" -> {
                            val nextRatio = VirtualDesktopLayout.normalizeRatio(obj?.get("ratio")?.jsonPrimitive?.content)
                            if (virtualLeftPkg.isNotEmpty() && virtualRightPkg.isNotEmpty()) {
                                val split = VirtualDesktopLayout.computeSplitBounds(w, h, nextRatio)
                                val lTask = tasks.firstOrNull { it.packageName == virtualLeftPkg }
                                val rTask = tasks.firstOrNull { it.packageName == virtualRightPkg }
                                val lOk = if (lTask != null) ShizukuManager.resizeTaskBounds(lTask.taskId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.left)
                                else ShizukuManager.launchAppWithBounds(virtualLeftPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.left)
                                val rOk = if (rTask != null) ShizukuManager.resizeTaskBounds(rTask.taskId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.right)
                                else ShizukuManager.launchAppWithBounds(virtualRightPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.right)
                                ok = lOk || rOk
                                if (ok) virtualLayoutRatio = nextRatio
                            }
                        }
                        "swap" -> {
                            if (virtualLeftPkg.isNotEmpty() && virtualRightPkg.isNotEmpty()) {
                                val oldLeft = virtualLeftPkg
                                virtualLeftPkg = virtualRightPkg
                                virtualRightPkg = oldLeft
                                val split = VirtualDesktopLayout.computeSplitBounds(w, h, virtualLayoutRatio)
                                val lTask = tasks.firstOrNull { it.packageName == virtualLeftPkg }
                                val rTask = tasks.firstOrNull { it.packageName == virtualRightPkg }
                                val lOk = if (lTask != null) ShizukuManager.resizeTaskBounds(lTask.taskId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.left)
                                else ShizukuManager.launchAppWithBounds(virtualLeftPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.left)
                                val rOk = if (rTask != null) ShizukuManager.resizeTaskBounds(rTask.taskId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.right)
                                else ShizukuManager.launchAppWithBounds(virtualRightPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, split.right)
                                ok = lOk || rOk
                            }
                        }
                        "fullscreen_left", "fullscreen_right", "exit_split" -> {
                            val targetPkg = when (act) {
                                "fullscreen_right" -> virtualRightPkg.ifEmpty { virtualLeftPkg }
                                else -> virtualLeftPkg.ifEmpty { tasks.firstOrNull()?.packageName.orEmpty() }
                            }
                            if (targetPkg.isNotEmpty()) {
                                val t = tasks.firstOrNull { it.packageName == targetPkg }
                                ok = if (t != null) {
                                    ShizukuManager.resizeTaskBounds(t.taskId, VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN, null)
                                    ShizukuManager.launchAppWithMode(targetPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN)
                                } else {
                                    ShizukuManager.launchAppWithMode(targetPkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN)
                                }
                                virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
                                virtualLeftPkg = targetPkg
                                virtualRightPkg = ""
                                applyPerAppDpiIfSaved(targetPkg, displayId)
                            }
                        }
                    }
                    broadcastStatus()
                    call.respondText(
                        """{"ok":$ok,"layout":"$virtualLayoutRatio","leftPkg":"$virtualLeftPkg","rightPkg":"$virtualRightPkg"}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/virtual/handoff") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val direction = obj?.get("direction")?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "to_car" }
                    val slot = obj?.get("slot")?.jsonPrimitive?.content?.trim().orEmpty().ifEmpty { "full" }
                    val reqTaskId = obj?.get("taskId")?.jsonPrimitive?.intOrNull ?: -1
                    val reqPkg = obj?.get("packageName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val ratio = VirtualDesktopLayout.normalizeRatio(obj?.get("ratio")?.jsonPrimitive?.content ?: virtualLayoutRatio)

                    var ok = false
                    if (direction == "to_phone") {
                        val targetTaskId = if (reqTaskId > 0) reqTaskId else {
                            ShizukuManager.listRunningTasks()
                                .firstOrNull { it.displayId > 0 && (reqPkg.isEmpty() || it.packageName == reqPkg) }
                                ?.taskId ?: -1
                        }
                        if (targetTaskId > 0) {
                            ok = ShizukuManager.moveTaskToDisplay(
                                targetTaskId,
                                Display.DEFAULT_DISPLAY,
                                VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN,
                                null
                            )
                            if (ok) {
                                if (reqPkg == virtualLeftPkg) virtualLeftPkg = ""
                                if (reqPkg == virtualRightPkg) virtualRightPkg = ""
                                if (virtualLeftPkg.isEmpty() || virtualRightPkg.isEmpty()) {
                                    virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
                                }
                                broadcastStatus()
                            }
                        }
                    } else {
                        val (displayId, autoStarted) = ensureVirtualDisplayReady()
                        if (displayId > 0) {
                            if (autoStarted) delay(280)
                            val allTasks = ShizukuManager.listRunningTasks()
                            val chosenTask = allTasks.firstOrNull { reqTaskId > 0 && it.taskId == reqTaskId }
                                ?: allTasks.firstOrNull { reqPkg.isNotEmpty() && it.packageName == reqPkg }
                                ?: allTasks.firstOrNull { it.displayId == Display.DEFAULT_DISPLAY }
                            val pkg = reqPkg.ifEmpty { chosenTask?.packageName.orEmpty() }
                            if (pkg.isNotEmpty()) {
                                val w = rtcEngine.currentWidth.coerceAtLeast(1280)
                                val h = rtcEngine.currentHeight.coerceAtLeast(640)
                                if (slot == "left" || slot == "right") {
                                    val effRatio = if (ratio == VirtualDesktopLayout.RATIO_SINGLE) VirtualDesktopLayout.RATIO_60_40 else ratio
                                    val split = VirtualDesktopLayout.computeSplitBounds(w, h, effRatio)
                                    val targetRect = if (slot == "left") split.left else split.right
                                    val otherRect = if (slot == "left") split.right else split.left
                                    // 若对侧已有在副屏运行的应用，一并排版成双窗，保证不互相遮挡
                                    val currentOtherPkg = if (slot == "left") {
                                        virtualRightPkg.ifEmpty { allTasks.firstOrNull { it.displayId == displayId && it.packageName != pkg }?.packageName.orEmpty() }
                                    } else {
                                        virtualLeftPkg.ifEmpty { allTasks.firstOrNull { it.displayId == displayId && it.packageName != pkg }?.packageName.orEmpty() }
                                    }
                                    if (currentOtherPkg.isNotEmpty() && currentOtherPkg != pkg) {
                                        val otherTask = allTasks.firstOrNull { it.displayId == displayId && it.packageName == currentOtherPkg }
                                        if (otherTask != null) {
                                            ShizukuManager.resizeTaskBounds(otherTask.taskId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, otherRect)
                                        }
                                    }
                                    ok = ShizukuManager.launchAppWithBounds(
                                        pkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, targetRect
                                    )
                                    if (ok) {
                                        if (slot == "left") {
                                            virtualLeftPkg = pkg
                                            if (currentOtherPkg != pkg) virtualRightPkg = currentOtherPkg
                                        } else {
                                            virtualRightPkg = pkg
                                            if (currentOtherPkg != pkg) virtualLeftPkg = currentOtherPkg
                                        }
                                        virtualLayoutRatio = if (virtualLeftPkg.isNotEmpty() && virtualRightPkg.isNotEmpty()) effRatio else VirtualDesktopLayout.RATIO_SINGLE
                                    }
                                } else {
                                    ok = if (chosenTask != null && chosenTask.displayId != displayId) {
                                        ShizukuManager.moveTaskToDisplay(chosenTask.taskId, displayId, VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN, null)
                                            || ShizukuManager.launchAppWithMode(pkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN)
                                    } else {
                                        ShizukuManager.launchAppWithMode(pkg, "", displayId, VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN)
                                    }
                                    if (ok) {
                                        virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
                                        virtualLeftPkg = pkg
                                        virtualRightPkg = ""
                                        applyPerAppDpiIfSaved(pkg, displayId)
                                    }
                                }
                                broadcastStatus()
                            }
                        }
                    }
                    call.respondText(
                        """{"ok":$ok,"layout":"$virtualLayoutRatio","leftPkg":"$virtualLeftPkg","rightPkg":"$virtualRightPkg"}""",
                        ContentType.Application.Json
                    )
                }

                post("/api/virtual/task-close") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val taskId = obj?.get("taskId")?.jsonPrimitive?.intOrNull ?: -1
                    val pkg = obj?.get("packageName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val ok = if (taskId > 0) ShizukuManager.removeTask(taskId) else false
                    if (ok) {
                        if (pkg.isNotEmpty() && pkg == virtualLeftPkg) virtualLeftPkg = ""
                        if (pkg.isNotEmpty() && pkg == virtualRightPkg) virtualRightPkg = ""
                        if (virtualLeftPkg.isEmpty() || virtualRightPkg.isEmpty()) {
                            virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
                        }
                        broadcastStatus()
                    }
                    call.respondText("""{"ok":$ok}""", ContentType.Application.Json)
                }

                post("/api/virtual/app-dpi") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val pkg = obj?.get("packageName")?.jsonPrimitive?.content?.trim().orEmpty()
                    val dpi = obj?.get("dpi")?.jsonPrimitive?.intOrNull ?: 0
                    if (pkg.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"missing packageName"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    val cur = configStore.load()
                    val nextMap = cur.perAppVirtualDpi.toMutableMap()
                    if (dpi in 140..420) {
                        nextMap[pkg] = dpi
                    } else {
                        nextMap.remove(pkg)
                    }
                    configStore.save(cur.copy(perAppVirtualDpi = nextMap))
                    if (dpi in 140..420 && rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0) {
                        lastVirtualDpi = dpi
                        ShizukuManager.setVirtualDisplayDensity(rtcEngine.activeDisplayId, dpi)
                        rtcEngine.updateOrientation(rtcEngine.currentWidth, rtcEngine.currentHeight, lastFps, dpi)
                        broadcastStatus()
                    }
                    call.respondText("""{"ok":true,"dpi":$dpi}""", ContentType.Application.Json)
                }

                post("/api/shizuku/display") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val targetDisplay = if (rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0) rtcEngine.activeDisplayId else -1
                    var ok = true
                    obj?.get("dpi")?.jsonPrimitive?.intOrNull?.let { dpi ->
                        val safeDpi = dpi.coerceIn(140, 420)
                        lastVirtualDpi = safeDpi
                        if (targetDisplay > 0) {
                            ok = ShizukuManager.setVirtualDisplayDensity(targetDisplay, safeDpi) && ok
                            rtcEngine.updateOrientation(rtcEngine.currentWidth, rtcEngine.currentHeight, lastFps, safeDpi)
                        }
                    }
                    obj?.get("forceLandscape")?.jsonPrimitive?.booleanOrNull?.let { fl ->
                        forceLandscapeEnabled = fl
                        if (targetDisplay > 0) {
                            ok = ShizukuManager.prepareLandscapeVirtualDisplay(targetDisplay, fl) && ok
                        }
                    }
                    broadcastStatus()
                    call.respondText("""{"ok":$ok,"dpi":$lastVirtualDpi,"forceLandscape":$forceLandscapeEnabled}""", ContentType.Application.Json)
                }

                post("/api/shizuku/text") {
                    if (!ensureAuthorized(call)) return@post
                    if (!ensureShizukuAdvanced(call)) return@post
                    val body = runCatching { call.receiveText() }.getOrDefault("")
                    val obj = runCatching { json.parseToJsonElement(body).jsonObject }.getOrNull()
                    val text = obj?.get("text")?.jsonPrimitive?.content.orEmpty()
                    val paste = obj?.get("paste")?.jsonPrimitive?.booleanOrNull ?: true
                    if (text.isEmpty()) {
                        call.respondText("""{"ok":false,"error":"empty text"}""", ContentType.Application.Json, HttpStatusCode.BadRequest)
                        return@post
                    }
                    mainHandler.post {
                        runCatching {
                            val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(ClipData.newPlainText("JYCast", text))
                        }
                    }
                    if (paste) {
                        delay(80)
                        val targetDisplay = if (rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0) rtcEngine.activeDisplayId else 0
                        ShizukuManager.injectKey(targetDisplay, 279) // KEYCODE_PASTE（完美支持中文/Emoji）
                    }
                    call.respondText("""{"ok":true}""", ContentType.Application.Json)
                }

                webSocket("/ws") {
                    val origin = call.request.headers[HttpHeaders.Origin]
                    val host = call.request.headers[HttpHeaders.Host]
                    if (!SecurityGuard.isOriginAllowed(origin, host)) {
                        close(CloseReason(CloseReason.Codes.VIOLATED_POLICY, "origin_rejected"))
                        return@webSocket
                    }
                    val prefs = configStore.load()
                    if (prefs.pinEnabled && !SecurityGuard.constantTimeEquals(extractPin(call).orEmpty(), prefs.accessPin)) {
                        close(CloseReason(CloseReason.Codes.VIOLATED_POLICY, "pin_required"))
                        return@webSocket
                    }

                    val clientId = UUID.randomUUID().toString()
                    val serverIp = extractIpv4(host?.substringBefore(':'))
                    val remoteIp = extractIpv4(call.request.local.remoteHost)
                    wsClients[clientId] = WsPeer(
                        session = this,
                        wantAudio = (preferredAudioRoute == "car"),
                        serverIp = serverIp,
                        remoteIp = remoteIp
                    )
                    _clientCount.value = wsClients.size
                    syncAudioCaptureDemand()
                    send(Frame.Text("""{"type":"status","info":${json.encodeToString(buildHostInfo())}}"""))

                    try {
                        for (frame in incoming) {
                            if (frame is Frame.Text) {
                                handleWsMessage(clientId, frame.readText())
                            }
                        }
                    } finally {
                        wsClients.remove(clientId)
                        lastRtcJoinAtMs.remove(clientId)
                        if (activeRtcViewerId == clientId) activeRtcViewerId = null
                        rtcEngine.closeSession(clientId)
                        _clientCount.value = wsClients.size
                        syncAudioCaptureDemand()
                    }
                }

                get("/") {
                    val prefs = configStore.load()
                    if (prefs.portalConfig.portalMode == "custom_site" && prefs.customSiteConfigured) {
                        val entry = NetworkUtils.resolveSafeFile(configStore.customSiteDir, prefs.portalConfig.customSiteEntry)
                        if (entry != null && entry.isFile) {
                            call.respondFile(entry)
                            return@get
                        }
                    }
                    serveAssetFile("car-web/index.html", call)
                }

                get("/portal") { serveAssetFile("car-web/index.html", call) }
                get("/cast") { serveAssetFile("car-web/index.html", call) }
                get("/carlink") { serveAssetFile("car-web/index.html", call) }
                get("/media") { serveAssetFile("car-web/index.html", call) }
                get("/compat") { serveAssetFile("car-web/compat.html", call) }

                get("/custom/{path...}") {
                    if (!ensureAuthorized(call)) return@get
                    val rel = call.parameters.getAll("path")?.joinToString("/") ?: ""
                    val effective = rel.ifEmpty { configStore.load().portalConfig.customSiteEntry }
                    val target = NetworkUtils.resolveSafeFile(configStore.customSiteDir, effective)
                    if (target != null && target.isFile) {
                        call.respondFile(target)
                    } else {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                    }
                }

                get("/plugins/{id}/{path...}") {
                    if (!ensureAuthorized(call)) return@get
                    val pluginId = call.parameters["id"].orEmpty()
                    val dir = configStore.pluginStore.pluginDir(pluginId)
                    if (dir == null || !dir.isDirectory) {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                        return@get
                    }
                    val rel = call.parameters.getAll("path")?.joinToString("/") ?: ""
                    val effective = rel.ifEmpty { "index.html" }
                    val target = NetworkUtils.resolveSafeFile(dir, effective)
                    if (target != null && target.isFile) {
                        call.respondFile(target)
                    } else {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                    }
                }

                delete("/api/plugins/{id}") {
                    if (!ensureAuthorized(call)) return@delete
                    val pluginId = call.parameters["id"].orEmpty()
                    val removed = configStore.pluginStore.uninstallPlugin(pluginId)
                    val cur = configStore.load()
                    val nextWidgets = cur.portalConfig.widgets.filterNot { it.pluginId == pluginId || it.id == pluginId }
                    if (nextWidgets.size != cur.portalConfig.widgets.size) {
                        configStore.save(cur.copy(portalConfig = cur.portalConfig.copy(widgets = nextWidgets)))
                        broadcastConfig()
                    }
                    call.respondText("""{"ok":true,"removed":$removed}""", ContentType.Application.Json)
                }

                get("/wp-html/{path...}") {
                    if (!ensureAuthorized(call)) return@get
                    val rel = call.parameters.getAll("path")?.joinToString("/") ?: ""
                    val effective = rel.ifEmpty { "index.html" }
                    val target = NetworkUtils.resolveSafeFile(configStore.interactiveWallpaperDir, effective)
                    if (target != null && target.isFile) {
                        call.respondFile(target)
                    } else {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                    }
                }

                get("/api/car-model.glb") {
                    if (!ensureAuthorized(call)) return@get
                    val glb = configStore.customCarModelFile
                    if (glb.exists() && glb.isFile) {
                        call.response.header(HttpHeaders.CacheControl, "public, max-age=86400")
                        call.respondBytes(glb.readBytes(), ContentType.parse("model/gltf-binary"))
                    } else {
                        call.respondText("Not Found", status = HttpStatusCode.NotFound)
                    }
                }

                get("/{path...}") {
                    val rel = call.parameters.getAll("path")?.joinToString("/") ?: "index.html"
                    serveAssetFile("car-web/$rel", call)
                }
            }
        }.start(wait = false)

        _running.value = true
        _localIps.value = NetworkUtils.localIPv4Addresses()
        mdnsResponder.start(port)
        keepAliveManager.acquireLocks()
        keepAliveManager.maybeApplyUid2000BackgroundWhitelist(scope)
        updateNotification()
    }

    private suspend fun serveAssetFile(assetPath: String, call: io.ktor.server.application.ApplicationCall) {
        val bytes = runCatching { assets.open(assetPath).use { it.readBytes() } }.getOrNull()
        if (bytes == null) {
            call.respondText("Not Found", status = HttpStatusCode.NotFound)
            return
        }
        val contentType = ContentType.parse(NetworkUtils.mimeType(assetPath))
        call.respondBytes(bytes, contentType)
    }

    private suspend fun streamDocumentWithRange(
        doc: DocumentFile,
        rangeHeader: String?,
        call: io.ktor.server.application.ApplicationCall
    ) {
        val totalSize = doc.length()
        val mime = NetworkUtils.mimeType(doc.name ?: "video.mp4")
        val ct = ContentType.parse(mime)

        var start = 0L
        var end = (totalSize - 1).coerceAtLeast(0L)
        var partial = false

        if (rangeHeader != null && rangeHeader.startsWith("bytes=") && totalSize > 0) {
            val spec = rangeHeader.removePrefix("bytes=").substringBefore(",").trim()
            val parts = spec.split("-", limit = 2)
            if (parts.size == 2) {
                val s = parts[0].toLongOrNull()
                val e = parts[1].toLongOrNull()
                if (s != null && s in 0 until totalSize) {
                    start = s
                    end = (e ?: (totalSize - 1)).coerceIn(start, totalSize - 1)
                    partial = true
                }
            }
        }

        val length = (end - start + 1).coerceAtLeast(0L)
        val respStatus = if (partial) HttpStatusCode.PartialContent else HttpStatusCode.OK
        val respHeaders = Headers.build {
            append(HttpHeaders.AcceptRanges, "bytes")
            if (partial) {
                append(HttpHeaders.ContentRange, "bytes $start-$end/$totalSize")
            }
        }

        call.respond(object : OutgoingContent.WriteChannelContent() {
            override val contentType: ContentType = ct
            override val status: HttpStatusCode = respStatus
            override val contentLength: Long = length
            override val headers: Headers = respHeaders

            override suspend fun writeTo(channel: ByteWriteChannel) {
                contentResolver.openInputStream(doc.uri)?.use { input ->
                    if (start > 0) {
                        var skipped = 0L
                        while (skipped < start) {
                            val n = input.skip(start - skipped)
                            if (n <= 0) break
                            skipped += n
                        }
                    }
                    val buf = ByteArray(65536)
                    var remaining = length
                    while (remaining > 0) {
                        val read = input.read(buf, 0, minOf(buf.size.toLong(), remaining).toInt())
                        if (read <= 0) break
                        channel.writeFully(buf, 0, read)
                        remaining -= read
                    }
                }
            }
        })
    }

    private fun resolveDocumentFile(treeUri: Uri, relativePath: String): DocumentFile? {
        var cursor = DocumentFile.fromTreeUri(applicationContext, treeUri) ?: return null
        val segments = relativePath.split("/").filter { it.isNotBlank() && it != "." }
        for (seg in segments) {
            if (seg == "..") return null
            cursor = cursor.findFile(seg) ?: return null
        }
        return cursor
    }

    private fun handleWsMessage(clientId: String, text: String) {
        val obj = runCatching { json.parseToJsonElement(text).jsonObject }.getOrNull() ?: return
        when (obj["type"]?.jsonPrimitive?.content) {
            "ping" -> {
                scope.launch {
                    wsClients[clientId]?.session?.let {
                        runCatching {
                            withTimeoutOrNull(1000L) { it.send(Frame.Text("""{"type":"pong"}""")) }
                        }
                    }
                }
            }
            "rtc_join" -> {
                val forceTakeover = obj["forceTakeover"]?.jsonPrimitive?.booleanOrNull == true
                val now = System.currentTimeMillis()
                val prevJoin = lastRtcJoinAtMs[clientId] ?: 0L
                if (!forceTakeover && activeRtcViewerId == clientId && now - prevJoin < 400L) {
                    return
                }
                lastRtcJoinAtMs[clientId] = now
                wsClients[clientId]?.wantAudio = (preferredAudioRoute == "car")
                syncAudioCaptureDemand()
                val prev = activeRtcViewerId
                if (prev != null && prev != clientId && wsClients.containsKey(prev)) {
                    // 独占会话保护：新标签页接入时优雅通知旧标签页暂停，避免双路推流争抢带宽
                    rtcEngine.closeSession(prev)
                    scope.launch {
                        wsClients[prev]?.session?.let {
                            runCatching {
                                withTimeoutOrNull(1200L) { it.send(Frame.Text("""{"type":"rtc_preempted"}""")) }
                            }
                        }
                    }
                    LogBook.i("WS", "Viewer $clientId took over stream from $prev")
                }
                activeRtcViewerId = clientId
                if (rtcEngine.isCasting) {
                    val peer = wsClients[clientId]
                    rtcEngine.createOffer(clientId, peer?.serverIp, peer?.remoteIp)
                }
            }
            "rtc_recover_video" -> {
                if (rtcEngine.isCasting) {
                    val peer = wsClients[clientId]
                    rtcEngine.requestKeyFrame(clientId, peer?.serverIp, peer?.remoteIp)
                }
            }
            "client_viewport" -> {
                val vw = obj["width"]?.jsonPrimitive?.intOrNull ?: 0
                val vh = obj["height"]?.jsonPrimitive?.intOrNull ?: 0
                if (vw >= 320 && vh >= 240) {
                    val nextVp = vw to vh
                    val changed = lastClientViewport != nextVp
                    lastClientViewport = nextVp
                    _detectedCarViewport.value = nextVp
                    if (changed) {
                        LogBook.i("VIEWPORT", "Car viewport reported: ${vw}x${vh}")
                    }
                    if (autoViewportMatch && rtcEngine.isCasting && rtcEngine.isVirtualMode) {
                        pendingTargetViewport = nextVp
                        mainHandler.removeCallbacks(pendingViewportResize)
                        mainHandler.postDelayed(pendingViewportResize, 360L)
                    }
                }
            }
            "audio_route" -> {
                val nextRoute = normalizeAudioRoute(obj["route"]?.jsonPrimitive?.content)
                LogBook.i("AUDIO", "Client $clientId set global audioRoute=$nextRoute")
                applyAudioRoute(nextRoute, persist = true)
            }
            "rtc_audio" -> {
                val enabled = obj["enabled"]?.jsonPrimitive?.content == "true"
                val nextRoute = if (enabled) "car" else "phone"
                LogBook.i("AUDIO", "Client $clientId toggled car audio enabled=$enabled -> route=$nextRoute")
                applyAudioRoute(nextRoute, persist = true)
            }
            "rtc_leave" -> {
                // 切回座舱主页仅释放视频 WebRTC，不改变全局音频路由（支持跨页面无缝保活车机播歌）
                if (activeRtcViewerId == clientId) activeRtcViewerId = null
                rtcEngine.closeSession(clientId)
                syncAudioCaptureDemand()
            }
            "rtc_answer" -> {
                val sid = obj["sessionId"]?.jsonPrimitive?.intOrNull ?: 0
                val sdpObj = obj["sdp"]?.jsonObject ?: return
                val sdpType = sdpObj["type"]?.jsonPrimitive?.content ?: return
                val sdp = sdpObj["sdp"]?.jsonPrimitive?.content ?: return
                rtcEngine.applyAnswer(clientId, sid, sdpType, sdp)
            }
            "rtc_ice" -> {
                val sid = obj["sessionId"]?.jsonPrimitive?.intOrNull ?: 0
                val candObj = obj["candidate"]?.jsonObject ?: return
                val cand = candObj["candidate"]?.jsonPrimitive?.content ?: return
                val mid = candObj["sdpMid"]?.jsonPrimitive?.content
                val idx = candObj["sdpMLineIndex"]?.jsonPrimitive?.intOrNull ?: 0
                rtcEngine.addRemoteCandidate(clientId, sid, cand, mid, idx, wsClients[clientId]?.remoteIp)
            }
            "control" -> {
                val payloadEl = obj["payload"] ?: return
                runCatching { json.decodeFromString<ControlPayload>(payloadEl.toString()) }
                    .onSuccess { dispatchControlPayload(it) }
            }
        }
    }

    private fun startVirtualDisplayInternal(w: Int, h: Int, dpi: Int, fps: Int): Int {
        promoteForeground(includeMediaProjection = false)
        if (ktorServer == null) startHttpServer()
        ShizukuManager.init(applicationContext)
        lastFps = fps
        lastVirtualDpi = dpi
        forceLandscapeEnabled = true
        val displayId = rtcEngine.startVirtualDisplayCapture(w, h, dpi, fps)
        if (displayId > 0) {
            ShizukuManager.prepareLandscapeVirtualDisplay(displayId, true)
        }
        _casting.value = true
        _virtualMode.value = true
        _virtualDisplayId.value = displayId
        virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
        virtualLeftPkg = ""
        virtualRightPkg = ""
        if (displayId > 0 && configStore.load().autoBlackoutOnVirtualCast) {
            mainHandler.postDelayed({
                if (_casting.value && _virtualMode.value) {
                    setSmartScreenOff(true)
                    broadcastStatus()
                }
            }, 450L)
        }
        syncAudioCaptureDemand()
        updateNotification()
        broadcastStatus()
        return displayId
    }

    private fun currentScreenOffMode(): String = when {
        ShizukuManager.physicalScreenOff.value -> "hardware"
        BlackoutShieldActivity.active.value -> "blackout"
        else -> "off"
    }

    private fun setSmartScreenOff(off: Boolean): Pair<Boolean, String> {
        if (!off) {
            if (ShizukuManager.physicalScreenOff.value) {
                ShizukuManager.setPhysicalScreenPower(true)
            }
            if (BlackoutShieldActivity.active.value) {
                BlackoutShieldActivity.dismiss()
            }
            return true to "off"
        }
        // 优先硬件级熄屏（仅当副屏已与主屏电源组完全隔离时使用，防耦合锁屏黑屏）
        val canUseHardware = ShizukuManager.isReady() &&
            (!rtcEngine.isVirtualMode || ShizukuManager.virtualDisplayLockIsolated.value)
        if (canUseHardware && ShizukuManager.setPhysicalScreenPower(false)) {
            return true to "hardware"
        }
        // 全机型通用 OLED 纯黑防烧屏护盾兜底（100% 兼容 OPPO ColorOS 等 ROM，绝不锁屏黑车机）
        val launched = BlackoutShieldActivity.launch(applicationContext)
        return launched to (if (launched) "blackout" else currentScreenOffMode())
    }

    private fun applyPerAppDpiIfSaved(pkg: String, displayId: Int) {
        if (displayId <= 0 || pkg.isEmpty()) return
        val savedDpi = configStore.load().perAppVirtualDpi[pkg] ?: return
        val safeDpi = savedDpi.coerceIn(140, 420)
        if (safeDpi != lastVirtualDpi) {
            lastVirtualDpi = safeDpi
            ShizukuManager.setVirtualDisplayDensity(displayId, safeDpi)
            rtcEngine.updateOrientation(rtcEngine.currentWidth, rtcEngine.currentHeight, lastFps, safeDpi)
        }
    }

    private fun resolveAppMeta(pkg: String): Triple<String, String, Boolean> {
        val palette = listOf("#6B21D9", "#0284C7", "#10B981", "#E11D48", "#D97706", "#4F46E5", "#0891B2")
        val color = palette[(pkg.hashCode().and(0x7fffffff)) % palette.size]
        val label = runCatching {
            val ai = packageManager.getApplicationInfo(pkg, 0)
            packageManager.getApplicationLabel(ai).toString().trim()
        }.getOrDefault(pkg).ifBlank { pkg }
        val portraitLocked = runCatching {
            val launchIntent = packageManager.getLaunchIntentForPackage(pkg)
            val ri = if (launchIntent != null) packageManager.resolveActivity(launchIntent, 0) else null
            ri?.activityInfo?.let { isPortraitLockedOrientation(it.screenOrientation) } ?: false
        }.getOrDefault(false)
        return Triple(label, color, portraitLocked)
    }

    private fun buildVirtualDesktopState(): VirtualDesktopStateDTO {
        val displayId = if (rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0) rtcEngine.activeDisplayId else -1
        val rawTasks = if (ShizukuManager.isReady()) ShizukuManager.listRunningTasks() else emptyList()
        val phoneTop = rawTasks.firstOrNull { it.displayId == Display.DEFAULT_DISPLAY }?.let { t ->
            val (label, color, portrait) = resolveAppMeta(t.packageName)
            VirtualTaskDTO(
                displayId = t.displayId,
                taskId = t.taskId,
                packageName = t.packageName,
                label = label,
                color = color,
                windowingMode = t.windowingMode,
                portraitLocked = portrait
            )
        }
        val vdTasks = if (displayId > 0) {
            rawTasks.filter { it.displayId == displayId }.map { t ->
                val (label, color, portrait) = resolveAppMeta(t.packageName)
                VirtualTaskDTO(
                    displayId = t.displayId,
                    taskId = t.taskId,
                    packageName = t.packageName,
                    label = label,
                    color = color,
                    windowingMode = t.windowingMode,
                    portraitLocked = portrait
                )
            }
        } else emptyList()
        val offMode = currentScreenOffMode()
        return VirtualDesktopStateDTO(
            virtualDisplayId = displayId,
            width = rtcEngine.currentWidth,
            height = rtcEngine.currentHeight,
            dpi = lastVirtualDpi,
            layout = virtualLayoutRatio,
            leftPkg = virtualLeftPkg,
            rightPkg = virtualRightPkg,
            screenOff = offMode != "off",
            screenOffMode = offMode,
            phoneForegroundTask = phoneTop,
            virtualTasks = vdTasks,
            perAppDpi = configStore.load().perAppVirtualDpi
        )
    }

    private fun extractIpv4(raw: String?): String? {
        val cleaned = raw?.trim()?.removePrefix("::ffff:")?.substringBefore('%') ?: return null
        val parts = cleaned.split('.')
        if (parts.size != 4) return null
        val nums = parts.map { it.toIntOrNull() ?: return null }
        if (nums.any { it !in 0..255 }) return null
        if (cleaned == "127.0.0.1" || cleaned == "0.0.0.0") return null
        return cleaned
    }

    private fun normalizeAudioRoute(raw: String?): String = if (raw == "car") "car" else "phone"

    private fun applyAudioRoute(route: String, persist: Boolean) {
        val normalized = normalizeAudioRoute(route)
        preferredAudioRoute = normalized
        audioEnabled = normalized == "car"
        _audioRoute.value = normalized
        wsClients.values.forEach { it.wantAudio = (normalized == "car") }
        if (persist) {
            val cur = configStore.load()
            if (cur.castAudioRoute != normalized) {
                configStore.save(cur.copy(castAudioRoute = normalized))
            }
        }
        syncAudioCaptureDemand()
        broadcastStatus()
    }

    private fun syncAudioCaptureDemand() {
        val compatActive = System.currentTimeMillis() - lastCompatAudioRequestMs < 4200L
        val wsWantAudio = preferredAudioRoute == "car" && wsClients.isNotEmpty()
        wsClients.values.forEach { it.wantAudio = wsWantAudio }
        val wantCarAudio = preferredAudioRoute == "car" && (wsClients.isNotEmpty() || compatActive)
        rtcEngine.setClientWantsAudio(wantCarAudio)
    }

    private fun ensureVirtualDisplayReady(): Pair<Int, Boolean> {
        if (rtcEngine.isCasting && rtcEngine.isVirtualMode && rtcEngine.activeDisplayId > 0) {
            return rtcEngine.activeDisplayId to false
        }
        val (initW, initH) = if (autoViewportMatch && lastClientViewport != null) {
            val vp = lastClientViewport!!
            ViewportScaler.computeAdaptiveVirtualSize(vp.first, vp.second)
        } else {
            1600 to 800
        }
        val displayId = runCatching {
            startVirtualDisplayInternal(initW, initH, lastVirtualDpi, 60)
        }.onFailure { err ->
            stopCastingInternal()
            _lastError.value = "自动启动独立副屏失败：${err.message}"
            updateNotification()
            broadcastStatus()
        }.getOrDefault(-1)
        return displayId to (displayId > 0)
    }

    private data class NavTarget(
        val packageName: String,
        val uris: List<String>,
        val providerLabel: String
    )

    private fun isPackageInstalled(pkg: String): Boolean {
        return runCatching {
            packageManager.getPackageInfo(pkg, 0)
            true
        }.getOrDefault(false)
    }

    private fun resolveNavigationTarget(destination: String, providerPref: String): NavTarget? {
        val enc = URLEncoder.encode(destination, "UTF-8")
        val amapAuto = "com.autonavi.amapauto"
        val amapPhone = "com.autonavi.minimap"
        val baiduAuto = "com.baidu.naviauto"
        val baiduAuto2 = "com.baidu.BaiduMap.auto"
        val baidu = "com.baidu.BaiduMap"

        fun amapAutoTarget(pkg: String, label: String) = NavTarget(
            packageName = pkg,
            uris = listOf(
                "androidauto://keywordNavi?sourceApplication=JYCast&keyword=$enc&style=2",
                "androidauto://poi?sourceApplication=JYCast&keywords=$enc&dev=0",
                "androidamap://keywordNavi?sourceApplication=JYCast&keyword=$enc&style=2",
                "geo:0,0?q=$enc"
            ),
            providerLabel = label
        )

        fun amapPhoneTarget(pkg: String, label: String) = NavTarget(
            packageName = pkg,
            uris = listOf(
                "androidamap://keywordNavi?sourceApplication=JYCast&keyword=$enc&style=2",
                "androidamap://poi?sourceApplication=JYCast&keywords=$enc&dev=0",
                "geo:0,0?q=$enc"
            ),
            providerLabel = label
        )

        fun baiduTarget(pkg: String, label: String) = NavTarget(
            packageName = pkg,
            uris = listOf(
                "baidumap://map/direction?destination=$enc&mode=driving&src=JYCast",
                "baidumap://map/geocoder?address=$enc&src=JYCast",
                "geo:0,0?q=$enc"
            ),
            providerLabel = label
        )

        return when (providerPref.lowercase()) {
            "baidu" -> when {
                isPackageInstalled(baiduAuto) -> baiduTarget(baiduAuto, "百度车机版")
                isPackageInstalled(baiduAuto2) -> baiduTarget(baiduAuto2, "百度车机版")
                isPackageInstalled(baidu) -> baiduTarget(baidu, "百度地图")
                isPackageInstalled(amapAuto) -> amapAutoTarget(amapAuto, "高德车机版")
                isPackageInstalled(amapPhone) -> amapPhoneTarget(amapPhone, "高德地图")
                else -> null
            }
            else -> when {
                isPackageInstalled(amapAuto) -> amapAutoTarget(amapAuto, "高德车机版")
                isPackageInstalled(amapPhone) -> amapPhoneTarget(amapPhone, "高德地图")
                isPackageInstalled(baiduAuto) -> baiduTarget(baiduAuto, "百度车机版")
                isPackageInstalled(baiduAuto2) -> baiduTarget(baiduAuto2, "百度车机版")
                isPackageInstalled(baidu) -> baiduTarget(baidu, "百度地图")
                else -> null
            }
        }
    }

    private fun launchNavigationTargetOnDisplay(target: NavTarget, displayId: Int): Boolean {
        for (uri in target.uris) {
            if (ShizukuManager.launchUriOnDisplay(uri, target.packageName, displayId, 1)) {
                return true
            }
        }
        // 兜底：若目标地图的深链被厂商限制，尝试直接启动该地图主界面
        val launcherAct = resolveMainLauncherActivity(target.packageName)
        if (!launcherAct.isNullOrBlank()) {
            return ShizukuManager.launchAppWithMode(target.packageName, launcherAct, displayId, 1)
        }
        return false
    }

    private fun launchNavigationTargetStandard(target: NavTarget): Pair<Boolean, String> {
        var lastErr = "拉起 ${target.providerLabel} 失败"
        for (uri in target.uris) {
            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(uri)).apply {
                setPackage(target.packageName)
            }
            val (ok, err) = launchIntentStandard(intent)
            if (ok) return true to ""
            if (err.isNotBlank()) lastErr = err
        }
        // 通用兜底：不限包名走系统 geo:0,0 导航路由
        val geoUri = target.uris.lastOrNull()
        if (geoUri != null) {
            val (ok, err) = launchIntentStandard(Intent(Intent.ACTION_VIEW, Uri.parse(geoUri)))
            if (ok) return true to ""
            if (err.isNotBlank()) lastErr = err
        }
        return false to lastErr
    }

    private fun resolveMainLauncherActivity(pkg: String): String? {
        return runCatching {
            packageManager.getLaunchIntentForPackage(pkg)?.component?.className
        }.getOrNull()
    }

    private fun stopCastingInternal() {
        // 安全兜底：停止投屏时自动恢复手机物理屏幕供电与退出纯黑护盾，绝不让手机卡在黑屏状态
        if (ShizukuManager.physicalScreenOff.value) {
            ShizukuManager.setPhysicalScreenPower(true)
        }
        if (BlackoutShieldActivity.active.value) {
            BlackoutShieldActivity.dismiss()
        }
        rtcEngine.stopCapture()
        activeRtcViewerId = null
        virtualLayoutRatio = VirtualDesktopLayout.RATIO_SINGLE
        virtualLeftPkg = ""
        virtualRightPkg = ""
        _casting.value = false
        _virtualMode.value = false
        _syntheticMode.value = false
        _virtualDisplayId.value = -1
        synchronized(compatAudioQueue) { compatAudioQueue.clear() }
    }

    private fun stopHttpServer() {
        if (::mdnsResponder.isInitialized) {
            mdnsResponder.stop()
        }
        if (::keepAliveManager.isInitialized) {
            keepAliveManager.releaseLocks()
        }
        ktorServer?.stop(300, 1000)
        ktorServer = null
        wsClients.clear()
        _clientCount.value = 0
        _running.value = false
    }

    private fun extractPin(call: ApplicationCall): String? {
        val headerPin = call.request.headers["X-CarCast-Pin"]?.trim()
        if (!headerPin.isNullOrEmpty()) return headerPin
        val queryPin = call.request.queryParameters["pin"]?.trim()
        if (!queryPin.isNullOrEmpty()) return queryPin
        val cookiePin = call.request.cookies["carcast_pin"]?.trim()
        if (!cookiePin.isNullOrEmpty()) return cookiePin
        return null
    }

    private suspend fun ensureAuthorized(call: ApplicationCall): Boolean {
        val prefs = configStore.load()
        if (!prefs.pinEnabled) return true
        val provided = extractPin(call)
        if (provided != null && SecurityGuard.constantTimeEquals(provided, prefs.accessPin)) {
            return true
        }
        call.respondText(
            """{"error":"pin_required","pinRequired":true}""",
            ContentType.Application.Json,
            HttpStatusCode.Unauthorized
        )
        return false
    }

    private suspend fun ensureShizukuAdvanced(call: ApplicationCall): Boolean {
        if (!ShizukuManager.isReady()) {
            call.respondText(
                """{"ok":false,"error":"shizuku_advanced_not_ready"}""",
                ContentType.Application.Json,
                HttpStatusCode.Forbidden
            )
            return false
        }
        return true
    }

    @Suppress("DEPRECATION")
    private fun loadAppIconWebp(packageName: String): ByteArray? {
        iconCache[packageName]?.let { return it }
        return runCatching {
            val drawable = packageManager.getApplicationIcon(packageName)
            val size = 84
            val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bmp)
            drawable.setBounds(0, 0, size, size)
            drawable.draw(canvas)
            val out = ByteArrayOutputStream()
            val fmt = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                Bitmap.CompressFormat.WEBP_LOSSY
            } else {
                Bitmap.CompressFormat.WEBP
            }
            bmp.compress(fmt, 88, out)
            bmp.recycle()
            val bytes = out.toByteArray()
            if (iconCache.size < 120) {
                iconCache[packageName] = bytes
            }
            bytes
        }.getOrNull()
    }

    private fun isPortraitLockedOrientation(ori: Int): Boolean {
        return ori == ActivityInfo.SCREEN_ORIENTATION_PORTRAIT ||
            ori == ActivityInfo.SCREEN_ORIENTATION_REVERSE_PORTRAIT ||
            ori == ActivityInfo.SCREEN_ORIENTATION_SENSOR_PORTRAIT ||
            ori == ActivityInfo.SCREEN_ORIENTATION_USER_PORTRAIT ||
            ori == ActivityInfo.SCREEN_ORIENTATION_LOCKED
    }

    private fun queryLaunchableApps(carAndHdOnly: Boolean = true): List<LaunchableAppDTO> {
        val pm = packageManager
        val intent = Intent(Intent.ACTION_MAIN, null).apply {
            addCategory(Intent.CATEGORY_LAUNCHER)
        }
        val knownCarHdPackages = setOf(
            "com.luna.music.car",
            "com.autonavi.amapauto",
            "com.baidu.naviauto",
            "com.baidu.BaiduMap.auto",
            "com.tencent.qqmusiccar",
            "com.tencent.qqmusicpad",
            "com.tencent.qqmusic.pad",
            "com.netease.cloudmusic.iot",
            "com.netease.cloudmusic.car",
            "com.kugou.android.auto",
            "com.kugou.android.car",
            "cn.kuwo.kwmusiccar",
            "com.ximalaya.ting.android.car",
            "tv.danmaku.bilibilihd",
            "com.qiyi.video.pad",
            "com.qiyi.video.iv",
            "com.tencent.qqlivepad",
            "com.tencent.qqlive.auto",
            "com.youku.pad",
            "com.youku.car",
            "com.ss.android.ugc.aweme.car",
            "com.ss.android.ugc.aweme.pad"
        )
        val navKeys = listOf("高德", "autonavi", "百度地图", "naviauto", "baidu.BaiduMap", "腾讯地图", "凯立德")
        val musicKeys = listOf("汽水", "luna.music", "qq音乐", "qqmusic", "网易云", "netease.cloudmusic", "酷狗", "kugou", "酷我", "kuwo", "喜马拉雅", "ximalaya", "spotify", "apple.android.music")
        val videoKeys = listOf("哔哩哔哩", "bilibili", "爱奇艺", "qiyi", "腾讯视频", "qqlive", "优酷", "youku", "芒果", "mgtv", "抖音", "aweme", "youtube", "vlc", "kodi", "emby", "jellyfin")
        val palette = listOf("#6B21D9", "#0284C7", "#10B981", "#E11D48", "#D97706", "#4F46E5", "#0891B2")

        fun matchesAny(text: String, pkg: String, keys: List<String>): Boolean =
            keys.any { text.contains(it, ignoreCase = true) || pkg.contains(it, ignoreCase = true) }

        fun detectCarOrHd(pkg: String, label: String): Boolean {
            if (pkg in knownCarHdPackages) return true
            val low = pkg.lowercase()
            if (low.contains("carrier") || low.contains("card") || low.contains("carcast")) return false
            val pkgMatch = low.endsWith(".car") ||
                low.contains(".car.") ||
                low.endsWith("musiccar") ||
                low.endsWith("amapauto") ||
                low.endsWith("naviauto") ||
                low.endsWith(".auto") ||
                low.contains(".auto.") ||
                low.endsWith(".iot") ||
                low.endsWith(".hd") ||
                low.endsWith("hd") && (low.contains("bili") || low.contains("video") || low.contains("music")) ||
                low.endsWith(".pad") ||
                low.contains(".pad.") ||
                low.endsWith("pad") && (low.contains("qqlive") || low.contains("qqmusic") || low.contains("youku") || low.contains("qiyi"))
            val labelMatch = label.contains("车机") ||
                label.contains("车载") ||
                label.contains("平板") ||
                Regex("""(?i)(^|\s|·)HD($|\s|版)""").containsMatchIn(label) ||
                Regex("""(?i)(^|\s|·)Pad($|\s|版)""").containsMatchIn(label)
            return pkgMatch || labelMatch
        }

        val resolved = runCatching { pm.queryIntentActivities(intent, 0) }.getOrDefault(emptyList())
        val seen = HashSet<String>()
        val result = mutableListOf<Pair<Int, LaunchableAppDTO>>()
        for (ri in resolved) {
            val ai = ri.activityInfo ?: continue
            val pkg = ai.packageName ?: continue
            if (pkg == applicationContext.packageName || !seen.add(pkg)) continue
            val label = runCatching { ri.loadLabel(pm).toString().trim() }.getOrDefault(pkg).ifBlank { pkg }
            val isCarEd = detectCarOrHd(pkg, label)
            if (carAndHdOnly && !isCarEd) continue

            val portraitLocked = isPortraitLockedOrientation(ai.screenOrientation)
            val isSodaCar = pkg == "com.luna.music.car" || (isCarEd && label.contains("汽水"))
            val (cat, catLabel, rank) = when {
                isSodaCar -> Triple("music", "汽水车载", 1)
                matchesAny(label, pkg, navKeys) -> Triple("nav", if (isCarEd) "车机导航" else "导航", if (isCarEd) 2 else 20)
                matchesAny(label, pkg, musicKeys) -> Triple("music", if (isCarEd) "车机音乐" else "音乐", if (isCarEd) 3 else 30)
                matchesAny(label, pkg, videoKeys) -> Triple("video", if (isCarEd) "HD 影音" else "影音", if (isCarEd) 4 else 40)
                else -> Triple("landscape", if (isCarEd) "车机/HD" else "其他", if (isCarEd) 10 else 100)
            }
            val color = if (isSodaCar) "#10B981" else palette[(pkg.hashCode().and(0x7fffffff)) % palette.size]
            result += rank to LaunchableAppDTO(
                packageName = pkg,
                activityName = ai.name ?: "",
                label = label,
                color = color,
                category = cat,
                categoryLabel = catLabel,
                landscapeFriendly = true,
                portraitLocked = portraitLocked,
                carEdition = isCarEd
            )
        }
        return result.sortedWith(compareBy<Pair<Int, LaunchableAppDTO>> { it.first }.thenBy { it.second.label.lowercase() })
            .map { it.second }
            .take(if (carAndHdOnly) 80 else 220)
    }

    private data class Quad<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)

    private fun parseNowPlayingRaw(raw: String): NowPlayingDTO {
        if (raw.isBlank()) return NowPlayingDTO(active = false)
        val parts = raw.split("|")
        return NowPlayingDTO(
            active = parts.getOrNull(1).orEmpty().isNotBlank(),
            playing = parts.getOrNull(0) == "1",
            title = parts.getOrNull(1).orEmpty(),
            artist = parts.getOrNull(2).orEmpty(),
            packageName = parts.getOrNull(3).orEmpty(),
            positionMs = parts.getOrNull(4)?.toLongOrNull() ?: 0L,
            durationMs = parts.getOrNull(5)?.toLongOrNull() ?: 0L
        )
    }

    private fun buildHostInfo(): HostInfo {
        val prefs = configStore.load()
        val shizukuActive = ShizukuManager.isReady()
        val albumCount = configStore.existingWallpaperAlbum(prefs).size
        val currentIps = NetworkUtils.localIPv4Addresses()
        return HostInfo(
            platform = "android",
            deviceName = "${Build.MANUFACTURER} ${Build.MODEL}",
            version = AppMeta.VERSION_NAME,
            port = prefs.port,
            ips = currentIps,
            fixedUrl = "http://${MdnsResponder.MDNS_HOST}:${prefs.port}",
            mdnsHost = MdnsResponder.MDNS_HOST,
            hotspotActive = NetworkUtils.isHotspotInterfaceActive(),
            casting = rtcEngine.isCasting,
            audioEnabled = rtcEngine.activeAudioCapturing,
            audioRoute = preferredAudioRoute,
            audioMode = "ws_pcm",
            controlEnabled = controlEnabled && prefs.allowRemoteControl && (shizukuActive || CarCastAccessibilityService.isEnabled()),
            sourceName = when {
                rtcEngine.isSyntheticMode -> "60fps 合成诊断画面"
                rtcEngine.isVirtualMode -> "独立虚拟副屏 (#${rtcEngine.activeDisplayId})"
                else -> "手机屏幕"
            },
            customSiteConfigured = prefs.customSiteConfigured,
            wallpaperConfigured = albumCount > 0 || (prefs.wallpaperConfigured && configStore.wallpaperFile.exists()),
            wallpaperCount = albumCount,
            interactiveHtmlConfigured = prefs.interactiveHtmlConfigured && File(configStore.interactiveWallpaperDir, "index.html").exists(),
            interactiveHtmlName = prefs.interactiveHtmlName,
            interactiveHtmlVersion = prefs.interactiveHtmlVersion,
            customCarModelConfigured = prefs.customCarModelConfigured && configStore.customCarModelFile.exists(),
            customCarModelName = prefs.customCarModelName,
            customCarModelVersion = prefs.customCarModelVersion,
            connectedClients = wsClients.size,
            pinRequired = prefs.pinEnabled,
            appsAvailable = true,
            overlayPermGranted = Settings.canDrawOverlays(applicationContext),
            advancedEnabled = true,
            shizukuReady = shizukuActive,
            virtualMode = rtcEngine.isVirtualMode,
            virtualDisplayId = rtcEngine.activeDisplayId,
            virtualDpi = lastVirtualDpi,
            forceLandscape = forceLandscapeEnabled,
            screenOff = currentScreenOffMode() != "off",
            screenOffMode = currentScreenOffMode(),
            virtualLayout = virtualLayoutRatio,
            virtualLeftPkg = virtualLeftPkg,
            virtualRightPkg = virtualRightPkg,
            supportsCarLink = true,
            carLinkActive = _carLinkState.value.active,
            carLinkSourceName = _carLinkState.value.detectedSourceName,
            autoArrivalMode = prefs.carAutoArrivalMode
        )
    }

    private fun broadcastStatus() {
        JyCastTileService.requestRefresh(applicationContext)
        val msg = """{"type":"status","info":${json.encodeToString(buildHostInfo())}}"""
        scope.launch {
            wsClients.values.forEach {
                runCatching {
                    withTimeoutOrNull(1200L) { it.session.send(Frame.Text(msg)) }
                }
            }
        }
    }

    private fun broadcastConfig() {
        val prefs = configStore.load()
        if (::carLinkController.isInitialized) {
            carLinkController.updateNightMode(prefs.portalConfig.theme != "light")
        }
        val album = configStore.existingWallpaperAlbum(prefs)
        val msg = """{"type":"config_updated","config":${json.encodeToString(prefs.portalConfig)},"album":${json.encodeToString(album)}}"""
        scope.launch {
            wsClients.values.forEach {
                runCatching {
                    withTimeoutOrNull(1200L) { it.session.send(Frame.Text(msg)) }
                }
            }
        }
    }

    private fun broadcastPhotoFrameCommand(action: String) {
        val msg = """{"type":"photo_frame_cmd","action":"$action"}"""
        scope.launch {
            wsClients.values.forEach {
                runCatching {
                    withTimeoutOrNull(1200L) { it.session.send(Frame.Text(msg)) }
                }
            }
        }
    }

    private fun ensureNotificationChannel() {
        val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val ch = NotificationChannel(CHANNEL_ID, "JY Cast 智联服务", NotificationManager.IMPORTANCE_LOW)
        mgr.createNotificationChannel(ch)
    }

    private fun promoteForeground(includeMediaProjection: Boolean) {
        mediaProjectionFgsActive = includeMediaProjection
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val type = BackgroundKeepAlivePolicy.resolveForegroundServiceTypes(
                includeMediaProjection = includeMediaProjection,
                dataSyncTimedOut = dataSyncTimedOut,
                mediaPlaybackFlag = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK,
                dataSyncFlag = ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC,
                mediaProjectionFlag = ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
            startForeground(NOTIFICATION_ID, notification, type)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun updateNotification() {
        val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        mgr.notify(NOTIFICATION_ID, buildNotification())
    }

    private fun buildNotification(): Notification {
        val prefs = configStore.load()
        val endpoints = NetworkUtils.localNetworkEndpoints()
        val (primaryUrl, _) = NetworkUtils.resolvePreferredCarUrl(
            prefs.preferredAddressMode,
            prefs.port,
            MdnsResponder.MDNS_HOST,
            endpoints
        )
        val clients = wsClients.size
        val pi = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val stopPi = PendingIntent.getService(
            this,
            1,
            Intent(this, CarCastServerService::class.java).apply { action = ACTION_STOP_SERVER },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val blackoutPi = PendingIntent.getService(
            this,
            2,
            Intent(this, CarCastServerService::class.java).apply { action = ACTION_TOGGLE_SMART_BLACKOUT },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )
        val handoffPi = PendingIntent.getService(
            this,
            3,
            Intent(this, CarCastServerService::class.java).apply { action = ACTION_HANDOFF_TO_VIRTUAL },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val title = when {
            _carLinkState.value.active -> "JY Cast · 原厂手车互联在线"
            _casting.value && _virtualMode.value -> "JY Cast · 独立副屏运行中"
            _casting.value -> "JY Cast · 手机投屏运行中"
            clients > 0 -> "JY Cast · 已连 $clients 台车机"
            else -> "JY Cast · 等待车机连接"
        }
        val subtitle = if (clients > 0) {
            "已连 $clients 台车机 · $primaryUrl"
        } else {
            "车机打开：$primaryUrl"
        }
        val screenOffNow = currentScreenOffMode() != "off"

        val builder = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_upload_done)
            .setContentTitle(title)
            .setContentText(subtitle)
            .setContentIntent(pi)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
            .setOnlyAlertOnce(true)
            .setOngoing(true)

        if (_casting.value && _virtualMode.value) {
            builder.addAction(0, "甩上副屏", handoffPi)
            builder.addAction(0, if (screenOffNow) "点亮屏幕" else "黑屏省电", blackoutPi)
        } else if (_casting.value) {
            builder.addAction(0, if (screenOffNow) "点亮屏幕" else "黑屏省电", blackoutPi)
        }
        builder.addAction(0, "停止服务", stopPi)
        return builder.build()
    }
}
