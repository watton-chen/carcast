package com.carcast.carlink

import android.os.Build
import com.carcast.util.LogBook
import java.io.IOException
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.util.Locale
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.concurrent.thread

/**
 * CarLife 4.0 七通道本机回环会话客户端（127.0.0.1:7240/8240/9240/9241/9242/9340/9440）。
 * 负责认证、RSA/AES-128 协商、分辨率/帧率请求、原始 H.264 帧直出、音频事件派发与触摸反控注入。
 */
class CarLifeLoopbackSession(
    private val sourceProfile: CarLinkSourceProfile,
    private val requestedWidth: Int,
    private val requestedHeight: Int,
    private val requestedFps: Int,
    private val listener: Listener,
) {
    interface Listener {
        fun onStageChanged(stage: String, detail: String)
        fun onVideoFormatNegotiated(width: Int, height: Int, fps: Int)
        fun onVideoAccessUnit(unit: AvcAccessUnitParser.ParsedUnit, timestampNs: Long)
        fun onAudioEvent(event: CarLinkAudioEvent)
        fun onReceiverHomeRequested()
        fun onEnded(reason: String)
    }

    private enum class HandshakeState {
        NEW, HELLO_SENT, WAIT_PROOF, PROOF_VERIFIED, WAIT_KEY, WAIT_SEED, WAIT_READY, WAIT_VIDEO, STREAMING, STOPPED
    }

    private val running = AtomicBoolean(false)
    private val sockets = ConcurrentHashMap<CarLifeProtocol.Channel, Socket>()
    private val cmdWriteLock = Any()
    private val touchWriteLock = Any()

    private val crypto = CarLifeSessionCrypto()
    private val avcParser = AvcAccessUnitParser()
    private val audioProfile = CarLinkAudioProfile.select(sourceProfile)

    @Volatile private var handshakeState = HandshakeState.NEW
    @Volatile private var versionMatched = false
    @Volatile private var proofVerified = false
    @Volatile private var peerAuthPassed = false
    @Volatile private var encryptionReady = false
    @Volatile private var featureSent = false
    @Volatile private var peerProof: CarLifePeerProof? = null
    @Volatile var negotiatedWidth: Int = requestedWidth
        private set
    @Volatile var negotiatedHeight: Int = requestedHeight
        private set
    @Volatile var negotiatedFps: Int = 30
        private set

    val videoFramesReceived = AtomicLong(0L)
    val audioFramesReceived = AtomicLong(0L)

    fun start() {
        if (!running.compareAndSet(false, true)) return
        thread(name = "CarLife-Session", isDaemon = true) {
            runLoop()
        }
    }

    fun stop(reason: String = "stopped") {
        if (!running.compareAndSet(true, false)) return
        handshakeState = HandshakeState.STOPPED
        closeAllSockets()
        crypto.clear()
        avcParser.reset()
        listener.onEnded(reason)
    }

    fun requestKeyFrame() {
        if (handshakeState != HandshakeState.STREAMING) return
        try {
            sendCmd(CarLifeProtocol.MSG_HU_VIDEO_ENCODER_I_FRAME_REQUEST, ByteArray(0), encrypt = true)
        } catch (e: Throwable) {
            LogBook.w("CARLINK-CLI", "IDR request failed: ${e.message}")
        }
    }

    fun requestFrameRate(fps: Int) {
        if (handshakeState != HandshakeState.STREAMING) return
        val clamped = fps.coerceIn(15, 60)
        try {
            val body = CarLifeProtocol.fields(1 to clamped.toLong())
            sendCmd(CarLifeProtocol.MSG_HU_VIDEO_ENCODER_FRAME_RATE_CHANGE, body, encrypt = true)
            LogBook.i("CARLINK-CLI", "Requested OEM frame rate change -> ${clamped}fps")
        } catch (e: Throwable) {
            LogBook.w("CARLINK-CLI", "FPS change request failed: ${e.message}")
        }
    }

    fun sendSingleTouch(action: String, normX: Float, normY: Float) {
        if (!running.get() || handshakeState != HandshakeState.STREAMING) return
        val x = (normX.coerceIn(0f, 1f) * negotiatedWidth).toInt().coerceIn(0, negotiatedWidth)
        val y = (normY.coerceIn(0f, 1f) * negotiatedHeight).toInt().coerceIn(0, negotiatedHeight)
        val msgId = when (action) {
            "down" -> CarLifeProtocol.MSG_TOUCH_DOWN
            "up", "cancel" -> CarLifeProtocol.MSG_TOUCH_UP
            else -> CarLifeProtocol.MSG_TOUCH_MOVE
        }
        val body = CarLifeProtocol.fields(1 to x.toLong(), 2 to y.toLong())
        sendTouch(msgId, body)
    }

    fun sendMultiTouch(actionCode: Int, x0Norm: Float, y0Norm: Float, x1Norm: Float?, y1Norm: Float?) {
        if (!running.get() || handshakeState != HandshakeState.STREAMING) return
        val x0 = (x0Norm.coerceIn(0f, 1f) * negotiatedWidth).toInt().coerceIn(0, negotiatedWidth)
        val y0 = (y0Norm.coerceIn(0f, 1f) * negotiatedHeight).toInt().coerceIn(0, negotiatedHeight)
        val body = if (x1Norm != null && y1Norm != null) {
            val x1 = (x1Norm.coerceIn(0f, 1f) * negotiatedWidth).toInt().coerceIn(0, negotiatedWidth)
            val y1 = (y1Norm.coerceIn(0f, 1f) * negotiatedHeight).toInt().coerceIn(0, negotiatedHeight)
            CarLifeProtocol.fields(
                1 to actionCode.toLong(),
                2 to x0.toLong(),
                3 to y0.toLong(),
                4 to x1.toLong(),
                5 to y1.toLong(),
            )
        } else {
            CarLifeProtocol.fields(
                1 to actionCode.toLong(),
                2 to x0.toLong(),
                3 to y0.toLong(),
            )
        }
        sendTouch(CarLifeProtocol.MSG_TOUCH_MULTI, body)
    }

    private fun runLoop() {
        var attempt = 0
        while (running.get()) {
            attempt++
            if (attempt == 1 || attempt % 10 == 0) {
                listener.onStageChanged("waiting_source", "等待${sourceProfile.displayName}就绪…")
                LogBook.i("CARLINK-CLI", "Polling 127.0.0.1:7240 (attempt=$attempt req=${requestedWidth}x${requestedHeight}@$requestedFps)")
            }
            if (!attachChannels()) {
                try {
                    Thread.sleep(300)
                } catch (_: InterruptedException) {
                    break
                }
                continue
            }

            try {
                resetHandshakeState()
                startAuxiliaryReaders()
                sendProtocolVersion()
                readCommandLoop()
            } catch (e: Throwable) {
                if (running.get()) {
                    LogBook.w("CARLINK-CLI", "CMD session ended: ${e.javaClass.simpleName}: ${e.message}")
                    listener.onStageChanged("reconnecting", "车联连接已断开，正在重连…")
                }
            } finally {
                closeAllSockets()
                crypto.clear()
                avcParser.reset()
            }

            if (running.get()) {
                try {
                    Thread.sleep(600)
                } catch (_: InterruptedException) {
                    break
                }
            }
        }
    }

    private fun attachChannels(): Boolean {
        val cmdSock = connectOne(CarLifeProtocol.Channel.CMD, 350) ?: return false
        sockets[CarLifeProtocol.Channel.CMD] = cmdSock
        val secondary = listOf(
            CarLifeProtocol.Channel.VIDEO,
            CarLifeProtocol.Channel.MEDIA,
            CarLifeProtocol.Channel.TTS,
            CarLifeProtocol.Channel.VR,
            CarLifeProtocol.Channel.TOUCH,
            CarLifeProtocol.Channel.DATA,
        )
        var attached = 1
        for (ch in secondary) {
            val s = connectOne(ch, 500)
            if (s != null) {
                sockets[ch] = s
                attached++
            }
        }
        if (sockets[CarLifeProtocol.Channel.VIDEO] == null) {
            closeAllSockets()
            return false
        }
        LogBook.i(
            "CARLINK-CLI",
            "Attached $attached/7 channels (vid=${sockets.containsKey(CarLifeProtocol.Channel.VIDEO)} " +
                "med=${sockets.containsKey(CarLifeProtocol.Channel.MEDIA)} tts=${sockets.containsKey(CarLifeProtocol.Channel.TTS)} " +
                "tch=${sockets.containsKey(CarLifeProtocol.Channel.TOUCH)})",
        )
        listener.onStageChanged("handshaking", "已连接原厂车联，正在安全握手…")
        return true
    }

    private fun connectOne(channel: CarLifeProtocol.Channel, timeoutMs: Int): Socket? {
        return try {
            Socket().apply {
                tcpNoDelay = true
                connect(InetSocketAddress("127.0.0.1", channel.port), timeoutMs)
            }
        } catch (_: Throwable) {
            null
        }
    }

    private fun resetHandshakeState() {
        handshakeState = HandshakeState.NEW
        versionMatched = false
        proofVerified = false
        peerAuthPassed = false
        encryptionReady = false
        featureSent = false
        peerProof = null
        crypto.clear()
        avcParser.reset()
        videoFramesReceived.set(0L)
        audioFramesReceived.set(0L)
    }

    private fun sendProtocolVersion() {
        val body = CarLifeProtocol.fields(1 to 4L, 2 to 0L)
        sendCmd(CarLifeProtocol.MSG_HU_PROTOCOL_VERSION, body, encrypt = false)
        handshakeState = HandshakeState.HELLO_SENT
        LogBook.i("CARLINK-CLI", "Sent HU_PROTOCOL_VERSION v4.0")
    }

    private fun readCommandLoop() {
        val input = sockets[CarLifeProtocol.Channel.CMD]?.getInputStream() ?: return
        while (running.get()) {
            val frame = CarLifeProtocol.readFrame(input, CarLifeProtocol.Channel.CMD)
            handleCommand(frame)
        }
    }

    private fun handleCommand(frame: CarLifeProtocol.Frame) {
        val body = crypto.inbound(frame.body)
        when (frame.id) {
            CarLifeProtocol.MSG_MD_PROTOCOL_VERSION_MATCH_STATUS -> {
                val map = CarLifeProtocol.parseProto(body)
                val status = CarLifeProtocol.protoInt(map, 1, -1L)
                if (status != 1L) throw IOException("OEM protocol version rejected (status=$status)")
                versionMatched = true
                LogBook.i("CARLINK-CLI", "MD_PROTOCOL_VERSION_MATCH_STATUS=1")
            }
            CarLifeProtocol.MSG_MD_INFO -> {
                val nonce = CarLifePeerProof.randomNonce32Hex()
                peerProof = CarLifePeerProof(body, nonce)
                handshakeState = HandshakeState.WAIT_PROOF
                val reqBody = CarLifeProtocol.textField(1, "2.0;$nonce")
                sendCmd(CarLifeProtocol.MSG_HU_AUTHEN_REQUEST, reqBody, encrypt = false)
                LogBook.i("CARLINK-CLI", "MD_INFO received, sent HU_AUTHEN_REQUEST")
            }
            CarLifeProtocol.MSG_MD_AUTHEN_RESPONSE -> {
                val verifier = peerProof ?: throw IOException("Unexpected MD_AUTHEN_RESPONSE")
                val map = CarLifeProtocol.parseProto(body)
                val proofHex = CarLifeProtocol.protoString(map, 1)
                val ok = verifier.verify(proofHex)
                sendCmd(CarLifeProtocol.MSG_HU_AUTHEN_RESULT, CarLifeProtocol.fields(1 to if (ok) 1L else 0L), encrypt = false)
                if (!ok) throw IOException("PeerProof verification mismatch")
                proofVerified = true
                peerProof = null
                handshakeState = HandshakeState.PROOF_VERIFIED
                sendIdentityAndStats()
                LogBook.i("CARLINK-CLI", "PeerProof verified, sent HU_INFO & HU_STATISTIC_INFO")
            }
            CarLifeProtocol.MSG_MD_FEATURE_CONFIG_REQUEST -> {
                if (!featureSent) {
                    featureSent = true
                    val resp = buildFeatureConfigResponse()
                    sendCmd(CarLifeProtocol.MSG_HU_FEATURE_CONFIG_RESPONSE, resp, encrypt = false)
                    LogBook.i("CARLINK-CLI", "Sent HU_FEATURE_CONFIG_RESPONSE (cnt=2, CONTENT_ENCRYPTION=1)")
                }
            }
            CarLifeProtocol.MSG_MD_RSA_PUBLIC_KEY_REQUEST -> {
                handshakeState = HandshakeState.WAIT_SEED
                val pubKey = crypto.generateRsaPublicKeyBase64()
                sendCmd(CarLifeProtocol.MSG_HU_RSA_PUBLIC_KEY_RESPONSE, CarLifeProtocol.textField(1, pubKey), encrypt = false)
                LogBook.i("CARLINK-CLI", "Sent ephemeral RSA-2048 public key")
            }
            CarLifeProtocol.MSG_MD_AES_KEY_SEND_REQUEST -> {
                val map = CarLifeProtocol.parseProto(body)
                val seedB64 = CarLifeProtocol.protoString(map, 1)
                crypto.acceptEncryptedSeed(seedB64)
                sendCmd(CarLifeProtocol.MSG_HU_AES_KEY_SEND_RESPONSE, ByteArray(0), encrypt = false)
                crypto.enable()
                handshakeState = HandshakeState.WAIT_READY
                LogBook.i("CARLINK-CLI", "AES-128 session key installed & encryption enabled")
            }
            CarLifeProtocol.MSG_MD_ENCRYPT_READY -> {
                encryptionReady = true
                LogBook.i("CARLINK-CLI", "MD_ENCRYPT_READY received (peerAuth=$peerAuthPassed)")
                maybeRequestVideo()
            }
            CarLifeProtocol.MSG_MD_AUTHEN_RESULT -> {
                val map = CarLifeProtocol.parseProto(body)
                val result = CarLifeProtocol.protoInt(map, 1, -1L)
                if (result != 1L) throw IOException("OEM peer self-auth rejected ($result)")
                peerAuthPassed = true
                LogBook.i("CARLINK-CLI", "MD_AUTHEN_RESULT accepted")
                maybeRequestVideo()
            }
            CarLifeProtocol.MSG_MD_VIDEO_ENCODER_INIT_DONE -> {
                val map = CarLifeProtocol.parseProto(body)
                val w = CarLifeProtocol.protoInt(map, 1, requestedWidth.toLong()).toInt().coerceIn(320, 4096)
                val h = CarLifeProtocol.protoInt(map, 2, requestedHeight.toLong()).toInt().coerceIn(240, 4096)
                val fps = CarLifeProtocol.protoInt(map, 3, 30L).toInt().coerceIn(15, 60)
                negotiatedWidth = w
                negotiatedHeight = h
                negotiatedFps = fps
                handshakeState = HandshakeState.STREAMING
                sendCmd(CarLifeProtocol.MSG_HU_VIDEO_ENCODER_START, ByteArray(0), encrypt = true)
                LogBook.i("CARLINK-CLI", "VIDEO_ENCODER_INIT_DONE (${w}x${h}@$fps), sent VIDEO_ENCODER_START")
                listener.onVideoFormatNegotiated(w, h, fps)
                listener.onStageChanged("streaming", "手车互联已连接")
                if (requestedFps > fps) {
                    requestFrameRate(requestedFps)
                }
            }
            CarLifeProtocol.MSG_MD_VIDEO_ENCODER_FRAME_RATE_DONE -> {
                val map = CarLifeProtocol.parseProto(body)
                val reported = CarLifeProtocol.protoInt(map, 1, negotiatedFps.toLong()).toInt()
                if (reported in 15..60) negotiatedFps = reported
                LogBook.i("CARLINK-CLI", "OEM video frame rate updated -> ${negotiatedFps}fps")
            }
            CarLifeProtocol.MSG_MD_RECEIVER_HOME -> {
                LogBook.i("CARLINK-CLI", "OEM requested receiver home")
                listener.onReceiverHomeRequested()
            }
            CarLifeProtocol.MSG_MD_PHONE_IDLE, CarLifeProtocol.MSG_MD_MIC_RECORD_END -> Unit
            else -> {
                LogBook.i("CARLINK-CLI", "Peer CMD ${CarLifeProtocol.hex(frame.id)} (${body.size}B, state=$handshakeState)")
            }
        }
    }

    private fun sendIdentityAndStats() {
        val huInfo = CarLifeProtocol.join(
            CarLifeProtocol.textField(1, "Android"),
            CarLifeProtocol.textField(4, "JY Cast"),
            CarLifeProtocol.textField(14, "Independent local video receiver"),
            CarLifeProtocol.textField(20, "33"),
        )
        sendCmd(CarLifeProtocol.MSG_HU_INFO, huInfo, encrypt = false)

        val statInfo = buildStatisticInfo(
            sessionId = "com.carcast.android-${UUID.randomUUID()}",
            appVersion = "2.2.2",
        )
        sendCmd(CarLifeProtocol.MSG_HU_STATISTIC_INFO, statInfo, encrypt = false)
        handshakeState = HandshakeState.WAIT_KEY
    }

    companion object {
        private val DEVELOPMENT_CHANNEL: String =
            "29" + String.format(Locale.ROOT, "%06d", 0x1391B652 % 1_000_000)

        /**
         * 构造 1:1 对齐 CarMode 3.7 的 HU_STATISTIC_INFO (0x00018027)：
         * field 3 = 9 (无线/本地连接类型), field 5 = 1, field 6 = 0, field 7 = 0。
         */
        fun buildStatisticInfo(sessionId: String, appVersion: String): ByteArray =
            CarLifeProtocol.join(
                CarLifeProtocol.textField(1, sessionId),
                CarLifeProtocol.textField(2, appVersion),
                CarLifeProtocol.fields(3 to 9L),
                CarLifeProtocol.textField(4, DEVELOPMENT_CHANNEL),
                CarLifeProtocol.fields(5 to 1L, 6 to 0L, 7 to 0L),
            )

        /**
         * 构造 1:1 对齐 CarMode 3.7 的 HU_FEATURE_CONFIG_RESPONSE (0x00018052)：
         * field 1 = cnt (2), repeated field 2 = CarlifeFeatureConfig。
         */
        fun buildFeatureConfigResponse(): ByteArray {
            val item1 = CarLifeProtocol.join(
                CarLifeProtocol.textField(1, "CONTENT_ENCRYPTION"),
                CarLifeProtocol.fields(2 to 1L),
            )
            val item2 = CarLifeProtocol.join(
                CarLifeProtocol.textField(1, "DISABLE_RESOLUTION_OPTION"),
                CarLifeProtocol.fields(2 to 1L),
            )
            return CarLifeProtocol.join(
                CarLifeProtocol.fields(1 to 2L),
                CarLifeProtocol.bytesField(2, item1),
                CarLifeProtocol.bytesField(2, item2),
            )
        }
    }

    private fun maybeRequestVideo() {
        if (handshakeState != HandshakeState.WAIT_READY || !encryptionReady || !peerAuthPassed) return
        handshakeState = HandshakeState.WAIT_VIDEO
        val w = ((requestedWidth.coerceIn(640, 2560) + 8) / 16) * 16
        val h = ((requestedHeight.coerceIn(360, 1440) + 8) / 16) * 16
        val initBody = CarLifeProtocol.fields(1 to w.toLong(), 2 to h.toLong(), 3 to 30L)
        sendCmd(CarLifeProtocol.MSG_HU_VIDEO_ENCODER_INIT, initBody, encrypt = true)
        LogBook.i("CARLINK-CLI", "Sent VIDEO_ENCODER_INIT ${w}x${h}@30 (target=${requestedFps}fps)")
    }

    private fun startAuxiliaryReaders() {
        sockets[CarLifeProtocol.Channel.VIDEO]?.let { sock ->
            thread(name = "CarLife-Video", isDaemon = true) { readVideoLoop(sock) }
        }
        sockets[CarLifeProtocol.Channel.MEDIA]?.let { sock ->
            thread(name = "CarLife-Media", isDaemon = true) { readAudioLoop(sock, isTts = false) }
        }
        sockets[CarLifeProtocol.Channel.TTS]?.let { sock ->
            thread(name = "CarLife-Tts", isDaemon = true) { readAudioLoop(sock, isTts = true) }
        }
        sockets[CarLifeProtocol.Channel.DATA]?.let { sock ->
            thread(name = "CarLife-Data", isDaemon = true) { drainChannelLoop(sock, CarLifeProtocol.Channel.DATA) }
        }
        sockets[CarLifeProtocol.Channel.VR]?.let { sock ->
            thread(name = "CarLife-Vr", isDaemon = true) { drainChannelLoop(sock, CarLifeProtocol.Channel.VR) }
        }
    }

    private fun readVideoLoop(sock: Socket) {
        try {
            val input = sock.getInputStream()
            while (running.get() && !sock.isClosed) {
                val frame = CarLifeProtocol.readFrame(input, CarLifeProtocol.Channel.VIDEO)
                if (frame.id != CarLifeProtocol.MSG_VIDEO_DATA || frame.body.isEmpty()) continue
                val plain = crypto.inbound(frame.body)
                if (plain.isEmpty()) continue
                val parsed = avcParser.parse(plain)
                if (parsed.nals.isEmpty()) continue
                val count = videoFramesReceived.incrementAndGet()
                if (count == 1L) {
                    LogBook.i("CARLINK-CLI", "First CarLife H.264 access unit (${plain.size}B, key=${parsed.isKeyFrame}, profile=${avcParser.profileLevelIdHex()})")
                }
                listener.onVideoAccessUnit(parsed, System.nanoTime())
            }
        } catch (e: Throwable) {
            if (running.get()) LogBook.w("CARLINK-VID", "Video reader closed: ${e.message}")
        }
    }

    private fun readAudioLoop(sock: Socket, isTts: Boolean) {
        val ch = if (isTts) CarLifeProtocol.Channel.TTS else CarLifeProtocol.Channel.MEDIA
        try {
            val input = sock.getInputStream()
            while (running.get() && !sock.isClosed) {
                val frame = CarLifeProtocol.readFrame(input, ch)
                // 对齐 CarMode LoopbackSession.read：若音频 INIT 帧早于 MD_ENCRYPT_READY 到达，有界等待加密就绪而非直接丢弃
                if (!proofVerified || !encryptionReady) {
                    val deadlineMs = System.currentTimeMillis() + 3_000L
                    while (running.get() && !sock.isClosed && (!proofVerified || !encryptionReady) &&
                        System.currentTimeMillis() < deadlineMs
                    ) {
                        try {
                            Thread.sleep(10)
                        } catch (_: InterruptedException) {
                            return
                        }
                    }
                    if (!proofVerified || !encryptionReady) {
                        LogBook.w("CARLINK-AUD", "${ch.name} dropped early frame ${CarLifeProtocol.hex(frame.id)} before encryption ready")
                        continue
                    }
                }
                val event = try {
                    CarLinkAudioProtocol.parse(audioProfile, isTts, frame.id, frame.body) { bytes ->
                        crypto.inbound(bytes)
                    }
                } catch (parseErr: Throwable) {
                    LogBook.w("CARLINK-AUD", "${ch.name} ignored frame ${CarLifeProtocol.hex(frame.id)}: ${parseErr.message}")
                    null
                } ?: continue
                when (event) {
                    is CarLinkAudioEvent.Init -> {
                        LogBook.i(
                            "CARLINK-AUD",
                            "${ch.name} INIT ${event.format.sampleRate}Hz/${event.format.channels}ch/${event.format.bitsPerSample}bit",
                        )
                    }
                    is CarLinkAudioEvent.Pcm -> {
                        val c = audioFramesReceived.incrementAndGet()
                        if (c == 1L) {
                            LogBook.i("CARLINK-AUD", "First CarLife ${if (isTts) "TTS" else "Media"} PCM frame (${event.data.size}B)")
                        }
                    }
                    is CarLinkAudioEvent.Control -> {
                        LogBook.i("CARLINK-AUD", "${ch.name} control=${event.kind}")
                    }
                }
                listener.onAudioEvent(event)
            }
        } catch (e: Throwable) {
            if (running.get()) LogBook.w("CARLINK-AUD", "${ch.name} reader closed: ${e.message}")
        }
    }

    private fun drainChannelLoop(sock: Socket, channel: CarLifeProtocol.Channel) {
        try {
            val input = sock.getInputStream()
            while (running.get() && !sock.isClosed) {
                CarLifeProtocol.readFrame(input, channel)
            }
        } catch (_: Throwable) {
            // auxiliary channel closed
        }
    }

    private fun sendCmd(msgId: Int, body: ByteArray, encrypt: Boolean) {
        val payload = if (encrypt) crypto.outbound(body) else body
        val wire = CarLifeProtocol.encodeFrame(CarLifeProtocol.Channel.CMD, CarLifeProtocol.Frame(msgId, payload))
        synchronized(cmdWriteLock) {
            val out: OutputStream = sockets[CarLifeProtocol.Channel.CMD]?.getOutputStream()
                ?: throw IOException("CMD socket not connected")
            out.write(wire)
            out.flush()
        }
    }

    private fun sendTouch(msgId: Int, body: ByteArray) {
        val sock = sockets[CarLifeProtocol.Channel.TOUCH] ?: return
        try {
            val payload = crypto.outbound(body)
            val wire = CarLifeProtocol.encodeFrame(CarLifeProtocol.Channel.TOUCH, CarLifeProtocol.Frame(msgId, payload))
            synchronized(touchWriteLock) {
                val out = sock.getOutputStream()
                out.write(wire)
                out.flush()
            }
        } catch (e: Throwable) {
            LogBook.w("CARLINK-TCH", "Touch send failed: ${e.message}")
        }
    }

    private fun closeAllSockets() {
        val list = sockets.values.toList()
        sockets.clear()
        for (s in list) {
            try {
                s.close()
            } catch (_: Throwable) {
            }
        }
    }
}
