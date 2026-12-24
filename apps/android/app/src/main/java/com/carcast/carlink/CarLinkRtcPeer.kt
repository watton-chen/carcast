package com.carcast.carlink

import com.carcast.util.LogBook
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.floatOrNull
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import tel.schich.libdatachannel.DataChannel
import tel.schich.libdatachannel.DataChannelCallback
import tel.schich.libdatachannel.EncodedMediaTrack
import tel.schich.libdatachannel.GatheringState
import tel.schich.libdatachannel.LibDataChannel
import tel.schich.libdatachannel.PeerConnection
import tel.schich.libdatachannel.PeerConnectionConfiguration
import tel.schich.libdatachannel.PeerState
import java.io.Closeable
import java.security.SecureRandom
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * 基于 libdatachannel-java (NO_MEDIA=OFF) 的零转码 H.264 + Opus RED WebRTC 对端连接。
 * 彻底绕开 MediaCodec 二次编码与 JS WebSocket 音频抖动，还原 CarMode 3.7 级流畅度与零爆音音质。
 */
class CarLinkRtcPeer(
    val id: String,
    profileLevelIdHex: String,
    private val onTouch: (action: String, x: Float, y: Float) -> Unit,
    private val onMultiTouch: (actionCode: Int, x0: Float, y0: Float, x1: Float?, y1: Float?) -> Unit,
    private val onPliRequested: () -> Unit,
    private val onStateChanged: (connected: Boolean) -> Unit,
    private val onBrowserAudioState: (active: Boolean, muted: Boolean) -> Unit = { _, _ -> },
    private val onSoundRouteRequest: (browserAudio: Boolean) -> Unit = {},
) : Closeable {

    companion object {
        private val initLock = Any()
        @Volatile private var nativeReady: Boolean = false
        @Volatile private var nativeError: String? = null

        fun ensureNativeReady(): Pair<Boolean, String?> {
            if (nativeReady) return true to null
            synchronized(initLock) {
                if (nativeReady) return true to null
                return try {
                    LibDataChannel.initialize()
                    nativeReady = true
                    nativeError = null
                    LogBook.i("CARLINK-RTC", "libdatachannel-java initialized (media-enabled)")
                    true to null
                } catch (t: Throwable) {
                    nativeError = "${t.javaClass.simpleName}: ${t.message}"
                    LogBook.e("CARLINK-RTC", "libdatachannel-java unavailable: $nativeError")
                    false to nativeError
                }
            }
        }
    }

    private data class QueuedVideoUnit(
        val unit: AvcAccessUnitParser.ParsedUnit,
        val timestampNs: Long,
    )

    private val closed = AtomicBoolean(false)
    @Volatile var connected: Boolean = false
        private set
    @Volatile var browserAudioEnabled: Boolean = true
    @Volatile var redNegotiated: Boolean = false
        private set
    @Volatile private var needKeyFrame: Boolean = true

    private val videoSsrc = (SecureRandom().nextInt() and 0x7FFFFFFF).coerceAtLeast(1000)
    private val audioSsrc = ((videoSsrc + 17) and 0x7FFFFFFF).coerceAtLeast(2000)

    private val videoQueue = ArrayBlockingQueue<QueuedVideoUnit>(16)
    private val audioQueue = ArrayBlockingQueue<ByteArray>(24)
    private val gatheredLatch = CountDownLatch(1)

    private val peer: PeerConnection
    private val videoTrack: EncodedMediaTrack
    private val audioTrack: EncodedMediaTrack
    private val controlChannel: DataChannel

    private val pacer: RtpPacer
    private val h264Rtp: H264RtpPacketizer
    private val opusRtp: OpusRtpPacketizer

    private var videoBaseNs = 0L
    private var audioTimestamp48k = 0L
    private var lastVideoSrMs = 0L
    private var lastAudioSrMs = 0L
    private var sentFirstVideoLog = false
    private var sentFirstAudioLog = false
    private var pumpThread: Thread? = null

    init {
        val (ok, err) = ensureNativeReady()
        if (!ok) {
            throw IllegalStateException("手车互联底层 WebRTC 引擎未就绪：$err")
        }

        val cfg = PeerConnectionConfiguration.DEFAULT
            .withIceServers(emptyList())
            .withEnableIceTcp(true)
            .withForceMediaTransport(true)
            .withDisableAutoNegotiation(true)
            .withMtu(1280)
            .withMaxMessageSize(4096)

        peer = PeerConnection.createPeer(cfg)

        val videoSdp = buildString {
            append("m=video 9 UDP/TLS/RTP/SAVPF 96\r\n")
            append("a=mid:video\r\n")
            append("a=sendonly\r\n")
            append("a=rtcp-mux\r\n")
            append("a=rtpmap:96 H264/90000\r\n")
            append("a=fmtp:96 packetization-mode=1;profile-level-id=$profileLevelIdHex;level-asymmetry-allowed=1\r\n")
            append("a=rtcp-fb:96 nack\r\n")
            append("a=rtcp-fb:96 nack pli\r\n")
            append("a=ssrc:$videoSsrc cname:jycast-carlink\r\n")
            append("a=ssrc:$videoSsrc msid:jycast-carlink screen\r\n")
        }
        val audioSdp = buildString {
            append("m=audio 9 UDP/TLS/RTP/SAVPF 112 111\r\n")
            append("a=mid:audio\r\n")
            append("a=sendonly\r\n")
            append("a=rtcp-mux\r\n")
            append("a=rtpmap:112 red/48000/2\r\n")
            append("a=fmtp:112 111/111\r\n")
            append("a=rtpmap:111 opus/48000/2\r\n")
            append("a=fmtp:111 minptime=10;stereo=1;sprop-stereo=1;useinbandfec=1\r\n")
            append("a=ssrc:$audioSsrc cname:jycast-carlink\r\n")
            append("a=ssrc:$audioSsrc msid:jycast-carlink sound\r\n")
        }

        videoTrack = EncodedMediaTrack(peer, videoSdp)
        audioTrack = EncodedMediaTrack(peer, audioSdp)
        controlChannel = peer.createDataChannel("control")

        pacer = RtpPacer(sink = { pkt -> videoTrack.send(pkt) })
        h264Rtp = H264RtpPacketizer(
            ssrc = videoSsrc,
            sink = object : H264RtpPacketizer.Sink {
                override fun send(packet: ByteArray) {
                    pacer.offer(packet)
                }

                override fun onPliRequested() {
                    needKeyFrame = true
                    onPliRequested.invoke()
                }
            },
        )
        opusRtp = OpusRtpPacketizer(
            ssrc = audioSsrc,
            sink = { pkt -> audioTrack.send(pkt) },
        )

        peer.onGatheringStateChange.register { _, state ->
            if (state == GatheringState.RTC_GATHERING_COMPLETE) {
                gatheredLatch.countDown()
            }
        }
        peer.onStateChange.register { _, state ->
            val nowConnected = state == PeerState.RTC_CONNECTED
            if (nowConnected != connected) {
                connected = nowConnected
                if (nowConnected) {
                    needKeyFrame = true
                    onPliRequested.invoke()
                }
                onStateChanged(nowConnected)
            }
            LogBook.i("CARLINK-RTC", "Peer $id state=$state")
        }

        controlChannel.onMessage.register(
            DataChannelCallback.Message.handleText { _, text ->
                handleControlText(text)
            },
        )
    }

    fun createOfferSdp(gatherTimeoutMs: Long = 1800L): String {
        peer.setLocalDescription("offer")
        gatheredLatch.await(gatherTimeoutMs, TimeUnit.MILLISECONDS)
        return peer.localDescription() ?: throw IllegalStateException("Failed to generate CarLink Offer SDP")
    }

    fun applyAnswerSdp(answerSdp: String) {
        val acceptsRed = OpusRtpPacketizer.acceptsRed(answerSdp)
        redNegotiated = acceptsRed
        opusRtp.setRedundancy(acceptsRed)
        peer.setAnswer(answerSdp)
        LogBook.i("CARLINK-RTC", "Peer $id answer applied (opusRed=$acceptsRed)")
        startPump()
    }

    fun offerVideoUnit(unit: AvcAccessUnitParser.ParsedUnit, timestampNs: Long) {
        if (closed.get() || !connected) return
        if (needKeyFrame && !unit.isKeyFrame) return
        if (unit.isKeyFrame) needKeyFrame = false
        while (videoQueue.remainingCapacity() == 0) {
            val dropped = videoQueue.poll()
            if (dropped != null && dropped.unit.isKeyFrame) {
                needKeyFrame = true
            }
        }
        videoQueue.offer(QueuedVideoUnit(unit, timestampNs))
    }

    fun clearAudioQueue() {
        audioQueue.clear()
    }

    fun offerOpusFrame(opusBytes: ByteArray) {
        if (closed.get() || !connected || !browserAudioEnabled) return
        while (audioQueue.remainingCapacity() == 0) {
            audioQueue.poll()
        }
        audioQueue.offer(opusBytes)
    }

    private fun startPump() {
        if (pumpThread != null) return
        pumpThread = thread(name = "CarLink-RtcPump-$id", isDaemon = true) {
            while (!closed.get()) {
                var didWork = false
                val nowNs = System.nanoTime()
                val nowMs = System.currentTimeMillis()

                // 1. Poll RTCP feedback (NACK/PLI) from video track
                val fb = videoTrack.receive()
                if (fb != null) {
                    h264Rtp.handleRtcpFeedback(fb)
                    didWork = true
                }
                // Drain any incoming RTCP on audio track to prevent queue buildup
                if (audioTrack.receive() != null) {
                    didWork = true
                }

                // 2. Packetize queued H.264 access unit (zero-transcode)
                if (videoTrack.isOpen()) {
                    val vItem = videoQueue.poll()
                    if (vItem != null) {
                        if (videoBaseNs == 0L) videoBaseNs = vItem.timestampNs
                        val deltaNs = (vItem.timestampNs - videoBaseNs).coerceAtLeast(0L)
                        val rtpTs90k = ((deltaNs * 90L) / 1_000_000L) and 0xFFFFFFFFL
                        h264Rtp.sendAccessUnit(
                            nals = vItem.unit.nals,
                            sps = vItem.unit.sps,
                            pps = vItem.unit.pps,
                            isKeyFrame = vItem.unit.isKeyFrame,
                            rtpTimestamp90k = rtpTs90k,
                        )
                        if (!sentFirstVideoLog) {
                            sentFirstVideoLog = true
                            LogBook.i("CARLINK-RTC", "Peer $id pushed first H.264 access unit (key=${vItem.unit.isKeyFrame}, nals=${vItem.unit.nals.size})")
                        }
                        if (nowMs - lastVideoSrMs >= 1000L) {
                            lastVideoSrMs = nowMs
                            h264Rtp.sendSenderReport(nowMs, rtpTs90k)
                        }
                        didWork = true
                    }
                    if (pacer.drain(nowNs, maxBurst = 16) > 0) {
                        didWork = true
                    }
                }

                // 3. Send encoded 20ms Opus frames with RFC 2198 RED
                if (audioTrack.isOpen() && browserAudioEnabled) {
                    val opus = audioQueue.poll()
                    if (opus != null) {
                        opusRtp.sendFrame(opus, audioTimestamp48k)
                        if (!sentFirstAudioLog) {
                            sentFirstAudioLog = true
                            LogBook.i("CARLINK-RTC", "Peer $id pushed first Opus audio frame (${opus.size}B, red=$redNegotiated)")
                        }
                        audioTimestamp48k = (audioTimestamp48k + 960L) and 0xFFFFFFFFL
                        if (nowMs - lastAudioSrMs >= 1000L) {
                            lastAudioSrMs = nowMs
                            opusRtp.sendSenderReport(nowMs, audioTimestamp48k)
                        }
                        didWork = true
                    }
                }

                if (!didWork) {
                    try {
                        Thread.sleep(2)
                    } catch (_: InterruptedException) {
                        break
                    }
                }
            }
        }
    }

    private fun handleControlText(text: String) {
        try {
            val obj = Json.parseToJsonElement(text).jsonObject
            when (obj["type"]?.jsonPrimitive?.content) {
                "touch" -> {
                    val action = obj["action"]?.jsonPrimitive?.content ?: return
                    val x = obj["x"]?.jsonPrimitive?.floatOrNull ?: return
                    val y = obj["y"]?.jsonPrimitive?.floatOrNull ?: return
                    onTouch(action, x, y)
                }
                "multitouch" -> {
                    val code = obj["actionCode"]?.jsonPrimitive?.intOrNull ?: return
                    val x0 = obj["x0"]?.jsonPrimitive?.floatOrNull ?: return
                    val y0 = obj["y0"]?.jsonPrimitive?.floatOrNull ?: return
                    val x1 = obj["x1"]?.jsonPrimitive?.floatOrNull
                    val y1 = obj["y1"]?.jsonPrimitive?.floatOrNull
                    onMultiTouch(code, x0, y0, x1, y1)
                }
                "recover-video" -> {
                    needKeyFrame = true
                    onPliRequested.invoke()
                }
                "audio-state" -> {
                    val active = obj["active"]?.jsonPrimitive?.booleanOrNull
                        ?: ((obj["playing"]?.jsonPrimitive?.booleanOrNull == true) &&
                            (obj["unlocked"]?.jsonPrimitive?.booleanOrNull == true) &&
                            (obj["fresh"]?.jsonPrimitive?.booleanOrNull != false) &&
                            (obj["muted"]?.jsonPrimitive?.booleanOrNull != true))
                    val muted = obj["muted"]?.jsonPrimitive?.booleanOrNull ?: false
                    onBrowserAudioState(active, muted)
                }
                "sound" -> {
                    val output = obj["output"]?.jsonPrimitive?.content ?: return
                    onSoundRouteRequest(output == "browser")
                }
                "heartbeat" -> {
                    if (controlChannel.isOpen) {
                        controlChannel.sendMessage("""{"type":"pong","ts":${System.currentTimeMillis()}}""")
                    }
                }
            }
        } catch (_: Throwable) {
            // ignore malformed control message
        }
    }

    override fun close() {
        if (!closed.compareAndSet(false, true)) return
        connected = false
        pumpThread?.interrupt()
        try {
            pumpThread?.join(400)
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
        }
        pumpThread = null
        videoQueue.clear()
        audioQueue.clear()
        pacer.clear()
        try {
            controlChannel.close()
        } catch (_: Throwable) {
        }
        try {
            videoTrack.close()
        } catch (_: Throwable) {
        }
        try {
            audioTrack.close()
        } catch (_: Throwable) {
        }
        try {
            peer.close()
        } catch (_: Throwable) {
        }
    }
}
