package com.carcast.carlink

import com.carcast.util.LogBook
import java.io.BufferedInputStream
import java.io.IOException
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.concurrent.thread

/**
 * Android Auto 本机回环主控端会话（连接 127.0.0.1:5277 DeveloperHeadUnitNetworkService）：
 * - 完成 AAP v1.6 协议版本协商、通道内 TLS 1.2 mTLS、ServiceDiscovery、六通道开启；
 * - 零转码直出 Annex-B H.264 视频帧 + 实时 AV_MEDIA_ACK 流控防阻塞；
 * - 将 MEDIA (48kHz 立体声) 与 SPEECH/SYSTEM (16kHz 单声道) 统一派发给现有 CarLinkAudioEvent 双轨音频管线；
 * - 支持单指/双指多点触控注入、日间/夜间深色模式实时联动与 Ping 心跳保活。
 */
class AndroidAutoLoopbackSession(
    private val requestedWidth: Int,
    private val requestedHeight: Int,
    private val requestedFps: Int,
    initialNightMode: Boolean,
    private val onFirstConnectUnavailable: (() -> Unit)? = null,
    private val listener: CarLinkSessionListener,
) : CarLinkSession {

    private enum class State {
        NEW, VERSION_SENT, TLS_HANDSHAKING, DISCOVERY_READY, STREAMING, STOPPED
    }

    private val running = AtomicBoolean(false)
    private val writeLock = Any()
    private val asyncSender: ExecutorService = Executors.newSingleThreadExecutor { r ->
        Thread(r, "AndroidAuto-Tx").apply { isDaemon = true }
    }
    private val avcParser = AvcAccessUnitParser()
    private val videoPresets = AndroidAutoProtocol.buildVideoPresets(requestedWidth, requestedHeight, requestedFps)
    @Volatile private var activePreset = videoPresets.first()
    private val touchCanvasWidth: Int get() = videoPresets.first().width
    private val touchCanvasHeight: Int get() = videoPresets.first().height
    private val settingsPrompted = AtomicBoolean(false)

    @Volatile private var state = State.NEW
    @Volatile private var socket: Socket? = null
    @Volatile private var outStream: OutputStream? = null
    @Volatile private var tls: AndroidAutoTlsEngine? = null
    @Volatile private var nightMode: Boolean = initialNightMode
    @Volatile private var sensorChannelOpen: Boolean = false
    @Volatile private var inputChannelOpen: Boolean = false
    @Volatile private var videoChannelOpen: Boolean = false
    @Volatile private var videoSessionId: Int = 0
    @Volatile private var mediaAudioSessionId: Int = 0
    @Volatile private var speechAudioSessionId: Int = 0
    @Volatile private var systemAudioSessionId: Int = 0

    override val negotiatedWidth: Int get() = activePreset.width
    override val negotiatedHeight: Int get() = activePreset.height
    override val negotiatedFps: Int get() = activePreset.fps

    override val videoFramesReceived = AtomicLong(0L)
    override val audioFramesReceived = AtomicLong(0L)

    override fun start() {
        if (!running.compareAndSet(false, true)) return
        thread(name = "AndroidAuto-Session", isDaemon = true) {
            runLoop()
        }
    }

    override fun stop(reason: String) {
        if (!running.compareAndSet(true, false)) return
        state = State.STOPPED
        closeConnection()
        runCatching { asyncSender.shutdownNow() }
        avcParser.reset()
        listener.onEnded(reason)
    }

    override fun requestKeyFrame() {
        if (!running.get() || !videoChannelOpen) return
        enqueueTx {
            if (!running.get() || !videoChannelOpen) return@enqueueTx
            try {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_VIDEO,
                    messageId = AndroidAutoProtocol.MSG_AV_VIDEO_FOCUS_INDICATION,
                    body = AndroidAutoProtocol.buildVideoFocusIndication(focused = true, unrequested = true),
                )
                LogBook.i("CARLINK-AA", "Requested Android Auto keyframe via VIDEO_FOCUS_INDICATION")
            } catch (e: Throwable) {
                LogBook.w("CARLINK-AA", "Keyframe request failed: ${e.javaClass.simpleName}: ${e.message}")
            }
        }
    }

    override fun setNightMode(isNight: Boolean) {
        if (nightMode == isNight) return
        nightMode = isNight
        if (!running.get() || !sensorChannelOpen) return
        enqueueTx {
            if (!running.get() || !sensorChannelOpen) return@enqueueTx
            try {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_SENSOR,
                    messageId = AndroidAutoProtocol.MSG_SENSOR_EVENT_INDICATION,
                    body = AndroidAutoProtocol.buildNightModeEvent(isNight),
                )
                LogBook.i("CARLINK-AA", "Synced night mode -> $isNight")
            } catch (e: Throwable) {
                LogBook.w("CARLINK-AA", "Night mode push failed: ${e.javaClass.simpleName}: ${e.message}")
            }
        }
    }

    override fun sendSingleTouch(action: String, normX: Float, normY: Float) {
        if (!running.get() || !inputChannelOpen) return
        val x = (normX.coerceIn(0f, 1f) * touchCanvasWidth).toInt().coerceIn(0, touchCanvasWidth)
        val y = (normY.coerceIn(0f, 1f) * touchCanvasHeight).toInt().coerceIn(0, touchCanvasHeight)
        val touchAction = when (action) {
            "down" -> AndroidAutoProtocol.TOUCH_ACTION_PRESS
            "up", "cancel" -> AndroidAutoProtocol.TOUCH_ACTION_RELEASE
            else -> AndroidAutoProtocol.TOUCH_ACTION_DRAG
        }
        val body = AndroidAutoProtocol.buildTouchEventIndication(
            timestampMicros = System.nanoTime() / 1000L,
            points = listOf(AndroidAutoProtocol.TouchPoint(x = x, y = y, pointerId = 0)),
            actionIndex = 0,
            touchAction = touchAction,
        )
        enqueueTx {
            if (!running.get() || !inputChannelOpen) return@enqueueTx
            runCatching {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_INPUT,
                    messageId = AndroidAutoProtocol.MSG_INPUT_EVENT_INDICATION,
                    body = body,
                )
            }
        }
    }

    override fun sendMultiTouch(actionCode: Int, x0Norm: Float, y0Norm: Float, x1Norm: Float?, y1Norm: Float?) {
        if (!running.get() || !inputChannelOpen) return
        val x0 = (x0Norm.coerceIn(0f, 1f) * touchCanvasWidth).toInt().coerceIn(0, touchCanvasWidth)
        val y0 = (y0Norm.coerceIn(0f, 1f) * touchCanvasHeight).toInt().coerceIn(0, touchCanvasHeight)
        val points = ArrayList<AndroidAutoProtocol.TouchPoint>(2)
        points += AndroidAutoProtocol.TouchPoint(x0, y0, 0)
        if (x1Norm != null && y1Norm != null) {
            val x1 = (x1Norm.coerceIn(0f, 1f) * touchCanvasWidth).toInt().coerceIn(0, touchCanvasWidth)
            val y1 = (y1Norm.coerceIn(0f, 1f) * touchCanvasHeight).toInt().coerceIn(0, touchCanvasHeight)
            points += AndroidAutoProtocol.TouchPoint(x1, y1, 1)
        }
        val maskedAction = actionCode and 0xFF
        val actionIdx = ((actionCode ushr 8) and 0xFF).coerceIn(0, (points.size - 1).coerceAtLeast(0))
        val touchAction = when (maskedAction) {
            0 -> AndroidAutoProtocol.TOUCH_ACTION_PRESS
            1, 3 -> AndroidAutoProtocol.TOUCH_ACTION_RELEASE
            2 -> AndroidAutoProtocol.TOUCH_ACTION_DRAG
            5 -> AndroidAutoProtocol.TOUCH_ACTION_POINTER_DOWN
            6 -> AndroidAutoProtocol.TOUCH_ACTION_POINTER_UP
            else -> AndroidAutoProtocol.TOUCH_ACTION_DRAG
        }
        val body = AndroidAutoProtocol.buildTouchEventIndication(
            timestampMicros = System.nanoTime() / 1000L,
            points = points,
            actionIndex = actionIdx,
            touchAction = touchAction,
        )
        enqueueTx {
            if (!running.get() || !inputChannelOpen) return@enqueueTx
            runCatching {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_INPUT,
                    messageId = AndroidAutoProtocol.MSG_INPUT_EVENT_INDICATION,
                    body = body,
                )
            }
        }
    }

    private fun enqueueTx(task: () -> Unit) {
        if (!running.get() || asyncSender.isShutdown) return
        runCatching { asyncSender.execute(task) }
    }

    private fun runLoop() {
        var attempt = 0
        while (running.get()) {
            attempt++
            if (attempt == 1 || attempt % 8 == 0) {
                listener.onStageChanged("waiting_source", "等待 Android Auto 主控端服务（127.0.0.1:5277）…")
                LogBook.i("CARLINK-AA", "Polling 127.0.0.1:${AndroidAutoProtocol.HEAD_UNIT_SERVER_PORT} (attempt=$attempt preset=${activePreset.width}x${activePreset.height}@${activePreset.fps})")
            }

            val sock = tryConnectLoopback()
            if (sock == null) {
                if (settingsPrompted.compareAndSet(false, true)) {
                    onFirstConnectUnavailable?.invoke()
                }
                try {
                    Thread.sleep(400)
                } catch (_: InterruptedException) {
                    break
                }
                continue
            }

            try {
                resetSessionFlags()
                // 握手阶段设置 3.5 秒超时，防止 AA 5277 端口假死时长时间干等
                sock.soTimeout = 3500
                socket = sock
                synchronized(writeLock) {
                    outStream = sock.getOutputStream()
                }
                val input = BufferedInputStream(sock.getInputStream(), 65_536)
                val tlsEngine = AndroidAutoTlsEngine()
                synchronized(writeLock) {
                    tls = tlsEngine
                }
                val assembler = AndroidAutoProtocol.FrameAssembler()

                listener.onStageChanged("handshaking", "已连上 Android Auto，正在协商安全通道…")
                state = State.VERSION_SENT
                sendPlain(
                    channelId = AndroidAutoProtocol.CH_CONTROL,
                    messageId = AndroidAutoProtocol.MSG_VERSION_REQUEST,
                    body = AndroidAutoProtocol.buildVersionRequestBody(),
                )
                LogBook.i(
                    "CARLINK-AA",
                    "Connected 127.0.0.1:${AndroidAutoProtocol.HEAD_UNIT_SERVER_PORT}, sent VERSION_REQUEST v${AndroidAutoProtocol.PROTOCOL_VERSION_MAJOR}.${AndroidAutoProtocol.PROTOCOL_VERSION_MINOR}",
                )

                while (running.get()) {
                    val raw = AndroidAutoProtocol.readRawFrame(input)
                    val plain = if (raw.isEncrypted) tlsEngine.decrypt(raw.payload) else raw.payload
                    val msg = assembler.accept(raw, plain) ?: continue
                    dispatchMessage(msg, raw.isEncrypted, tlsEngine)
                }
            } catch (e: Throwable) {
                if (running.get()) {
                    LogBook.w("CARLINK-AA", "Session ended: ${e.javaClass.simpleName}: ${e.message}")
                    listener.onStageChanged("reconnecting", "Android Auto 连接中断，正在重连…")
                }
            } finally {
                closeConnection()
                avcParser.reset()
            }

            if (running.get()) {
                runCatching { Thread.sleep(600) }
            }
        }
    }

    private fun tryConnectLoopback(): Socket? {
        return try {
            Socket().apply {
                tcpNoDelay = true
                receiveBufferSize = 512 * 1024
                connect(InetSocketAddress("127.0.0.1", AndroidAutoProtocol.HEAD_UNIT_SERVER_PORT), 450)
            }
        } catch (_: Throwable) {
            null
        }
    }

    private fun resetSessionFlags() {
        state = State.NEW
        sensorChannelOpen = false
        inputChannelOpen = false
        videoChannelOpen = false
        videoSessionId = 0
        mediaAudioSessionId = 0
        speechAudioSessionId = 0
        systemAudioSessionId = 0
        videoFramesReceived.set(0L)
        audioFramesReceived.set(0L)
        avcParser.reset()
    }

    @Throws(IOException::class)
    private fun dispatchMessage(
        msg: AndroidAutoProtocol.AssembledMessage,
        wasEncrypted: Boolean,
        tlsEngine: AndroidAutoTlsEngine,
    ) {
        val isMediaData = msg.channelId in AndroidAutoProtocol.CH_VIDEO..AndroidAutoProtocol.CH_AUDIO_SYSTEM &&
            (msg.messageId == AndroidAutoProtocol.MSG_AV_MEDIA_WITH_TIMESTAMP || msg.messageId == AndroidAutoProtocol.MSG_AV_MEDIA_INDICATION)
        if (!isMediaData && msg.messageId != AndroidAutoProtocol.MSG_PING_REQUEST && msg.messageId != AndroidAutoProtocol.MSG_SSL_HANDSHAKE) {
            LogBook.i(
                "CARLINK-AA",
                "Rx ch=${msg.channelId} ctrl=${msg.isControl} enc=$wasEncrypted id=0x%04X (${msg.body.size}B)".format(msg.messageId),
            )
        }
        if (msg.channelId == AndroidAutoProtocol.CH_CONTROL) {
            handleControlMessage(msg, wasEncrypted, tlsEngine)
            return
        }
        // Any non-zero channel can receive CHANNEL_OPEN_REQUEST (with CONTROL flag)
        if (msg.isControl && msg.messageId == AndroidAutoProtocol.MSG_CHANNEL_OPEN_REQUEST) {
            handleChannelOpenRequest(msg.channelId)
            return
        }
        when (msg.channelId) {
            AndroidAutoProtocol.CH_INPUT -> handleInputMessage(msg)
            AndroidAutoProtocol.CH_SENSOR -> handleSensorMessage(msg)
            AndroidAutoProtocol.CH_VIDEO -> handleVideoMessage(msg)
            AndroidAutoProtocol.CH_AUDIO_MEDIA -> handleAudioMessage(msg, isTts = false, sampleRate = 48_000, channels = 2)
            AndroidAutoProtocol.CH_AUDIO_SPEECH -> handleAudioMessage(msg, isTts = true, sampleRate = 16_000, channels = 1)
            AndroidAutoProtocol.CH_AUDIO_SYSTEM -> handleAudioMessage(msg, isTts = true, sampleRate = 16_000, channels = 1)
            AndroidAutoProtocol.CH_AV_INPUT -> handleAvInputMessage(msg)
        }
    }

    @Throws(IOException::class)
    private fun handleControlMessage(
        msg: AndroidAutoProtocol.AssembledMessage,
        wasEncrypted: Boolean,
        tlsEngine: AndroidAutoTlsEngine,
    ) {
        when (msg.messageId) {
            AndroidAutoProtocol.MSG_VERSION_RESPONSE -> {
                val parsed = AndroidAutoProtocol.parseVersionResponse(msg.body)
                LogBook.i("CARLINK-AA", "VERSION_RESPONSE: ${parsed?.let { "v${it.first}.${it.second} status=${it.third}" } ?: "raw(${msg.body.size}B)"}")
                state = State.TLS_HANDSHAKING
                val clientHello = tlsEngine.beginHandshake()
                if (clientHello.isNotEmpty()) {
                    sendPlain(AndroidAutoProtocol.CH_CONTROL, AndroidAutoProtocol.MSG_SSL_HANDSHAKE, clientHello)
                }
            }
            AndroidAutoProtocol.MSG_SSL_HANDSHAKE -> {
                val reply = tlsEngine.processHandshakeInput(msg.body)
                if (reply.isNotEmpty()) {
                    sendPlain(AndroidAutoProtocol.CH_CONTROL, AndroidAutoProtocol.MSG_SSL_HANDSHAKE, reply)
                }
                if (tlsEngine.isHandshakeComplete && state == State.TLS_HANDSHAKING) {
                    state = State.DISCOVERY_READY
                    sendPlain(
                        channelId = AndroidAutoProtocol.CH_CONTROL,
                        messageId = AndroidAutoProtocol.MSG_AUTH_COMPLETE,
                        body = AndroidAutoProtocol.buildAuthCompleteBody(0),
                    )
                    LogBook.i("CARLINK-AA", "TLS 1.2 mTLS handshake complete, sent AUTH_COMPLETE(0)")
                    listener.onStageChanged("handshaking", "Android Auto 安全握手完成，等待通道发现…")
                }
            }
            AndroidAutoProtocol.MSG_SERVICE_DISCOVERY_REQUEST -> {
                val resp = AndroidAutoProtocol.buildServiceDiscoveryResponse(videoPresets)
                sendEncrypted(AndroidAutoProtocol.CH_CONTROL, AndroidAutoProtocol.MSG_SERVICE_DISCOVERY_RESPONSE, resp)
                listener.onVideoFormatNegotiated(activePreset.width, activePreset.height, activePreset.fps)
                LogBook.i("CARLINK-AA", "Sent SERVICE_DISCOVERY_RESPONSE v1.7 (configs=${videoPresets.size}, primary=${activePreset.width}x${activePreset.height}@${activePreset.fps} dpi=${activePreset.dpi})")
            }
            AndroidAutoProtocol.MSG_PING_REQUEST -> {
                val map = CarLifeProtocol.parseProto(msg.body)
                val ts = CarLifeProtocol.protoInt(map, 1, System.currentTimeMillis())
                val resp = AndroidAutoProtocol.buildPingResponse(ts)
                if (wasEncrypted) {
                    sendEncrypted(AndroidAutoProtocol.CH_CONTROL, AndroidAutoProtocol.MSG_PING_RESPONSE, resp)
                } else {
                    sendPlain(AndroidAutoProtocol.CH_CONTROL, AndroidAutoProtocol.MSG_PING_RESPONSE, resp)
                }
            }
            AndroidAutoProtocol.MSG_NAV_FOCUS_REQUEST -> {
                sendEncrypted(
                    AndroidAutoProtocol.CH_CONTROL,
                    AndroidAutoProtocol.MSG_NAV_FOCUS_RESPONSE,
                    AndroidAutoProtocol.buildNavFocusResponse(2),
                )
            }
            AndroidAutoProtocol.MSG_AUDIO_FOCUS_REQUEST -> {
                val map = CarLifeProtocol.parseProto(msg.body)
                val reqType = CarLifeProtocol.protoInt(map, 1, AndroidAutoProtocol.AUDIO_FOCUS_REQ_GAIN.toLong()).toInt()
                val grantedState = AndroidAutoProtocol.mapAudioFocusRequestToState(reqType)
                sendEncrypted(
                    AndroidAutoProtocol.CH_CONTROL,
                    AndroidAutoProtocol.MSG_AUDIO_FOCUS_RESPONSE,
                    AndroidAutoProtocol.buildAudioFocusResponse(grantedState),
                )
                if (reqType == AndroidAutoProtocol.AUDIO_FOCUS_REQ_RELEASE) {
                    listener.onAudioEvent(CarLinkAudioEvent.Control(isTts = false, kind = ControlKind.PAUSE))
                }
            }
            AndroidAutoProtocol.MSG_SHUTDOWN_REQUEST -> {
                val reason = CarLifeProtocol.protoInt(CarLifeProtocol.parseProto(msg.body), 1, -1L)
                LogBook.i("CARLINK-AA", "Received SHUTDOWN_REQUEST from Android Auto (reason=$reason)")
                runCatching {
                    sendEncrypted(AndroidAutoProtocol.CH_CONTROL, AndroidAutoProtocol.MSG_SHUTDOWN_RESPONSE, ByteArray(0))
                }
                listener.onReceiverHomeRequested()
                throw IOException("Android Auto requested shutdown (reason=$reason)")
            }
        }
    }

    @Throws(IOException::class)
    private fun handleChannelOpenRequest(channelId: Int) {
        sendEncrypted(
            channelId = channelId,
            messageId = AndroidAutoProtocol.MSG_CHANNEL_OPEN_RESPONSE,
            body = AndroidAutoProtocol.buildChannelOpenResponse(0),
            isControl = true,
        )
        when (channelId) {
            AndroidAutoProtocol.CH_INPUT -> inputChannelOpen = true
            AndroidAutoProtocol.CH_SENSOR -> sensorChannelOpen = true
            AndroidAutoProtocol.CH_VIDEO -> videoChannelOpen = true
        }
        LogBook.i("CARLINK-AA", "Opened channel=$channelId")
    }

    @Throws(IOException::class)
    private fun handleSensorMessage(msg: AndroidAutoProtocol.AssembledMessage) {
        if (msg.messageId == AndroidAutoProtocol.MSG_SENSOR_START_REQUEST) {
            val map = CarLifeProtocol.parseProto(msg.body)
            val sensorType = CarLifeProtocol.protoInt(map, 1, 0L).toInt()
            sendEncrypted(
                channelId = AndroidAutoProtocol.CH_SENSOR,
                messageId = AndroidAutoProtocol.MSG_SENSOR_START_RESPONSE,
                body = AndroidAutoProtocol.buildSensorStartResponse(0),
            )
            when (sensorType) {
                AndroidAutoProtocol.SENSOR_DRIVING_STATUS -> {
                    sendEncrypted(
                        channelId = AndroidAutoProtocol.CH_SENSOR,
                        messageId = AndroidAutoProtocol.MSG_SENSOR_EVENT_INDICATION,
                        body = AndroidAutoProtocol.buildDrivingStatusEvent(0),
                    )
                }
                AndroidAutoProtocol.SENSOR_NIGHT_DATA -> {
                    sendEncrypted(
                        channelId = AndroidAutoProtocol.CH_SENSOR,
                        messageId = AndroidAutoProtocol.MSG_SENSOR_EVENT_INDICATION,
                        body = AndroidAutoProtocol.buildNightModeEvent(nightMode),
                    )
                }
            }
            LogBook.i("CARLINK-AA", "Sensor started type=$sensorType (night=$nightMode)")
        }
    }

    @Throws(IOException::class)
    private fun handleAvInputMessage(msg: AndroidAutoProtocol.AssembledMessage) {
        when (msg.messageId) {
            AndroidAutoProtocol.MSG_AV_SETUP_REQUEST -> {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_AV_INPUT,
                    messageId = AndroidAutoProtocol.MSG_AV_SETUP_RESPONSE,
                    body = AndroidAutoProtocol.buildAvSetupResponse(maxUnacked = 1, configCount = 1),
                )
            }
            AndroidAutoProtocol.MSG_AV_INPUT_OPEN_REQUEST -> {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_AV_INPUT,
                    messageId = AndroidAutoProtocol.MSG_AV_INPUT_OPEN_RESPONSE,
                    body = AndroidAutoProtocol.buildAvInputOpenResponse(sessionId = 0, status = 0),
                )
            }
        }
    }

    @Throws(IOException::class)
    private fun handleInputMessage(msg: AndroidAutoProtocol.AssembledMessage) {
        if (msg.messageId == AndroidAutoProtocol.MSG_INPUT_BINDING_REQUEST) {
            sendEncrypted(
                channelId = AndroidAutoProtocol.CH_INPUT,
                messageId = AndroidAutoProtocol.MSG_INPUT_BINDING_RESPONSE,
                body = AndroidAutoProtocol.buildInputBindingResponse(0),
            )
            LogBook.i("CARLINK-AA", "Input binding acknowledged")
        }
    }

    @Throws(IOException::class)
    private fun handleVideoMessage(msg: AndroidAutoProtocol.AssembledMessage) {
        when (msg.messageId) {
            AndroidAutoProtocol.MSG_AV_SETUP_REQUEST -> {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_VIDEO,
                    messageId = AndroidAutoProtocol.MSG_AV_SETUP_RESPONSE,
                    body = AndroidAutoProtocol.buildAvSetupResponse(maxUnacked = 8, configCount = videoPresets.size),
                )
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_VIDEO,
                    messageId = AndroidAutoProtocol.MSG_AV_VIDEO_FOCUS_INDICATION,
                    body = AndroidAutoProtocol.buildVideoFocusIndication(focused = true, unrequested = false),
                )
                LogBook.i("CARLINK-AA", "Video setup OK (configs=${videoPresets.size}), sent VIDEO_FOCUS(FOCUSED)")
            }
            AndroidAutoProtocol.MSG_AV_VIDEO_FOCUS_REQUEST -> {
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_VIDEO,
                    messageId = AndroidAutoProtocol.MSG_AV_VIDEO_FOCUS_INDICATION,
                    body = AndroidAutoProtocol.buildVideoFocusIndication(focused = true, unrequested = false),
                )
            }
            AndroidAutoProtocol.MSG_AV_START_INDICATION -> {
                val map = CarLifeProtocol.parseProto(msg.body)
                videoSessionId = CarLifeProtocol.protoInt(map, 1, 0L).toInt()
                val cfgIdx = CarLifeProtocol.protoInt(map, 2, 0L).toInt()
                if (cfgIdx in videoPresets.indices) {
                    activePreset = videoPresets[cfgIdx]
                    listener.onVideoFormatNegotiated(activePreset.width, activePreset.height, activePreset.fps)
                }
                state = State.STREAMING
                runCatching { socket?.soTimeout = 15_000 }
                listener.onStageChanged("streaming", "Android Auto 已连接（${activePreset.width}×${activePreset.height} · ${activePreset.fps}fps）")
                LogBook.i("CARLINK-AA", "Video stream started session=$videoSessionId cfgIdx=$cfgIdx (${activePreset.width}x${activePreset.height}@${activePreset.fps})")
            }
            AndroidAutoProtocol.MSG_AV_STOP_INDICATION -> {
                LogBook.i("CARLINK-AA", "Video stream stopped")
            }
            AndroidAutoProtocol.MSG_AV_MEDIA_WITH_TIMESTAMP,
            AndroidAutoProtocol.MSG_AV_MEDIA_INDICATION -> {
                val extracted = AndroidAutoProtocol.extractAvPayload(msg.messageId, msg.body) ?: return
                val (tsUs, rawAvc) = extracted
                val ackCount = 1
                sendEncrypted(
                    channelId = AndroidAutoProtocol.CH_VIDEO,
                    messageId = AndroidAutoProtocol.MSG_AV_MEDIA_ACK,
                    body = AndroidAutoProtocol.buildAvMediaAck(videoSessionId, ackCount),
                )
                val unit = avcParser.parse(rawAvc)
                if (unit.nals.isNotEmpty()) {
                    val seq = videoFramesReceived.incrementAndGet()
                    if (seq == 1L) {
                        LogBook.i(
                            "CARLINK-AA",
                            "First Android Auto H.264 AU (${rawAvc.size}B, key=${unit.isKeyFrame}, profile=${avcParser.profileLevelIdHex()})",
                        )
                    }
                    val tsNs = if (tsUs > 0L) tsUs * 1000L else System.nanoTime()
                    listener.onVideoAccessUnit(unit, tsNs)
                }
            }
        }
    }

    @Throws(IOException::class)
    private fun handleAudioMessage(
        msg: AndroidAutoProtocol.AssembledMessage,
        isTts: Boolean,
        sampleRate: Int,
        channels: Int,
    ) {
        when (msg.messageId) {
            AndroidAutoProtocol.MSG_AV_SETUP_REQUEST -> {
                sendEncrypted(
                    channelId = msg.channelId,
                    messageId = AndroidAutoProtocol.MSG_AV_SETUP_RESPONSE,
                    body = AndroidAutoProtocol.buildAvSetupResponse(maxUnacked = 4, configCount = 1),
                )
                listener.onAudioEvent(
                    CarLinkAudioEvent.Init(
                        isTts = isTts,
                        format = CarLinkAudioFormat(sampleRate = sampleRate, channels = channels, bitsPerSample = 16),
                    ),
                )
                LogBook.i("CARLINK-AA", "Audio ch=${msg.channelId} setup OK (${sampleRate}Hz ${channels}ch isTts=$isTts)")
            }
            AndroidAutoProtocol.MSG_AV_START_INDICATION -> {
                val map = CarLifeProtocol.parseProto(msg.body)
                val sid = CarLifeProtocol.protoInt(map, 1, 0L).toInt()
                when (msg.channelId) {
                    AndroidAutoProtocol.CH_AUDIO_MEDIA -> mediaAudioSessionId = sid
                    AndroidAutoProtocol.CH_AUDIO_SPEECH -> speechAudioSessionId = sid
                    AndroidAutoProtocol.CH_AUDIO_SYSTEM -> systemAudioSessionId = sid
                }
                listener.onAudioEvent(
                    CarLinkAudioEvent.Init(
                        isTts = isTts,
                        format = CarLinkAudioFormat(sampleRate = sampleRate, channels = channels, bitsPerSample = 16),
                    ),
                )
            }
            AndroidAutoProtocol.MSG_AV_STOP_INDICATION -> {
                listener.onAudioEvent(
                    CarLinkAudioEvent.Control(
                        isTts = isTts,
                        kind = if (isTts) ControlKind.END else ControlKind.STOP,
                    ),
                )
            }
            AndroidAutoProtocol.MSG_AV_MEDIA_WITH_TIMESTAMP,
            AndroidAutoProtocol.MSG_AV_MEDIA_INDICATION -> {
                val extracted = AndroidAutoProtocol.extractAvPayload(msg.messageId, msg.body) ?: return
                val (_, pcm) = extracted
                val sid = when (msg.channelId) {
                    AndroidAutoProtocol.CH_AUDIO_MEDIA -> mediaAudioSessionId
                    AndroidAutoProtocol.CH_AUDIO_SPEECH -> speechAudioSessionId
                    else -> systemAudioSessionId
                }
                sendEncrypted(
                    channelId = msg.channelId,
                    messageId = AndroidAutoProtocol.MSG_AV_MEDIA_ACK,
                    body = AndroidAutoProtocol.buildAvMediaAck(sid, 1),
                )
                if (pcm.isNotEmpty()) {
                    audioFramesReceived.incrementAndGet()
                    listener.onAudioEvent(CarLinkAudioEvent.Pcm(isTts = isTts, data = pcm))
                }
            }
        }
    }

    @Throws(IOException::class)
    private fun sendPlain(channelId: Int, messageId: Int, body: ByteArray, isControl: Boolean = false) {
        val frames = AndroidAutoProtocol.encodeMessageFrames(
            channelId = channelId,
            messageId = messageId,
            body = body,
            isControl = isControl,
            encrypt = null,
        )
        synchronized(writeLock) {
            val out = outStream ?: throw IOException("Android Auto socket not connected")
            for (f in frames) {
                out.write(f)
            }
            out.flush()
        }
    }

    /**
     * 严守 TLS 1.2 记录序号原子性：encrypt 与 socket write 必须在同一把 writeLock 内顺序执行，
     * 防止多线程并发触摸/夜间模式/视频 ACK 导致 TLS 记录乱序引发 bad_record_mac 断连。
     */
    @Throws(IOException::class)
    private fun sendEncrypted(channelId: Int, messageId: Int, body: ByteArray, isControl: Boolean = false) {
        synchronized(writeLock) {
            val tlsEngine = tls ?: throw IOException("AAP TLS engine not ready")
            val out = outStream ?: throw IOException("Android Auto socket not connected")
            val frames = AndroidAutoProtocol.encodeMessageFrames(
                channelId = channelId,
                messageId = messageId,
                body = body,
                isControl = isControl,
                encrypt = { chunk -> tlsEngine.encrypt(chunk) },
            )
            for (f in frames) {
                out.write(f)
            }
            out.flush()
        }
    }

    private fun closeConnection() {
        synchronized(writeLock) {
            runCatching { tls?.close() }
            tls = null
            outStream = null
        }
        runCatching { socket?.close() }
        socket = null
    }
}
