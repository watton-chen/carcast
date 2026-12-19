package com.carcast.rtc

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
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
import android.view.Surface
import androidx.core.content.ContextCompat
import com.carcast.model.ControlPayload
import com.carcast.shizuku.ShizukuManager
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
import org.webrtc.VideoSource
import org.webrtc.VideoTrack
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

class AndroidScreenRtcEngine(
    private val context: Context,
    private val onSendJson: (clientId: String, jsonText: String) -> Unit,
    private val onAudioPcm: (ByteArray) -> Unit,
    private val onControlPayload: (ControlPayload) -> Unit,
    private val onCaptureStopped: (reason: String?) -> Unit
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
    private var audioRunning = false

    @Volatile
    var isCasting: Boolean = false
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

    private data class PeerSession(
        val clientId: String,
        val sessionId: Int,
        val pc: PeerConnection,
        var videoSender: RtpSender? = null,
        var dc: DataChannel? = null
    )

    private val sessions = ConcurrentHashMap<String, PeerSession>()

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

        val encoderFactory = DefaultVideoEncoderFactory(egl.eglBaseContext, true, true)
        val decoderFactory = DefaultVideoDecoderFactory(egl.eglBaseContext)
        val pcf = PeerConnectionFactory.builder()
            .setVideoEncoderFactory(encoderFactory)
            .setVideoDecoderFactory(decoderFactory)
            .createPeerConnectionFactory()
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
            }
        }

        videoTrack = pcf.createVideoTrack("carcast_video_0", vSource).apply { setEnabled(true) }

        // 可选：复用同一个 MediaProjection 采集系统音频（48kHz 立体声 Int16LE PCM → /ws 推送）
        activeAudioCapturing = false
        if (captureAudio) {
            startSystemAudioCapture(projection)
        }

        isCasting = true
        isVirtualMode = false
        activeDisplayId = 0
        currentWidth = width
        currentHeight = height
        currentFps = safeFps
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
            throw IllegalStateException("Shizuku 服务未就绪，请先激活并授权 Shizuku")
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

        val encoderFactory = DefaultVideoEncoderFactory(egl.eglBaseContext, true, true)
        val decoderFactory = DefaultVideoDecoderFactory(egl.eglBaseContext)
        val pcf = PeerConnectionFactory.builder()
            .setVideoEncoderFactory(encoderFactory)
            .setVideoDecoderFactory(decoderFactory)
            .createPeerConnectionFactory()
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

        val displayId = ShizukuManager.createVirtualDisplay(
            name = "CarCastVirtualCar",
            width = width,
            height = height,
            dpi = dpi.coerceIn(140, 420),
            surface = surface
        )
        if (displayId <= 0) {
            val detail = ShizukuManager.getLastBridgeError()
            stopCapture()
            throw IllegalStateException("Shizuku 创建独立虚拟副屏失败 (displayId=$displayId)${if (detail.isNotBlank()) "：$detail" else ""}")
        }

        vSource.capturerObserver.onCapturerStarted(true)
        helper.startListening { frame ->
            if (isCasting) {
                vSource.capturerObserver.onFrameCaptured(frame)
            }
        }

        videoTrack = pcf.createVideoTrack("carcast_video_0", vSource).apply { setEnabled(true) }

        isCasting = true
        isVirtualMode = true
        activeDisplayId = displayId
        activeAudioCapturing = false
        currentWidth = width
        currentHeight = height
        currentFps = safeFps
        return displayId
    }

    /**
     * 投屏期间响应手机横竖屏切换或画质/帧率实时切换：动态调整采集与编码输出参数，无需断流重连。
     */
    fun updateOrientation(rawWidth: Int, rawHeight: Int, fps: Int) {
        if (!isCasting) return
        val newW = align16(rawWidth)
        val newH = align16(rawHeight)
        val safeFps = fps.coerceIn(24, 60)
        if (newW == currentWidth && newH == currentHeight && safeFps == currentFps) return

        val dpi = context.resources.displayMetrics.densityDpi.coerceAtLeast(160)
        runCatching {
            if (newW != currentWidth || newH != currentHeight) {
                surfaceHelper?.setTextureSize(newW, newH)
                if (isVirtualMode) {
                    ShizukuManager.resizeVirtualDisplay(newW, newH, dpi)
                } else {
                    virtualDisplay?.resize(newW, newH, dpi)
                }
            }
            videoSource?.adaptOutputFormat(newW, newH, safeFps)
            currentWidth = newW
            currentHeight = newH
            currentFps = safeFps
            sessions.values.forEach { applySenderEncodingParams(it.videoSender) }
        }
    }

    private fun startSystemAudioCapture(projection: MediaProjection) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return
        val hasPerm = ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        if (!hasPerm) return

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
                return
            }

            audioRecord = record
            audioRunning = true
            activeAudioCapturing = true
            record.startRecording()

            // 每 20ms 发送一帧 PCM：48000 * 0.02 * 2ch * 2bytes = 3840 bytes
            val chunkSize = 3840
            val thread = Thread({
                val buf = ByteArray(chunkSize)
                while (audioRunning) {
                    val read = record.read(buf, 0, buf.size)
                    if (read > 0) {
                        onAudioPcm(if (read == buf.size) buf.copyOf() else buf.copyOf(read))
                    } else if (read < 0) {
                        break
                    }
                }
            }, "CarCastAudioCapture")
            thread.isDaemon = true
            thread.start()
            audioThread = thread
        }
    }

    fun createOffer(clientId: String) {
        val pcf = factory ?: return
        val vTrack = videoTrack ?: return
        closeSession(clientId)

        val sid = sessionCounter.getAndIncrement()
        val rtcConfig = PeerConnection.RTCConfiguration(emptyList()).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
        }

        lateinit var session: PeerSession
        val pc = pcf.createPeerConnection(rtcConfig, object : PeerConnection.Observer {
            override fun onIceCandidate(candidate: IceCandidate) {
                emitCandidate(clientId, sid, candidate)
            }
            override fun onSignalingChange(newState: PeerConnection.SignalingState?) = Unit
            override fun onIceConnectionChange(newState: PeerConnection.IceConnectionState?) = Unit
            override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
            override fun onIceGatheringChange(newState: PeerConnection.IceGatheringState?) = Unit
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

        session = PeerSession(clientId, sid, pc, videoSender, dc)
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
                    override fun onSetFailure(p0: String?) = Unit
                }, optimizedDesc)
            }
            override fun onSetSuccess() = Unit
            override fun onCreateFailure(error: String?) = Unit
            override fun onSetFailure(error: String?) = Unit
        }, constraints)
    }

    fun applyAnswer(clientId: String, sessionId: Int, sdpType: String, sdp: String) {
        val session = sessions[clientId] ?: return
        if (session.sessionId != sessionId) return
        val desc = SessionDescription(SessionDescription.Type.fromCanonicalForm(sdpType), sdp)
        session.pc.setRemoteDescription(object : SdpObserver {
            override fun onCreateSuccess(p0: SessionDescription?) = Unit
            override fun onSetSuccess() {
                applySenderEncodingParams(session.videoSender)
            }
            override fun onCreateFailure(p0: String?) = Unit
            override fun onSetFailure(p0: String?) = Unit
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

    fun addRemoteCandidate(clientId: String, sessionId: Int, candidate: String, sdpMid: String?, sdpMLineIndex: Int) {
        val session = sessions[clientId] ?: return
        if (session.sessionId != sessionId) return
        session.pc.addIceCandidate(IceCandidate(sdpMid ?: "0", sdpMLineIndex, candidate))
    }

    fun closeSession(clientId: String) {
        sessions.remove(clientId)?.let {
            runCatching { it.dc?.close() }
            runCatching { it.pc.close() }
        }
    }

    fun stopCapture() {
        val wasVirtual = isVirtualMode
        isCasting = false
        isVirtualMode = false
        activeDisplayId = 0
        activeAudioCapturing = false

        if (wasVirtual) {
            ShizukuManager.releaseVirtualDisplay()
        }

        audioRunning = false
        runCatching { audioRecord?.stop() }
        runCatching { audioRecord?.release() }
        audioRecord = null
        audioThread = null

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

    private fun emitCandidate(clientId: String, sid: Int, candidate: IceCandidate) {
        val mid = candidate.sdpMid ?: "0"
        val base = """{"type":"rtc_ice","sessionId":$sid,"candidate":{"candidate":${jsonString(candidate.sdp)},"sdpMid":${jsonString(mid)},"sdpMLineIndex":${candidate.sdpMLineIndex}}}"""
        onSendJson(clientId, base)

        val lanIP = NetworkUtils.localIPv4Addresses().firstOrNull() ?: return
        val patched = NetworkUtils.patchMdnsCandidate(candidate.sdp, lanIP) ?: return
        val patchedMsg = """{"type":"rtc_ice","sessionId":$sid,"candidate":{"candidate":${jsonString(patched)},"sdpMid":${jsonString(mid)},"sdpMLineIndex":${candidate.sdpMLineIndex}}}"""
        onSendJson(clientId, patchedMsg)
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
