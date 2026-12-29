package com.carcast.rtc

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageFormat
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.YuvImage
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.ParcelFileDescriptor
import android.view.Surface
import androidx.core.content.ContextCompat
import com.carcast.model.ControlPayload
import com.carcast.shizuku.ShizukuManager
import com.carcast.util.LogBook
import com.carcast.util.NetworkUtils
import kotlinx.serialization.json.Json
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpParameters
import org.webrtc.RtpReceiver
import org.webrtc.RtpSender
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoFrame
import org.webrtc.VideoSource
import org.webrtc.VideoTrack
import java.io.ByteArrayOutputStream
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

class AndroidScreenRtcEngine(
    private val context: Context,
    private val onSendJson: (clientId: String, jsonText: String) -> Unit,
    private val onAudioPcm: (ByteArray) -> Unit,
    private val onControlPayload: (ControlPayload) -> Unit,
    private val onCaptureStopped: (reason: String?) -> Unit,
    private val onAudioStateChanged: (capturing: Boolean) -> Unit = {}
) {
    companion object {
        private val webrtcInitialized = AtomicBoolean(false)

        fun align16(value: Int): Int {
            val aligned = ((value + 8) / 16) * 16
            return aligned.coerceAtLeast(320)
        }
    }

    private val json = Json { ignoreUnknownKeys = true }
    private val sessionCounter = AtomicInteger(1)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val captureLock = Any()

    private var eglBase: EglBase? = null
    private var factory: PeerConnectionFactory? = null
    private var surfaceHelper: SurfaceTextureHelper? = null
    private var virtualSurface: Surface? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var videoSource: VideoSource? = null
    private var videoTrack: VideoTrack? = null
    private var mediaProjection: MediaProjection? = null
    private var projectionCallback: MediaProjection.Callback? = null

    private var audioRecord: AudioRecord? = null
    private var audioThread: Thread? = null
    @Volatile
    private var shellAudioPfd: ParcelFileDescriptor? = null
    private var syntheticThread: Thread? = null

    @Volatile
    private var audioRunning = false

    @Volatile
    private var clientWantsAudio = false

    @Volatile
    private var syntheticRunning = false

    @Volatile
    private var diagTouchX = -1f

    @Volatile
    private var diagTouchY = -1f

    @Volatile
    private var diagTouchAtMs = 0L

    @Volatile
    private var lastCompatFrameRequestMs = 0L

    @Volatile
    private var lastCompatCaptureMs = 0L

    @Volatile
    private var latestCompatJpeg: ByteArray? = null

    @Volatile
    var isCasting: Boolean = false
        private set

    @Volatile
    var isSyntheticMode: Boolean = false
        private set

    @Volatile
    var activeAudioCapturing: Boolean = false
        private set

    @Volatile
    var isVirtualMode: Boolean = false
        private set

    @Volatile
    var activeDisplayId: Int = 0
        private set

    @Volatile
    var currentWidth: Int = 0
        private set

    @Volatile
    var currentHeight: Int = 0
        private set

    @Volatile
    var currentFps: Int = 60
        private set

    @Volatile
    var currentVirtualDpi: Int = 200
        private set

    private data class PeerSession(
        val clientId: String,
        val sessionId: Int,
        val pc: PeerConnection,
        var videoSender: RtpSender? = null,
        var dc: DataChannel? = null,
        val serverIp: String? = null,
        val remoteIp: String? = null,
        val createdAtMs: Long = System.currentTimeMillis(),
        @Volatile var remoteDescSet: Boolean = false,
        val pendingRemoteCandidates: MutableList<IceCandidate> = mutableListOf(),
        val localCandSummaries: MutableList<String> = mutableListOf(),
        val remoteCandSummaries: MutableList<String> = mutableListOf(),
        @Volatile var loggedCandSummary: Boolean = false,
        @Volatile var localCandCount: Int = 0,
        @Volatile var remoteCandCount: Int = 0,
        @Volatile var patchedRemoteMdns: Boolean = false,
        @Volatile var recoveryAttempts: Int = 0
    )

    private val sessions = ConcurrentHashMap<String, PeerSession>()

    /**
     * 构建局域网 / 个人热点专用的 PeerConnectionFactory：
     * 关键：必须设置 `disableNetworkMonitor = true` + `networkIgnoreMask = 0`！
     * 否则 Android libwebrtc 默认启用的 `AndroidNetworkMonitor` 会向 `ConnectivityManager` 校验接口，
     * 导致手机个人热点接口（ap0/swlan0/wlan1，不在 ConnectivityManager 网络列表中）或无外网车机 Wi-Fi 绑定失败，
     * 仅收集到 5G 蜂窝网 rmnet 候选并永远卡在 `ICE state=CHECKING`！
     */
    private fun buildLanPeerConnectionFactory(egl: EglBase): PeerConnectionFactory {
        val options = PeerConnectionFactory.Options().apply {
            disableNetworkMonitor = true
            networkIgnoreMask = 0
        }
        val encoderFactory = DefaultVideoEncoderFactory(egl.eglBaseContext, true, true)
        val decoderFactory = DefaultVideoDecoderFactory(egl.eglBaseContext)
        return PeerConnectionFactory.builder()
            .setOptions(options)
            .setVideoEncoderFactory(encoderFactory)
            .setVideoDecoderFactory(decoderFactory)
            .createPeerConnectionFactory()
    }

    fun startCapture(
        resultCode: Int,
        permissionData: Intent,
        rawWidth: Int,
        rawHeight: Int,
        fps: Int,
        captureAudio: Boolean
    ) {
        stopCapture()

        val width = align16(rawWidth)
        val height = align16(rawHeight)

        if (webrtcInitialized.compareAndSet(false, true)) {
            PeerConnectionFactory.initialize(
                PeerConnectionFactory.InitializationOptions.builder(context.applicationContext)
                    .setEnableInternalTracer(false)
                    .createInitializationOptions()
            )
        }

        val mpManager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val projection = mpManager.getMediaProjection(resultCode, permissionData)
            ?: throw IllegalStateException("无法获取 MediaProjection 实例，请重新授权录屏")
        mediaProjection = projection

        // Android 14/15 强要求：必须在 createVirtualDisplay 之前注册 MediaProjection.Callback
        val cb = object : MediaProjection.Callback() {
            override fun onStop() {
                if (isCasting) {
                    stopCapture()
                    onCaptureStopped("系统已停止录屏")
                }
            }
        }
        projectionCallback = cb
        projection.registerCallback(cb, mainHandler)

        val egl = EglBase.create()
        eglBase = egl

        val pcf = buildLanPeerConnectionFactory(egl)
        factory = pcf

        val helper = SurfaceTextureHelper.create("CarCastCaptureThread", egl.eglBaseContext)
            ?: throw IllegalStateException("无法创建 SurfaceTextureHelper")
        surfaceHelper = helper
        helper.setTextureSize(width, height)

        // isScreencast = false：关闭 WebRTC 静态 PPT 降帧率策略，启用实时运动视频流管线
        val vSource = pcf.createVideoSource(false)
        videoSource = vSource
        val safeFps = fps.coerceIn(24, 60)
        vSource.adaptOutputFormat(width, height, safeFps)

        val surface = Surface(helper.surfaceTexture)
        virtualSurface = surface

        val dpi = context.resources.displayMetrics.densityDpi.coerceAtLeast(160)
        val vd = projection.createVirtualDisplay(
            "CarCastScreen",
            width,
            height,
            dpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_PUBLIC,
            surface,
            null,
            mainHandler
        ) ?: throw IllegalStateException("createVirtualDisplay 失败")
        virtualDisplay = vd

        vSource.capturerObserver.onCapturerStarted(true)
        helper.startListening { frame ->
            if (isCasting) {
                vSource.capturerObserver.onFrameCaptured(frame)
                maybeCaptureCompatJpeg(frame)
            }
        }

        videoTrack = pcf.createVideoTrack("carcast_video_0", vSource).apply { setEnabled(true) }

        // 音频捕获优先级：UID 2000 就绪时优先走 REMOTE_SUBMIX 独占采集（手机自动静音零双响），未就绪再降级 MediaProjection 内录
        activeAudioCapturing = false
        isCasting = true
        isVirtualMode = false
        isSyntheticMode = false
        activeDisplayId = 0
        currentWidth = width
        currentHeight = height
        currentFps = safeFps
        if (captureAudio || clientWantsAudio) {
            if (ShizukuManager.isReady()) {
                startShellAudioCapture()
            } else {
                startSystemAudioCapture(projection)
            }
        }
        LogBook.i("RTC", "Main screen mirror started ${width}x${height}@${safeFps}fps audio=$activeAudioCapturing")
    }

    /**
     * Shizuku 独立虚拟车载副屏模式（一机双屏）：
     * 通过 UID 2000 进程创建独立 VirtualDisplay，无需 MediaProjection 弹窗、不录手机主屏、手机锁屏照样推流！
     */
    fun startVirtualDisplayCapture(
        rawWidth: Int,
        rawHeight: Int,
        dpi: Int,
        fps: Int
    ): Int {
        stopCapture()

        if (!ShizukuManager.isReady()) {
            throw IllegalStateException("内置 UID 2000 无线调试引擎未就绪，请先在手机端一键激活")
        }

        val width = align16(rawWidth)
        val height = align16(rawHeight)

        if (webrtcInitialized.compareAndSet(false, true)) {
            PeerConnectionFactory.initialize(
                PeerConnectionFactory.InitializationOptions.builder(context.applicationContext)
                    .setEnableInternalTracer(false)
                    .createInitializationOptions()
            )
        }

        val egl = EglBase.create()
        eglBase = egl

        val pcf = buildLanPeerConnectionFactory(egl)
        factory = pcf

        val helper = SurfaceTextureHelper.create("CarCastVirtualThread", egl.eglBaseContext)
            ?: throw IllegalStateException("无法创建 SurfaceTextureHelper")
        surfaceHelper = helper
        helper.setTextureSize(width, height)

        // isScreencast = false：关闭 WebRTC 静态 PPT 降帧率策略，启用实时运动视频流管线
        val vSource = pcf.createVideoSource(false)
        videoSource = vSource
        val safeFps = fps.coerceIn(24, 60)
        vSource.adaptOutputFormat(width, height, safeFps)

        val surface = Surface(helper.surfaceTexture)
        virtualSurface = surface

        val safeDpi = dpi.coerceIn(140, 420)
        currentVirtualDpi = safeDpi
        val displayId = ShizukuManager.createVirtualDisplay(
            name = "CarCastVirtualCar",
            width = width,
            height = height,
            dpi = safeDpi,
            surface = surface
        )
        if (displayId <= 0) {
            val detail = ShizukuManager.getLastBridgeError()
            stopCapture()
            throw IllegalStateException("创建独立虚拟副屏失败 (displayId=$displayId)${if (detail.isNotBlank()) "：$detail" else ""}")
        }
        val vdMeta = ShizukuManager.getLastBridgeError()
        if (vdMeta.isNotBlank()) {
            LogBook.i("RTC", "Virtual display #$displayId capabilities: $vdMeta")
        }

        vSource.capturerObserver.onCapturerStarted(true)
        helper.startListening { frame ->
            if (isCasting) {
                vSource.capturerObserver.onFrameCaptured(frame)
                maybeCaptureCompatJpeg(frame)
            }
        }

        videoTrack = pcf.createVideoTrack("carcast_video_0", vSource).apply { setEnabled(true) }

        isCasting = true
        isVirtualMode = true
        isSyntheticMode = false
        activeDisplayId = displayId
        activeAudioCapturing = false
        currentWidth = width
        currentHeight = height
        currentFps = safeFps
        if (clientWantsAudio) {
            startShellAudioCapture()
        }
        LogBook.i("RTC", "Virtual display started id=$displayId ${width}x${height}@${safeFps}fps dpi=$dpi audio=$activeAudioCapturing")
        return displayId
    }

    /**
     * 60fps 合成诊断画面源（免录屏弹窗、免 Shizuku）：
     * 用于验证车机浏览器硬解帧率、清晰度、黑边比例与触摸反控回环延迟。
     */
    fun startSyntheticDiagnosticCapture(rawWidth: Int, rawHeight: Int, fps: Int = 60) {
        stopCapture()
        val width = align16(rawWidth)
        val height = align16(rawHeight)
        val safeFps = fps.coerceIn(24, 60)

        if (webrtcInitialized.compareAndSet(false, true)) {
            PeerConnectionFactory.initialize(
                PeerConnectionFactory.InitializationOptions.builder(context.applicationContext)
                    .setEnableInternalTracer(false)
                    .createInitializationOptions()
            )
        }

        val egl = EglBase.create()
        eglBase = egl
        val pcf = buildLanPeerConnectionFactory(egl)
        factory = pcf

        val helper = SurfaceTextureHelper.create("CarCastDiagThread", egl.eglBaseContext)
            ?: throw IllegalStateException("无法创建诊断画面 SurfaceTextureHelper")
        surfaceHelper = helper
        helper.setTextureSize(width, height)

        val vSource = pcf.createVideoSource(false)
        videoSource = vSource
        vSource.adaptOutputFormat(width, height, safeFps)

        val surface = Surface(helper.surfaceTexture)
        virtualSurface = surface

        vSource.capturerObserver.onCapturerStarted(true)
        helper.startListening { frame ->
            if (isCasting) {
                vSource.capturerObserver.onFrameCaptured(frame)
                maybeCaptureCompatJpeg(frame)
            }
        }
        videoTrack = pcf.createVideoTrack("carcast_video_0", vSource).apply { setEnabled(true) }

        isCasting = true
        isVirtualMode = false
        isSyntheticMode = true
        activeDisplayId = 0
        activeAudioCapturing = false
        currentWidth = width
        currentHeight = height
        currentFps = safeFps
        syntheticRunning = true

        val thread = Thread({
            val bgPaint = Paint()
            val barPaint = Paint().apply { isAntiAlias = true }
            val textPaint = Paint().apply {
                isAntiAlias = true
                color = Color.WHITE
                textAlign = Paint.Align.CENTER
                textSize = (height * 0.068f).coerceIn(32f, 72f)
            }
            val subPaint = Paint().apply {
                isAntiAlias = true
                color = Color.rgb(196, 181, 253)
                textAlign = Paint.Align.CENTER
                textSize = (height * 0.036f).coerceIn(20f, 38f)
            }
            val touchPaint = Paint().apply {
                isAntiAlias = true
                color = Color.rgb(52, 211, 153)
                style = Paint.Style.STROKE
                strokeWidth = 6f
            }
            val sdf = SimpleDateFormat("HH:mm:ss.SSS", Locale.US)
            var frameNo = 0L
            val framePeriodMs = (1000L / safeFps).coerceAtLeast(16L)

            while (syntheticRunning && isCasting) {
                val t0 = System.currentTimeMillis()
                try {
                    val canvas: Canvas = surface.lockCanvas(null)
                    try {
                        bgPaint.color = Color.rgb(10, 14, 24)
                        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)

                        val barW = width * 0.14f
                        val sweepX = ((frameNo * 14L) % (width + barW.toInt())).toFloat() - barW
                        barPaint.color = Color.rgb(107, 33, 217)
                        canvas.drawRect(sweepX, height * 0.72f, sweepX + barW, height * 0.80f, barPaint)
                        barPaint.color = Color.rgb(14, 165, 233)
                        val sweep2 = ((frameNo * 9L) % (width + barW.toInt())).toFloat() - barW
                        canvas.drawRect(sweep2, height * 0.82f, sweep2 + barW * 0.7f, height * 0.87f, barPaint)

                        barPaint.color = Color.rgb(168, 85, 247)
                        canvas.drawRect(12f, 12f, 54f, 20f, barPaint)
                        canvas.drawRect(12f, 12f, 20f, 54f, barPaint)
                        canvas.drawRect(width - 54f, height - 20f, width - 12f, height - 12f, barPaint)
                        canvas.drawRect(width - 20f, height - 54f, width - 12f, height - 12f, barPaint)

                        canvas.drawText("JY Cast · 60fps 诊断测试画面", width / 2f, height * 0.34f, textPaint)
                        canvas.drawText(
                            "${width}×${height} @ ${safeFps}fps  ·  Frame #$frameNo  ·  ${sdf.format(Date(t0))}",
                            width / 2f,
                            height * 0.48f,
                            subPaint
                        )
                        canvas.drawText("轻触车机屏幕任意位置可实时校验反控坐标落点", width / 2f, height * 0.58f, subPaint)

                        if (diagTouchX in 0f..1f && diagTouchY in 0f..1f && t0 - diagTouchAtMs < 2000L) {
                            val cx = diagTouchX * width
                            val cy = diagTouchY * height
                            canvas.drawCircle(cx, cy, 42f, touchPaint)
                            canvas.drawCircle(cx, cy, 10f, touchPaint)
                        }
                    } finally {
                        surface.unlockCanvasAndPost(canvas)
                    }
                } catch (_: Throwable) {
                    break
                }
                frameNo += 1
                val spent = System.currentTimeMillis() - t0
                val sleep = framePeriodMs - spent
                if (sleep > 1L) {
                    runCatching { Thread.sleep(sleep) }
                }
            }
        }, "CarCastSyntheticDiag")
        thread.isDaemon = true
        thread.start()
        syntheticThread = thread
        LogBook.i("RTC", "Synthetic diagnostic stream started ${width}x${height}@${safeFps}fps")
    }

    fun recordDiagnosticTouch(normX: Double, normY: Double) {
        diagTouchX = normX.toFloat().coerceIn(0f, 1f)
        diagTouchY = normY.toFloat().coerceIn(0f, 1f)
        diagTouchAtMs = System.currentTimeMillis()
    }

    fun getCompatJpegFrame(): ByteArray? {
        lastCompatFrameRequestMs = System.currentTimeMillis()
        return latestCompatJpeg
    }

    /**
     * 独立副屏在手机锁屏唤醒恢复后轻推编码器刷新关键帧，避免车机解码器停留在黑屏尾帧。
     */
    fun nudgeVirtualDisplayKeyFrame() {
        if (!isCasting || !isVirtualMode) return
        runCatching {
            videoSource?.adaptOutputFormat(currentWidth, currentHeight, currentFps.coerceIn(24, 60))
        }
        sessions.values.forEach { session ->
            runCatching { applySenderEncodingParams(session.videoSender) }
        }
    }

    fun requestKeyFrame(clientId: String, serverIp: String? = null, remoteIp: String? = null) {
        if (!isCasting) return
        val session = sessions[clientId]
        val iceState = session?.pc?.iceConnectionState()
        val pcState = session?.pc?.connectionState()
        LogBook.i(
            "RTC",
            "KeyFrame/IDR recovery requested by $clientId (ice=$iceState, pc=$pcState, localCands=${session?.localCandCount ?: 0}, remoteCands=${session?.remoteCandCount ?: 0})"
        )
        if (session == null) {
            createOffer(clientId, serverIp, remoteIp)
            return
        }
        val effectiveServerIp = serverIp ?: session.serverIp
        val effectiveRemoteIp = remoteIp ?: session.remoteIp
        val ageMs = System.currentTimeMillis() - session.createdAtMs
        // 关键保护：ICE 仍在握手中（NEW/CHECKING）且未满 8.5 秒时，绝不提前关闭重建 PeerConnection，避免掐断正在收敛的 UDP / ICE-TCP 握手！
        if ((iceState == PeerConnection.IceConnectionState.NEW ||
                iceState == PeerConnection.IceConnectionState.CHECKING) &&
            ageMs < 8500L
        ) {
            LogBook.i("RTC", "ICE handshake still in progress (${ageMs}ms, sid=${session.sessionId}), skipping premature offer reset")
            return
        }
        val isBroken =
            pcState == PeerConnection.PeerConnectionState.FAILED ||
                pcState == PeerConnection.PeerConnectionState.CLOSED ||
                pcState == PeerConnection.PeerConnectionState.DISCONNECTED ||
                iceState == PeerConnection.IceConnectionState.FAILED ||
                iceState == PeerConnection.IceConnectionState.CLOSED ||
                iceState == PeerConnection.IceConnectionState.DISCONNECTED
        if (isBroken) {
            createOffer(clientId, effectiveServerIp, effectiveRemoteIp)
            return
        }
        session.recoveryAttempts += 1
        applySenderEncodingParams(session.videoSender)
        // 若 ICE 已连通但首帧卡住，首次先轻推编码器刷关键帧，避免过早重建 PeerConnection 打断正在收敛的解码器
        if ((iceState == PeerConnection.IceConnectionState.CONNECTED ||
                iceState == PeerConnection.IceConnectionState.COMPLETED) &&
            session.recoveryAttempts == 1
        ) {
            runCatching {
                videoSource?.adaptOutputFormat(currentWidth, currentHeight, currentFps.coerceIn(24, 60))
            }
            return
        }
        createOffer(clientId, effectiveServerIp, effectiveRemoteIp)
    }

    private fun maybeCaptureCompatJpeg(frame: VideoFrame) {
        val now = System.currentTimeMillis()
        if (now - lastCompatFrameRequestMs > 3500L) return
        if (now - lastCompatCaptureMs < 65L) return
        lastCompatCaptureMs = now

        val i420 = runCatching { frame.buffer.toI420() }.getOrNull() ?: return
        try {
            val w = i420.width
            val h = i420.height
            if (w <= 0 || h <= 0) return
            val nv21 = i420ToNv21(i420)
            val baos = ByteArrayOutputStream(32 * 1024)
            val yuv = YuvImage(nv21, ImageFormat.NV21, w, h, null)
            if (yuv.compressToJpeg(Rect(0, 0, w, h), 72, baos)) {
                latestCompatJpeg = baos.toByteArray()
            }
        } catch (_: Throwable) {
            // ignore transient frame error
        } finally {
            i420.release()
        }
    }

    private fun i420ToNv21(i420: VideoFrame.I420Buffer): ByteArray {
        val width = i420.width
        val height = i420.height
        val ySize = width * height
        val uvHeight = height / 2
        val uvWidth = width / 2
        val out = ByteArray(ySize + ySize / 2)

        val yBuf = i420.dataY
        val yStride = i420.strideY
        var dst = 0
        for (row in 0 until height) {
            yBuf.position(row * yStride)
            yBuf.get(out, dst, width)
            dst += width
        }

        val uBuf = i420.dataU
        val vBuf = i420.dataV
        val uStride = i420.strideU
        val vStride = i420.strideV
        for (row in 0 until uvHeight) {
            val uRowOff = row * uStride
            val vRowOff = row * vStride
            for (col in 0 until uvWidth) {
                out[dst++] = vBuf.get(vRowOff + col)
                out[dst++] = uBuf.get(uRowOff + col)
            }
        }
        return out
    }

    /**
     * 投屏期间响应手机横竖屏切换、车机视口自适应或画质/帧率实时切换：动态调整采集与编码输出参数，无需断流重连。
     * 注意：独立虚拟副屏模式必须保留用户设定的 `currentVirtualDpi`（默认 200 DPI），严禁误刷成手机主屏的 480+ DPI！
     */
    fun updateOrientation(rawWidth: Int, rawHeight: Int, fps: Int, dpiOverride: Int? = null) {
        synchronized(captureLock) {
            if (!isCasting) return
            val newW = align16(rawWidth)
            val newH = align16(rawHeight)
            val safeFps = fps.coerceIn(24, 60)
            val targetVirtualDpi = (dpiOverride ?: currentVirtualDpi).coerceIn(140, 420)
            val dpiChanged = isVirtualMode && dpiOverride != null && targetVirtualDpi != currentVirtualDpi
            if (newW == currentWidth && newH == currentHeight && safeFps == currentFps && !dpiChanged) return

            runCatching {
                if (newW != currentWidth || newH != currentHeight || dpiChanged) {
                    surfaceHelper?.setTextureSize(newW, newH)
                    if (isVirtualMode) {
                        currentVirtualDpi = targetVirtualDpi
                        ShizukuManager.resizeVirtualDisplay(newW, newH, targetVirtualDpi)
                    } else {
                        val mirrorDpi = context.resources.displayMetrics.densityDpi.coerceAtLeast(160)
                        virtualDisplay?.resize(newW, newH, mirrorDpi)
                    }
                }
                videoSource?.adaptOutputFormat(newW, newH, safeFps)
                currentWidth = newW
                currentHeight = newH
                currentFps = safeFps
                sessions.values.forEach { applySenderEncodingParams(it.videoSender) }
            }
        }
    }

    /**
     * 按单一事实来源「音频输出路由（car / phone）」动态启停系统音频采集：
     * - 切回 phone（手机/车载蓝牙）时立即停止一切采集（包括 REMOTE_SUBMIX 与 AudioPlaybackCapture），声音秒回手机/蓝牙；
     * - 切到 car（车机网页出声）时：无论独立副屏还是主屏镜像，均优先使用 UID 2000 REMOTE_SUBMIX 独占采集
     *   （系统级自动静音手机外放，零回音无双响），仅在 UID 2000 未就绪时兜底 MediaProjection AudioPlaybackCapture。
     */
    @Synchronized
    fun setClientWantsAudio(want: Boolean) {
        clientWantsAudio = want
        if (!isCasting || isSyntheticMode) return
        if (want) {
            if (activeAudioCapturing || audioRunning) return
            if (ShizukuManager.isReady()) {
                startShellAudioCapture()
            } else if (!isVirtualMode) {
                mediaProjection?.let { startSystemAudioCapture(it) }
            }
        } else {
            if (activeAudioCapturing || audioRunning || shellAudioPfd != null || audioRecord != null) {
                stopAudioCaptureOnly()
                onAudioStateChanged(false)
                LogBook.i("AUDIO", "Released audio capture (returned to phone/BT)")
            }
        }
    }

    @Synchronized
    private fun stopAudioCaptureOnly() {
        audioRunning = false
        activeAudioCapturing = false
        val hadShell = shellAudioPfd != null
        runCatching { shellAudioPfd?.close() }
        shellAudioPfd = null
        if (hadShell) {
            ShizukuManager.stopAudioStream()
        }
        runCatching { audioRecord?.stop() }
        runCatching { audioRecord?.release() }
        audioRecord = null
        audioThread = null
    }

    private fun startShellAudioCapture() {
        if (!ShizukuManager.isReady()) {
            LogBook.w("AUDIO", "UID 2000 daemon not ready, cannot start REMOTE_SUBMIX audio")
            return
        }
        stopAudioCaptureOnly()
        audioRunning = true

        val thread = Thread({
            var pfd: ParcelFileDescriptor? = null
            var opened = false
            try {
                var pipeRead = ShizukuManager.openAudioStream()
                if (pipeRead == null && audioRunning && isCasting && clientWantsAudio) {
                    // 偶发音频策略切换冲突时短暂退避重试一次，避免车机无声
                    runCatching { Thread.sleep(220L) }
                    if (audioRunning && isCasting && clientWantsAudio) {
                        pipeRead = ShizukuManager.openAudioStream()
                    }
                }
                if (pipeRead == null) {
                    val detail = ShizukuManager.getLastBridgeError()
                    LogBook.w("AUDIO", "UID 2000 Binder audio pipe failed: $detail")
                    activeAudioCapturing = false
                    audioRunning = false
                    // 主屏镜像模式下若 UID 2000 管道被 ROM 拒绝，自动平滑降级 MediaProjection 系统内录
                    if (!isVirtualMode && isCasting && clientWantsAudio) {
                        mediaProjection?.let { proj ->
                            mainHandler.post {
                                if (isCasting && !isVirtualMode && clientWantsAudio && !activeAudioCapturing) {
                                    startSystemAudioCapture(proj)
                                }
                            }
                        }
                    }
                    onAudioStateChanged(false)
                    return@Thread
                }
                if (!audioRunning || !clientWantsAudio || !isCasting) {
                    runCatching { pipeRead.close() }
                    ShizukuManager.stopAudioStream()
                    return@Thread
                }
                opened = true
                pfd = pipeRead
                shellAudioPfd = pipeRead
                activeAudioCapturing = true
                onAudioStateChanged(true)
                LogBook.i("AUDIO", "UID 2000 REMOTE_SUBMIX Binder audio pipe active (48kHz stereo -> IMA-ADPCM)")

                val ins = ParcelFileDescriptor.AutoCloseInputStream(pipeRead)
                val chunk = ByteArray(3840) // 20ms stereo Int16LE
                while (audioRunning && shellAudioPfd === pipeRead) {
                    var offset = 0
                    while (offset < chunk.size && audioRunning) {
                        val n = ins.read(chunk, offset, chunk.size - offset)
                        if (n <= 0) {
                            offset = -1
                            break
                        }
                        offset += n
                    }
                    if (offset < 0) break
                    val packet = AudioAdpcmCodec.encodeStereoInt16Le(chunk, offset)
                    if (packet.isNotEmpty()) onAudioPcm(packet)
                }
            } catch (t: Throwable) {
                if (audioRunning) {
                    LogBook.w("AUDIO", "UID 2000 audio pipe ended: ${t.javaClass.simpleName}: ${t.message}")
                }
            } finally {
                val ownedPipe = opened && pfd != null && shellAudioPfd === pfd
                if (ownedPipe) {
                    shellAudioPfd = null
                    activeAudioCapturing = false
                    ShizukuManager.stopAudioStream()
                    onAudioStateChanged(false)
                }
                runCatching { pfd?.close() }
            }
        }, "CarCastShellAudio")
        thread.isDaemon = true
        thread.start()
        audioThread = thread
    }

    private fun startSystemAudioCapture(projection: MediaProjection) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        val hasPerm = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        if (!hasPerm) {
            LogBook.w("AUDIO", "Missing RECORD_AUDIO permission for AudioPlaybackCapture")
            return
        }

        runCatching {
            val captureConfig = AudioPlaybackCaptureConfiguration.Builder(projection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build()

            val sampleRate = 48000
            val channelMask = AudioFormat.CHANNEL_IN_STEREO
            val encoding = AudioFormat.ENCODING_PCM_16BIT
            val minBuf = AudioRecord.getMinBufferSize(sampleRate, channelMask, encoding).coerceAtLeast(3840)

            val record = AudioRecord.Builder()
                .setAudioFormat(
                    AudioFormat.Builder()
                        .setEncoding(encoding)
                        .setSampleRate(sampleRate)
                        .setChannelMask(channelMask)
                        .build()
                )
                .setBufferSizeInBytes(minBuf * 2)
                .setAudioPlaybackCaptureConfig(captureConfig)
                .build()

            if (record.state != AudioRecord.STATE_INITIALIZED) {
                record.release()
                LogBook.w("AUDIO", "AudioPlaybackCapture AudioRecord failed to initialize")
                return
            }

            audioRecord = record
            audioRunning = true
            activeAudioCapturing = true
            record.startRecording()
            onAudioStateChanged(true)
            LogBook.i("AUDIO", "MediaProjection AudioPlaybackCapture active (48kHz stereo)")

            // 每 20ms 采集 3840B 立体声 PCM 并实时 4:1 IMA-ADPCM 压缩为 971B（省 75% 带宽）
            val chunkSize = 3840
            val thread = Thread({
                val buf = ByteArray(chunkSize)
                while (audioRunning) {
                    val read = record.read(buf, 0, buf.size)
                    if (read > 0) {
                        val packet = AudioAdpcmCodec.encodeStereoInt16Le(buf, read)
                        if (packet.isNotEmpty()) onAudioPcm(packet)
                    } else if (read < 0) {
                        break
                    }
                }
            }, "CarCastAudioCapture")
            thread.isDaemon = true
            thread.start()
            audioThread = thread
        }.onFailure { err ->
            LogBook.w("AUDIO", "AudioPlaybackCapture failed: ${err.javaClass.simpleName}: ${err.message}")
        }
    }

    fun createOffer(clientId: String, serverIp: String? = null, remoteIp: String? = null) {
        val pcf = factory ?: return
        val vTrack = videoTrack ?: return
        closeSession(clientId)

        val sid = sessionCounter.getAndIncrement()
        val rtcConfig = PeerConnection.RTCConfiguration(emptyList()).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            tcpCandidatePolicy = PeerConnection.TcpCandidatePolicy.ENABLED
            continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
        }

        val pc = pcf.createPeerConnection(rtcConfig, object : PeerConnection.Observer {
            override fun onIceCandidate(candidate: IceCandidate) {
                emitCandidate(clientId, sid, candidate, serverIp)
            }
            override fun onSignalingChange(newState: PeerConnection.SignalingState?) = Unit
            override fun onIceConnectionChange(newState: PeerConnection.IceConnectionState?) {
                val sess = sessions[clientId]?.takeIf { it.sessionId == sid }
                LogBook.i(
                    "RTC",
                    "ICE state=$newState sid=$sid (serverIp=${serverIp ?: "-"}, remoteIp=${remoteIp ?: "-"}, localCands=${sess?.localCandCount ?: 0}, remoteCands=${sess?.remoteCandCount ?: 0})"
                )
            }
            override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
            override fun onIceGatheringChange(newState: PeerConnection.IceGatheringState?) {
                if (newState == PeerConnection.IceGatheringState.COMPLETE) {
                    sessions[clientId]?.takeIf { it.sessionId == sid && !it.loggedCandSummary }?.let { sess ->
                        sess.loggedCandSummary = true
                        val locals = synchronized(sess) { sess.localCandSummaries.joinToString(", ") }
                        LogBook.i("RTC", "Local ICE gathered sid=$sid: [$locals]")
                    }
                }
            }
            override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>?) = Unit
            override fun onAddStream(stream: MediaStream?) = Unit
            override fun onRemoveStream(stream: MediaStream?) = Unit
            override fun onDataChannel(dc: DataChannel?) = Unit
            override fun onRenegotiationNeeded() = Unit
            override fun onAddTrack(receiver: RtpReceiver?, streams: Array<out MediaStream>?) = Unit
        }) ?: return

        val videoSender = pc.addTrack(vTrack, listOf("carcast_stream"))
        applySenderEncodingParams(videoSender)

        val dcInit = DataChannel.Init().apply { ordered = true }
        val dc = pc.createDataChannel("control", dcInit)
        dc.registerObserver(object : DataChannel.Observer {
            override fun onBufferedAmountChange(previousAmount: Long) = Unit
            override fun onStateChange() = Unit
            override fun onMessage(buffer: DataChannel.Buffer) {
                if (buffer.binary) return
                val bytes = ByteArray(buffer.data.remaining())
                buffer.data.get(bytes)
                val text = String(bytes, Charsets.UTF_8)
                runCatching { json.decodeFromString<ControlPayload>(text) }
                    .onSuccess { onControlPayload(it) }
            }
        })

        val session = PeerSession(clientId, sid, pc, videoSender, dc, serverIp = serverIp, remoteIp = remoteIp)
        sessions[clientId] = session

        val constraints = MediaConstraints().apply {
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "false"))
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveVideo", "false"))
        }

        val maxKbps = targetMaxBitrateKbps()
        pc.createOffer(object : SdpObserver {
            override fun onCreateSuccess(desc: SessionDescription) {
                val optimizedSdp = NetworkUtils.optimizeVideoSdp(
                    sdp = desc.description,
                    minBitrateKbps = 3000,
                    startBitrateKbps = (maxKbps * 0.75).toInt().coerceAtLeast(5500),
                    maxBitrateKbps = maxKbps
                )
                val optimizedDesc = SessionDescription(desc.type, optimizedSdp)
                pc.setLocalDescription(object : SdpObserver {
                    override fun onSetSuccess() {
                        val payload = """{"type":"rtc_offer","sessionId":$sid,"sdp":{"type":"${optimizedDesc.type.canonicalForm()}","sdp":${jsonString(optimizedDesc.description)}}}"""
                        onSendJson(clientId, payload)
                    }
                    override fun onCreateSuccess(p0: SessionDescription?) = Unit
                    override fun onCreateFailure(p0: String?) = Unit
                    override fun onSetFailure(p0: String?) {
                        LogBook.w("RTC", "setLocalDescription failed sid=$sid: $p0")
                    }
                }, optimizedDesc)
            }
            override fun onSetSuccess() = Unit
            override fun onCreateFailure(error: String?) {
                LogBook.w("RTC", "createOffer failed sid=$sid: $error")
            }
            override fun onSetFailure(error: String?) = Unit
        }, constraints)
    }

    fun applyAnswer(clientId: String, sessionId: Int, sdpType: String, sdp: String) {
        val session = sessions[clientId] ?: return
        if (session.sessionId != sessionId) return
        val effectiveSdp = if (!session.remoteIp.isNullOrBlank()) {
            NetworkUtils.patchMdnsInSdp(sdp, session.remoteIp)
        } else {
            sdp
        }
        val desc = SessionDescription(SessionDescription.Type.fromCanonicalForm(sdpType), effectiveSdp)
        session.pc.setRemoteDescription(object : SdpObserver {
            override fun onCreateSuccess(p0: SessionDescription?) = Unit
            override fun onSetSuccess() {
                val queued = synchronized(session) {
                    session.remoteDescSet = true
                    session.pendingRemoteCandidates.toList().also { session.pendingRemoteCandidates.clear() }
                }
                for (cand in queued) {
                    session.pc.addIceCandidate(cand)
                }
                if (queued.isNotEmpty()) {
                    LogBook.i("RTC", "Flushed ${queued.size} queued car ICE candidates after setRemoteDescription (sid=$sessionId)")
                }
                applySenderEncodingParams(session.videoSender)
            }
            override fun onCreateFailure(p0: String?) = Unit
            override fun onSetFailure(p0: String?) {
                LogBook.w("RTC", "setRemoteDescription(answer) failed sid=$sessionId: $p0")
            }
        }, desc)
    }

    private fun targetMaxBitrateKbps(): Int {
        val pixels = currentWidth.toLong() * currentHeight.toLong()
        return when {
            pixels >= 1_800_000L -> 12000
            pixels >= 1_200_000L -> 10000
            else -> 8000
        }
    }

    private fun applySenderEncodingParams(sender: RtpSender?) {
        if (sender == null) return
        runCatching {
            val params = sender.parameters ?: return
            params.degradationPreference = RtpParameters.DegradationPreference.MAINTAIN_FRAMERATE
            val maxBps = targetMaxBitrateKbps() * 1000
            val minBps = 2_500_000
            params.encodings?.forEach { enc ->
                enc.active = true
                enc.maxBitrateBps = maxBps
                enc.minBitrateBps = minBps
                enc.maxFramerate = currentFps.coerceIn(24, 60)
                enc.scaleResolutionDownBy = 1.0
            }
            sender.parameters = params
        }
    }

    fun addRemoteCandidate(
        clientId: String,
        sessionId: Int,
        candidate: String,
        sdpMid: String?,
        sdpMLineIndex: Int,
        remoteIpOverride: String? = null
    ) {
        val session = sessions[clientId] ?: return
        if (session.sessionId != sessionId) return
        val mid = sdpMid ?: "0"
        val toAdd = ArrayList<IceCandidate>(2)
        toAdd += IceCandidate(mid, sdpMLineIndex, candidate)

        // 车机 Chromium/TBS 浏览器常将本机 IP 隐藏为 xxxx.local mDNS 候选，
        // 热点/双网卡下 Android libwebrtc 往往无法解析车机 .local，此处直接补发车机真实 IPv4 候选保证秒连！
        val remoteIp = remoteIpOverride ?: session.remoteIp
        if (!remoteIp.isNullOrBlank()) {
            val patched = NetworkUtils.patchMdnsCandidate(candidate, remoteIp)
            if (patched != null) {
                toAdd += IceCandidate(mid, sdpMLineIndex, patched)
                if (!session.patchedRemoteMdns) {
                    session.patchedRemoteMdns = true
                    LogBook.i("RTC", "Patched car mDNS ICE candidate -> $remoteIp (sid=$sessionId)")
                }
            }
        }

        // 关键时序保护：车机浏览器在 await setLocalDescription(answer) 期间会先于 rtc_answer 发送 rtc_ice！
        // 若此时 setRemoteDescription 尚未完成，必须暂存进队列并在 onSetSuccess 后一次性 flush，否则 libwebrtc C++ 层会直接丢弃该候选！
        val applyNow = synchronized(session) {
            session.remoteCandCount += toAdd.size
            for (c in toAdd) {
                if (session.remoteCandSummaries.size < 6) {
                    NetworkUtils.summarizeCandidate(c.sdp)?.let { session.remoteCandSummaries += it }
                }
            }
            if (!session.remoteDescSet) {
                session.pendingRemoteCandidates += toAdd
                false
            } else {
                true
            }
        }
        if (applyNow) {
            for (c in toAdd) {
                session.pc.addIceCandidate(c)
            }
        }
    }

    fun closeSession(clientId: String) {
        sessions.remove(clientId)?.let {
            runCatching { it.dc?.close() }
            runCatching { it.pc.close() }
        }
    }

    fun stopCapture() {
        synchronized(captureLock) {
        val wasVirtual = isVirtualMode
        isCasting = false
        isVirtualMode = false
        isSyntheticMode = false
        syntheticRunning = false
        syntheticThread = null
        latestCompatJpeg = null
        activeDisplayId = 0
        activeAudioCapturing = false

        if (wasVirtual) {
            ShizukuManager.releaseVirtualDisplay()
        }

        stopAudioCaptureOnly()

        for (clientId in sessions.keys.toList()) {
            sessions.remove(clientId)?.let {
                onSendJson(clientId, """{"type":"rtc_closed","sessionId":${it.sessionId},"reason":"stopped"}""")
                runCatching { it.dc?.close() }
                runCatching { it.pc.close() }
            }
        }

        runCatching { surfaceHelper?.stopListening() }
        runCatching { virtualDisplay?.release() }
        virtualDisplay = null
        runCatching { virtualSurface?.release() }
        virtualSurface = null
        runCatching { surfaceHelper?.dispose() }
        surfaceHelper = null

        runCatching { videoTrack?.dispose() }
        videoTrack = null
        runCatching { videoSource?.capturerObserver?.onCapturerStopped() }
        runCatching { videoSource?.dispose() }
        videoSource = null
        runCatching { factory?.dispose() }
        factory = null
        runCatching { eglBase?.release() }
        eglBase = null

        val proj = mediaProjection
        val cb = projectionCallback
        mediaProjection = null
        projectionCallback = null
        if (proj != null) {
            if (cb != null) runCatching { proj.unregisterCallback(cb) }
            runCatching { proj.stop() }
        }
        }
    }

    private fun emitCandidate(clientId: String, sid: Int, candidate: IceCandidate, preferredServerIp: String? = null) {
        val mid = candidate.sdpMid ?: "0"
        val host = NetworkUtils.extractCandidateHost(candidate.sdp)
        val lanIps = linkedSetOf<String>().apply {
            if (NetworkUtils.isPlainIpv4(preferredServerIp)) add(preferredServerIp!!)
            addAll(NetworkUtils.localIPv4Addresses())
        }

        // 剔除回环、链路本地 IPv6 (fe80:) 以及不属于局域网/热点网卡的 5G 蜂窝网候选，防止车机向不可达公网/内网蜂窝地址盲目发 STUN 拖垮连接
        if (!host.isNullOrBlank()) {
            val lowHost = host.lowercase()
            if (lowHost.startsWith("127.") || lowHost == "::1" || lowHost.startsWith("fe80:")) {
                return
            }
            if (lanIps.isNotEmpty()) {
                if (NetworkUtils.isPlainIpv4(host) && host !in lanIps) {
                    return
                }
                if (host.contains(':') && NetworkUtils.isPlainIpv4(preferredServerIp)) {
                    return
                }
            }
        }

        val session = sessions[clientId]?.takeIf { it.sessionId == sid }
        session?.let { sess ->
            sess.localCandCount += 1
            synchronized(sess) {
                if (sess.localCandSummaries.size < 8) {
                    NetworkUtils.summarizeCandidate(candidate.sdp)?.let { sess.localCandSummaries += it }
                }
            }
        }

        val base = """{"type":"rtc_ice","sessionId":$sid,"candidate":{"candidate":${jsonString(candidate.sdp)},"sdpMid":${jsonString(mid)},"sdpMLineIndex":${candidate.sdpMLineIndex}}}"""
        onSendJson(clientId, base)

        // 双网卡/热点场景下，将 mDNS .local 候选按「当前接入网卡 IP 优先 + 全部本机局域网 IPv4」依次补发
        for (lanIP in lanIps) {
            val patched = NetworkUtils.patchMdnsCandidate(candidate.sdp, lanIP) ?: continue
            val patchedMsg = """{"type":"rtc_ice","sessionId":$sid,"candidate":{"candidate":${jsonString(patched)},"sdpMid":${jsonString(mid)},"sdpMLineIndex":${candidate.sdpMLineIndex}}}"""
            onSendJson(clientId, patchedMsg)
        }
    }

    private fun jsonString(raw: String): String {
        val sb = StringBuilder("\"")
        for (ch in raw) {
            when (ch) {
                '\\' -> sb.append("\\\\")
                '"' -> sb.append("\\\"")
                '\n' -> sb.append("\\n")
                '\r' -> sb.append("\\r")
                '\t' -> sb.append("\\t")
                else -> sb.append(ch)
            }
        }
        sb.append('"')
        return sb.toString()
    }
}
