package com.carcast.rtc

import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioPlaybackCaptureConfiguration
import android.media.AudioRecord
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import com.carcast.model.ControlPayload
import com.carcast.util.NetworkUtils
import kotlinx.serialization.json.Json
import org.webrtc.AudioTrack
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStream
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpReceiver
import org.webrtc.ScreenCapturerAndroid
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoSource
import org.webrtc.VideoTrack
import org.webrtc.audio.JavaAudioDeviceModule
import java.nio.ByteBuffer
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicInteger

class AndroidScreenRtcEngine(
    private val context: Context,
    private val onSendJson: (clientId: String, jsonText: String) -> Unit,
    private val onControlPayload: (ControlPayload) -> Unit
) {
    private val json = Json { ignoreUnknownKeys = true }
    private val eglBase: EglBase = EglBase.create()
    private val sessionCounter = AtomicInteger(1)

    private var factory: PeerConnectionFactory? = null
    private var videoCapturer: ScreenCapturerAndroid? = null
    private var surfaceHelper: SurfaceTextureHelper? = null
    private var videoSource: VideoSource? = null
    private var videoTrack: VideoTrack? = null
    private var audioTrack: AudioTrack? = null
    private var mediaProjection: MediaProjection? = null

    @Volatile
    var isCasting: Boolean = false
        private set

    private data class PeerSession(
        val clientId: String,
        val sessionId: Int,
        val pc: PeerConnection,
        var dc: DataChannel? = null
    )

    private val sessions = ConcurrentHashMap<String, PeerSession>()

    fun startCapture(
        resultCode: Int,
        permissionData: Intent,
        width: Int,
        height: Int,
        fps: Int,
        captureAudio: Boolean
    ) {
        stopCapture()

        PeerConnectionFactory.initialize(
            PeerConnectionFactory.InitializationOptions.builder(context)
                .setEnableInternalTracer(false)
                .createInitializationOptions()
        )

        val mpManager = context.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val projection = mpManager.getMediaProjection(resultCode, permissionData)
        mediaProjection = projection

        val audioModuleBuilder = JavaAudioDeviceModule.builder(context)
            .setUseHardwareAcousticEchoCanceler(false)
            .setUseHardwareNoiseSuppressor(false)

        if (captureAudio && Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            val captureConfig = AudioPlaybackCaptureConfiguration.Builder(projection)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA)
                .addMatchingUsage(AudioAttributes.USAGE_GAME)
                .addMatchingUsage(AudioAttributes.USAGE_UNKNOWN)
                .build()
            audioModuleBuilder.setAudioAttributes(
                AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build()
            )
            // 验证系统内录配置可创建 AudioRecord；由 JavaAudioDeviceModule 接管推流音轨
            runCatching {
                val fmt = AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(48000)
                    .setChannelMask(AudioFormat.CHANNEL_IN_STEREO)
                    .build()
                AudioRecord.Builder()
                    .setAudioFormat(fmt)
                    .setAudioPlaybackCaptureConfig(captureConfig)
                    .build()
                    .release()
            }
        }

        val audioModule = audioModuleBuilder.createAudioDeviceModule()
        val encoderFactory = DefaultVideoEncoderFactory(eglBase.eglBaseContext, true, true)
        val decoderFactory = DefaultVideoDecoderFactory(eglBase.eglBaseContext)

        val pcf = PeerConnectionFactory.builder()
            .setAudioDeviceModule(audioModule)
            .setVideoEncoderFactory(encoderFactory)
            .setVideoDecoderFactory(decoderFactory)
            .createPeerConnectionFactory()
        factory = pcf

        val helper = SurfaceTextureHelper.create("CarCastCaptureThread", eglBase.eglBaseContext)
        surfaceHelper = helper

        val vSource = pcf.createVideoSource(true)
        videoSource = vSource

        val capturer = ScreenCapturerAndroid(permissionData, object : MediaProjection.Callback() {
            override fun onStop() {
                stopCapture()
            }
        })
        capturer.initialize(helper, context, vSource.capturerObserver)
        capturer.startCapture(width, height, fps)
        videoCapturer = capturer

        videoTrack = pcf.createVideoTrack("carcast_video_0", vSource).apply { setEnabled(true) }

        if (captureAudio) {
            val aSource = pcf.createAudioSource(MediaConstraints())
            audioTrack = pcf.createAudioTrack("carcast_audio_0", aSource).apply { setEnabled(true) }
        }

        isCasting = true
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

        pc.addTrack(vTrack, listOf("carcast_stream"))
        audioTrack?.let { pc.addTrack(it, listOf("carcast_stream")) }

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

        session = PeerSession(clientId, sid, pc, dc)
        sessions[clientId] = session

        val constraints = MediaConstraints().apply {
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveAudio", "false"))
            mandatory.add(MediaConstraints.KeyValuePair("OfferToReceiveVideo", "false"))
        }

        pc.createOffer(object : SdpObserver {
            override fun onCreateSuccess(desc: SessionDescription) {
                pc.setLocalDescription(object : SdpObserver {
                    override fun onSetSuccess() {
                        val payload = """{"type":"rtc_offer","sessionId":$sid,"sdp":{"type":"${desc.type.canonicalForm()}","sdp":${jsonString(desc.description)}}}"""
                        onSendJson(clientId, payload)
                    }
                    override fun onCreateSuccess(p0: SessionDescription?) = Unit
                    override fun onCreateFailure(p0: String?) = Unit
                    override fun onSetFailure(p0: String?) = Unit
                }, desc)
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
            override fun onSetSuccess() = Unit
            override fun onCreateFailure(p0: String?) = Unit
            override fun onSetFailure(p0: String?) = Unit
        }, desc)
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
        isCasting = false
        for (clientId in sessions.keys.toList()) {
            sessions.remove(clientId)?.let {
                onSendJson(clientId, """{"type":"rtc_closed","sessionId":${it.sessionId},"reason":"stopped"}""")
                runCatching { it.dc?.close() }
                runCatching { it.pc.close() }
            }
        }
        runCatching { videoCapturer?.stopCapture() }
        runCatching { videoCapturer?.dispose() }
        videoCapturer = null
        runCatching { surfaceHelper?.dispose() }
        surfaceHelper = null
        runCatching { videoTrack?.dispose() }
        videoTrack = null
        runCatching { audioTrack?.dispose() }
        audioTrack = null
        runCatching { videoSource?.dispose() }
        videoSource = null
        runCatching { factory?.dispose() }
        factory = null
        runCatching { mediaProjection?.stop() }
        mediaProjection = null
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
