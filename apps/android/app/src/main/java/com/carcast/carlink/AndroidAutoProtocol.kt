package com.carcast.carlink

import java.io.ByteArrayOutputStream
import java.io.EOFException
import java.io.IOException
import java.io.InputStream
import java.util.concurrent.ConcurrentHashMap

/**
 * Android Auto Projection Protocol (AAP v1.6) 纯 Kotlin 洁净实现：
 * - 多路复用二进制帧头编解码（ChannelId + Flags + 2/6 字节长度）与跨 16KB 多分片重组
 * - 控制 / 传感器 / 视频 / 媒体音频 / 语音播报 / 系统提示音 / 触控通道消息 ID 与 Protobuf 序列化
 */
object AndroidAutoProtocol {

    const val HEAD_UNIT_SERVER_PORT = 5277
    const val PROTOCOL_VERSION_MAJOR = 1
    const val PROTOCOL_VERSION_MINOR = 7
    const val MAX_FRAME_PAYLOAD_BYTES = 16 * 1024
    const val MAX_ASSEMBLED_MESSAGE_BYTES = 4 * 1024 * 1024

    // ---- Logical Channel IDs ----
    const val CH_CONTROL = 0
    const val CH_INPUT = 1
    const val CH_SENSOR = 2
    const val CH_VIDEO = 3
    const val CH_AUDIO_MEDIA = 4
    const val CH_AUDIO_SPEECH = 5
    const val CH_AUDIO_SYSTEM = 6
    const val CH_AV_INPUT = 7

    // ---- Frame Flags (Byte 1) ----
    const val FLAG_FRAME_MIDDLE = 0x00
    const val FLAG_FRAME_FIRST = 0x01
    const val FLAG_FRAME_LAST = 0x02
    const val FLAG_FRAME_BULK = FLAG_FRAME_FIRST or FLAG_FRAME_LAST // 0x03
    const val FLAG_MSG_SPECIFIC = 0x00
    const val FLAG_MSG_CONTROL = 0x04
    const val FLAG_PLAIN = 0x00
    const val FLAG_ENCRYPTED = 0x08

    // ---- Control Channel (CH 0) Message IDs ----
    const val MSG_VERSION_REQUEST = 0x0001
    const val MSG_VERSION_RESPONSE = 0x0002
    const val MSG_SSL_HANDSHAKE = 0x0003
    const val MSG_AUTH_COMPLETE = 0x0004
    const val MSG_SERVICE_DISCOVERY_REQUEST = 0x0005
    const val MSG_SERVICE_DISCOVERY_RESPONSE = 0x0006
    const val MSG_CHANNEL_OPEN_REQUEST = 0x0007
    const val MSG_CHANNEL_OPEN_RESPONSE = 0x0008
    const val MSG_PING_REQUEST = 0x000B
    const val MSG_PING_RESPONSE = 0x000C
    const val MSG_NAV_FOCUS_REQUEST = 0x000D
    const val MSG_NAV_FOCUS_RESPONSE = 0x000E
    const val MSG_SHUTDOWN_REQUEST = 0x000F
    const val MSG_SHUTDOWN_RESPONSE = 0x0010
    const val MSG_VOICE_SESSION_REQUEST = 0x0011
    const val MSG_AUDIO_FOCUS_REQUEST = 0x0012
    const val MSG_AUDIO_FOCUS_RESPONSE = 0x0013

    // ---- AV Channel (CH 3/4/5/6) Message IDs ----
    const val MSG_AV_MEDIA_WITH_TIMESTAMP = 0x0000
    const val MSG_AV_MEDIA_INDICATION = 0x0001
    const val MSG_AV_SETUP_REQUEST = 0x8000
    const val MSG_AV_START_INDICATION = 0x8001
    const val MSG_AV_STOP_INDICATION = 0x8002
    const val MSG_AV_SETUP_RESPONSE = 0x8003
    const val MSG_AV_MEDIA_ACK = 0x8004
    const val MSG_AV_INPUT_OPEN_REQUEST = 0x8005
    const val MSG_AV_INPUT_OPEN_RESPONSE = 0x8006
    const val MSG_AV_VIDEO_FOCUS_REQUEST = 0x8007
    const val MSG_AV_VIDEO_FOCUS_INDICATION = 0x8008

    // ---- Sensor Channel (CH 2) Message IDs ----
    const val MSG_SENSOR_START_REQUEST = 0x8001
    const val MSG_SENSOR_START_RESPONSE = 0x8002
    const val MSG_SENSOR_EVENT_INDICATION = 0x8003

    // ---- Input Channel (CH 1) Message IDs ----
    const val MSG_INPUT_EVENT_INDICATION = 0x8001
    const val MSG_INPUT_BINDING_REQUEST = 0x8002
    const val MSG_INPUT_BINDING_RESPONSE = 0x8003

    // ---- Protocol Enums ----
    const val AV_STREAM_AUDIO = 1
    const val AV_STREAM_VIDEO = 3

    const val AUDIO_TYPE_SPEECH = 1
    const val AUDIO_TYPE_SYSTEM = 2
    const val AUDIO_TYPE_MEDIA = 3

    const val VIDEO_RES_480P = 1  // 800x480
    const val VIDEO_RES_720P = 2  // 1280x720
    const val VIDEO_RES_1080P = 3 // 1920x1080

    const val VIDEO_FPS_30 = 1
    const val VIDEO_FPS_60 = 2

    const val AV_SETUP_STATUS_OK = 2
    const val VIDEO_FOCUS_FOCUSED = 1
    const val VIDEO_FOCUS_UNFOCUSED = 2

    const val SENSOR_NIGHT_DATA = 10
    const val SENSOR_DRIVING_STATUS = 13

    const val AUDIO_FOCUS_REQ_GAIN = 1
    const val AUDIO_FOCUS_REQ_GAIN_TRANSIENT = 2
    const val AUDIO_FOCUS_REQ_GAIN_NAVI = 3
    const val AUDIO_FOCUS_REQ_RELEASE = 4

    const val AUDIO_FOCUS_STATE_GAIN = 1
    const val AUDIO_FOCUS_STATE_GAIN_TRANSIENT = 2
    const val AUDIO_FOCUS_STATE_LOSS = 3
    const val AUDIO_FOCUS_STATE_GAIN_TRANSIENT_GUIDANCE_ONLY = 7

    const val TOUCH_ACTION_PRESS = 0
    const val TOUCH_ACTION_RELEASE = 1
    const val TOUCH_ACTION_DRAG = 2
    const val TOUCH_ACTION_POINTER_DOWN = 5
    const val TOUCH_ACTION_POINTER_UP = 6

    data class VideoPreset(
        val resolutionEnum: Int,
        val width: Int,
        val height: Int,
        val fpsEnum: Int,
        val fps: Int,
        val dpi: Int,
    )

    data class RawFrame(
        val channelId: Int,
        val flags: Int,
        val payload: ByteArray,
    ) {
        val isFirst: Boolean get() = (flags and FLAG_FRAME_FIRST) != 0
        val isLast: Boolean get() = (flags and FLAG_FRAME_LAST) != 0
        val isControl: Boolean get() = (flags and FLAG_MSG_CONTROL) != 0
        val isEncrypted: Boolean get() = (flags and FLAG_ENCRYPTED) != 0
    }

    data class AssembledMessage(
        val channelId: Int,
        val isControl: Boolean,
        val messageId: Int,
        val body: ByteArray,
    )

    data class TouchPoint(
        val x: Int,
        val y: Int,
        val pointerId: Int,
    )

    fun selectVideoPreset(requestedWidth: Int, requestedHeight: Int, requestedFps: Int): VideoPreset {
        val fpsEnum = if (requestedFps >= 45) VIDEO_FPS_60 else VIDEO_FPS_30
        val fps = if (fpsEnum == VIDEO_FPS_60) 60 else 30
        return when {
            requestedWidth >= 1600 || requestedHeight >= 900 -> VideoPreset(
                resolutionEnum = VIDEO_RES_1080P,
                width = 1920,
                height = 1080,
                fpsEnum = fpsEnum,
                fps = fps,
                dpi = 200,
            )
            requestedWidth >= 1000 || requestedHeight >= 600 -> VideoPreset(
                resolutionEnum = VIDEO_RES_720P,
                width = 1280,
                height = 720,
                fpsEnum = fpsEnum,
                fps = fps,
                dpi = 160,
            )
            else -> VideoPreset(
                resolutionEnum = VIDEO_RES_480P,
                width = 800,
                height = 480,
                fpsEnum = fpsEnum,
                fps = fps,
                dpi = 140,
            )
        }
    }

    @Throws(IOException::class)
    fun readRawFrame(input: InputStream): RawFrame {
        val hdr = ByteArray(4)
        readFully(input, hdr, 0, 4)
        val ch = hdr[0].toInt() and 0xFF
        val flags = hdr[1].toInt() and 0xFF
        val frameLen = ((hdr[2].toInt() and 0xFF) shl 8) or (hdr[3].toInt() and 0xFF)
        val isFirst = (flags and FLAG_FRAME_FIRST) != 0
        val isLast = (flags and FLAG_FRAME_LAST) != 0
        if (isFirst && !isLast) {
            // Multi-frame first chunk carries an extra 4-byte total message size header
            val totalHdr = ByteArray(4)
            readFully(input, totalHdr, 0, 4)
            val totalSize = readBe32(totalHdr, 0)
            if (totalSize < 0 || totalSize > MAX_ASSEMBLED_MESSAGE_BYTES) {
                throw IOException("AAP invalid multi-frame totalSize=$totalSize ch=$ch")
            }
        }
        if (frameLen > 65535) {
            throw IOException("AAP invalid frameLen=$frameLen ch=$ch")
        }
        val payload = ByteArray(frameLen)
        if (frameLen > 0) readFully(input, payload, 0, frameLen)
        return RawFrame(channelId = ch, flags = flags, payload = payload)
    }

    /**
     * 将单条消息（2 字节 msgId + body）按需要切分为 <= 16KB 的 AAP 帧并可选加密。
     */
    fun encodeMessageFrames(
        channelId: Int,
        messageId: Int,
        body: ByteArray,
        isControl: Boolean = false,
        encrypt: ((ByteArray) -> ByteArray)? = null,
    ): List<ByteArray> {
        val fullPlain = ByteArray(2 + body.size)
        fullPlain[0] = ((messageId ushr 8) and 0xFF).toByte()
        fullPlain[1] = (messageId and 0xFF).toByte()
        if (body.isNotEmpty()) {
            System.arraycopy(body, 0, fullPlain, 2, body.size)
        }

        val totalLen = fullPlain.size
        val baseFlags = (if (isControl) FLAG_MSG_CONTROL else FLAG_MSG_SPECIFIC) or
            (if (encrypt != null) FLAG_ENCRYPTED else FLAG_PLAIN)

        if (totalLen <= MAX_FRAME_PAYLOAD_BYTES) {
            val wirePayload = encrypt?.invoke(fullPlain) ?: fullPlain
            return listOf(buildSingleWireFrame(channelId, baseFlags or FLAG_FRAME_BULK, wirePayload, null))
        }

        val frames = ArrayList<ByteArray>((totalLen + MAX_FRAME_PAYLOAD_BYTES - 1) / MAX_FRAME_PAYLOAD_BYTES)
        var offset = 0
        while (offset < totalLen) {
            val end = (offset + MAX_FRAME_PAYLOAD_BYTES).coerceAtMost(totalLen)
            val chunk = fullPlain.copyOfRange(offset, end)
            val first = offset == 0
            val last = end == totalLen
            val frameType = when {
                first && last -> FLAG_FRAME_BULK
                first -> FLAG_FRAME_FIRST
                last -> FLAG_FRAME_LAST
                else -> FLAG_FRAME_MIDDLE
            }
            val wirePayload = encrypt?.invoke(chunk) ?: chunk
            frames += buildSingleWireFrame(
                channelId = channelId,
                flags = baseFlags or frameType,
                wirePayload = wirePayload,
                totalPlainSizeIfFirstFragment = if (first && !last) totalLen else null,
            )
            offset = end
        }
        return frames
    }

    private fun buildSingleWireFrame(
        channelId: Int,
        flags: Int,
        wirePayload: ByteArray,
        totalPlainSizeIfFirstFragment: Int?,
    ): ByteArray {
        val extra = if (totalPlainSizeIfFirstFragment != null) 4 else 0
        val out = ByteArray(4 + extra + wirePayload.size)
        out[0] = (channelId and 0xFF).toByte()
        out[1] = (flags and 0xFF).toByte()
        out[2] = ((wirePayload.size ushr 8) and 0xFF).toByte()
        out[3] = (wirePayload.size and 0xFF).toByte()
        if (totalPlainSizeIfFirstFragment != null) {
            out[4] = ((totalPlainSizeIfFirstFragment ushr 24) and 0xFF).toByte()
            out[5] = ((totalPlainSizeIfFirstFragment ushr 16) and 0xFF).toByte()
            out[6] = ((totalPlainSizeIfFirstFragment ushr 8) and 0xFF).toByte()
            out[7] = (totalPlainSizeIfFirstFragment and 0xFF).toByte()
        }
        if (wirePayload.isNotEmpty()) {
            System.arraycopy(wirePayload, 0, out, 4 + extra, wirePayload.size)
        }
        return out
    }

    /**
     * 按通道重组可能跨多个 16KB AAP 帧的完整消息。
     */
    class FrameAssembler {
        private val pending = ConcurrentHashMap<Int, ByteArrayOutputStream>()

        fun accept(frame: RawFrame, plainPayload: ByteArray): AssembledMessage? {
            val full: ByteArray = if (frame.isFirst && frame.isLast) {
                pending.remove(frame.channelId)
                plainPayload
            } else if (frame.isFirst) {
                val buf = ByteArrayOutputStream(plainPayload.size * 2)
                buf.write(plainPayload)
                pending[frame.channelId] = buf
                return null
            } else {
                val buf = pending[frame.channelId] ?: return null
                if (buf.size() + plainPayload.size > MAX_ASSEMBLED_MESSAGE_BYTES) {
                    pending.remove(frame.channelId)
                    return null
                }
                buf.write(plainPayload)
                if (!frame.isLast) return null
                pending.remove(frame.channelId)
                buf.toByteArray()
            }

            if (full.size < 2) return null
            val msgId = ((full[0].toInt() and 0xFF) shl 8) or (full[1].toInt() and 0xFF)
            val body = if (full.size > 2) full.copyOfRange(2, full.size) else ByteArray(0)
            return AssembledMessage(
                channelId = frame.channelId,
                isControl = frame.isControl,
                messageId = msgId,
                body = body,
            )
        }

        fun clear() {
            pending.clear()
        }
    }

    // ---- Message Payload Builders ----

    fun buildVersionRequestBody(
        major: Int = PROTOCOL_VERSION_MAJOR,
        minor: Int = PROTOCOL_VERSION_MINOR,
    ): ByteArray = byteArrayOf(
        ((major ushr 8) and 0xFF).toByte(),
        (major and 0xFF).toByte(),
        ((minor ushr 8) and 0xFF).toByte(),
        (minor and 0xFF).toByte(),
    )

    fun parseVersionResponse(body: ByteArray): Triple<Int, Int, Int>? {
        if (body.size < 6) return null
        val major = ((body[0].toInt() and 0xFF) shl 8) or (body[1].toInt() and 0xFF)
        val minor = ((body[2].toInt() and 0xFF) shl 8) or (body[3].toInt() and 0xFF)
        val status = ((body[4].toInt() and 0xFF) shl 8) or (body[5].toInt() and 0xFF)
        return Triple(major, minor, status)
    }

    fun buildAuthCompleteBody(status: Int = 0): ByteArray =
        CarLifeProtocol.fields(1 to status.toLong())

    fun buildVideoPresets(requestedWidth: Int, requestedHeight: Int, requestedFps: Int): List<VideoPreset> {
        val primary = selectVideoPreset(requestedWidth, requestedHeight, requestedFps)
        val candidates = listOf(
            primary,
            VideoPreset(VIDEO_RES_1080P, 1920, 1080, VIDEO_FPS_30, 30, 200),
            VideoPreset(VIDEO_RES_720P, 1280, 720, primary.fpsEnum, primary.fps, 160),
            VideoPreset(VIDEO_RES_720P, 1280, 720, VIDEO_FPS_30, 30, 160),
            VideoPreset(VIDEO_RES_480P, 800, 480, VIDEO_FPS_30, 30, 140),
        )
        val seen = HashSet<Pair<Int, Int>>()
        return candidates.filter { seen.add(it.resolutionEnum to it.fpsEnum) }
    }

    fun buildServiceDiscoveryResponse(preset: VideoPreset): ByteArray =
        buildServiceDiscoveryResponse(listOf(preset))

    fun buildServiceDiscoveryResponse(presets: List<VideoPreset>): ByteArray {
        val primary = presets.firstOrNull() ?: selectVideoPreset(1280, 720, 60)
        val touchCfg = CarLifeProtocol.fields(
            1 to primary.width.toLong(),
            2 to primary.height.toLong(),
            3 to 1L, // TouchScreenType.CAPACITIVE = 1
        )
        // InputSourceService.keycodes_supported is `repeated int32 [packed = true]` in AAP v1.7 proto2
        val packedKeycodes = ByteArrayOutputStream(16).apply {
            for (kc in intArrayOf(3, 4, 84, 85, 87, 88)) {
                CarLifeProtocol.writeVarint(this, kc.toLong())
            }
        }.toByteArray()
        val inputCh = CarLifeProtocol.join(
            CarLifeProtocol.bytesField(1, packedKeycodes),
            CarLifeProtocol.bytesField(2, touchCfg),
            CarLifeProtocol.varintField(5, 0L), // display_id = 0
        )
        val ch1Desc = CarLifeProtocol.join(
            CarLifeProtocol.varintField(1, CH_INPUT.toLong()),
            CarLifeProtocol.bytesField(4, inputCh),
        )

        val sensorCh = CarLifeProtocol.join(
            CarLifeProtocol.bytesField(1, CarLifeProtocol.fields(1 to SENSOR_DRIVING_STATUS.toLong())),
            CarLifeProtocol.bytesField(1, CarLifeProtocol.fields(1 to SENSOR_NIGHT_DATA.toLong())),
        )
        val ch2Desc = CarLifeProtocol.join(
            CarLifeProtocol.varintField(1, CH_SENSOR.toLong()),
            CarLifeProtocol.bytesField(2, sensorCh),
        )

        val videoParts = ArrayList<ByteArray>(presets.size + 4)
        videoParts += CarLifeProtocol.varintField(1, AV_STREAM_VIDEO.toLong())
        for (p in presets) {
            val videoCfg = CarLifeProtocol.fields(
                1 to p.resolutionEnum.toLong(),
                2 to p.fpsEnum.toLong(),
                3 to 0L, // width_margin
                4 to 0L, // height_margin
                5 to p.dpi.toLong(),
                6 to 0L, // decoder_additional_depth
                8 to 10_000L, // pixel_aspect_ratio_e4 = 1.0000
                10 to AV_STREAM_VIDEO.toLong(), // MediaCodecType.MEDIA_CODEC_VIDEO_H264_BP = 3
            )
            videoParts += CarLifeProtocol.bytesField(4, videoCfg)
        }
        videoParts += CarLifeProtocol.varintField(5, 1L) // available_while_in_call = true
        videoParts += CarLifeProtocol.varintField(6, 0L) // display_id = 0
        videoParts += CarLifeProtocol.varintField(7, 0L) // DisplayType.DISPLAY_TYPE_MAIN = 0
        val videoAvCh = CarLifeProtocol.join(*videoParts.toTypedArray())
        val ch3Desc = CarLifeProtocol.join(
            CarLifeProtocol.varintField(1, CH_VIDEO.toLong()),
            CarLifeProtocol.bytesField(3, videoAvCh),
        )

        fun audioAvChannel(channelId: Int, audioType: Int, sampleRate: Int, channels: Int): ByteArray {
            val cfg = CarLifeProtocol.fields(
                1 to sampleRate.toLong(),
                2 to 16L,
                3 to channels.toLong(),
            )
            val av = CarLifeProtocol.join(
                CarLifeProtocol.varintField(1, AV_STREAM_AUDIO.toLong()),
                CarLifeProtocol.varintField(2, audioType.toLong()),
                CarLifeProtocol.bytesField(3, cfg),
                CarLifeProtocol.varintField(5, 1L), // available_while_in_call = true
            )
            return CarLifeProtocol.join(
                CarLifeProtocol.varintField(1, channelId.toLong()),
                CarLifeProtocol.bytesField(3, av),
            )
        }

        val ch4Desc = audioAvChannel(CH_AUDIO_MEDIA, AUDIO_TYPE_MEDIA, 48_000, 2)
        val ch5Desc = audioAvChannel(CH_AUDIO_SPEECH, AUDIO_TYPE_SPEECH, 16_000, 1)
        val ch6Desc = audioAvChannel(CH_AUDIO_SYSTEM, AUDIO_TYPE_SYSTEM, 16_000, 1)

        // MediaSourceService (ch=7 Microphone input, 16kHz 16-bit mono PCM) expected by AA v1.7
        val micCfg = CarLifeProtocol.fields(1 to 16_000L, 2 to 16L, 3 to 1L)
        val micSource = CarLifeProtocol.join(
            CarLifeProtocol.varintField(1, AV_STREAM_AUDIO.toLong()),
            CarLifeProtocol.bytesField(2, micCfg),
            CarLifeProtocol.varintField(3, 1L), // available_while_in_call = true
        )
        val ch7Desc = CarLifeProtocol.join(
            CarLifeProtocol.varintField(1, CH_AV_INPUT.toLong()),
            CarLifeProtocol.bytesField(5, micSource),
        )

        val pingCfg = CarLifeProtocol.fields(
            1 to 3000L, // timeout_ms
            2 to 1000L, // interval_ms
            3 to 200L,  // high_latency_threshold_ms
            4 to 5L,    // tracked_ping_count
        )
        val connCfg = CarLifeProtocol.bytesField(1, pingCfg)

        val headUnitInfo = CarLifeProtocol.join(
            CarLifeProtocol.textField(1, "JYCast"),
            CarLifeProtocol.textField(2, "Universal"),
            CarLifeProtocol.textField(3, "2026"),
            CarLifeProtocol.textField(4, "2026122400000001"),
            CarLifeProtocol.textField(5, "JYCast"),
            CarLifeProtocol.textField(6, "JYCast WebCockpit"),
            CarLifeProtocol.textField(7, "2206"),
            CarLifeProtocol.textField(8, "2.2.6"),
        )

        return CarLifeProtocol.join(
            CarLifeProtocol.bytesField(1, ch1Desc),
            CarLifeProtocol.bytesField(1, ch2Desc),
            CarLifeProtocol.bytesField(1, ch3Desc),
            CarLifeProtocol.bytesField(1, ch4Desc),
            CarLifeProtocol.bytesField(1, ch5Desc),
            CarLifeProtocol.bytesField(1, ch6Desc),
            CarLifeProtocol.bytesField(1, ch7Desc),
            CarLifeProtocol.textField(2, "JYCast"),
            CarLifeProtocol.textField(3, "Universal"),
            CarLifeProtocol.textField(4, "2026"),
            CarLifeProtocol.textField(5, "2026122400000001"),
            CarLifeProtocol.varintField(6, 0L), // DriverPosition.DRIVER_POSITION_LEFT = 0
            CarLifeProtocol.textField(7, "JYCast"),
            CarLifeProtocol.textField(8, "JYCast WebCockpit"),
            CarLifeProtocol.textField(9, "2206"),
            CarLifeProtocol.textField(10, "2.2.6"),
            CarLifeProtocol.textField(14, "JY Cast Cockpit"),
            CarLifeProtocol.varintField(15, 0L), // probe_for_support = false
            CarLifeProtocol.bytesField(16, connCfg),
            CarLifeProtocol.bytesField(17, headUnitInfo),
        )
    }

    fun buildAvInputOpenResponse(sessionId: Int = 0, status: Int = 0): ByteArray =
        CarLifeProtocol.fields(
            1 to sessionId.toLong(),
            2 to status.toLong(),
        )

    fun buildChannelOpenResponse(status: Int = 0): ByteArray =
        CarLifeProtocol.fields(1 to status.toLong())

    fun buildPingResponse(timestamp: Long): ByteArray =
        CarLifeProtocol.fields(1 to timestamp)

    fun buildNavFocusResponse(focusType: Int = 2): ByteArray =
        CarLifeProtocol.fields(1 to focusType.toLong())

    fun buildAudioFocusResponse(focusState: Int): ByteArray =
        CarLifeProtocol.fields(1 to focusState.toLong())

    fun mapAudioFocusRequestToState(requestType: Int): Int = when (requestType) {
        AUDIO_FOCUS_REQ_GAIN -> AUDIO_FOCUS_STATE_GAIN
        AUDIO_FOCUS_REQ_GAIN_TRANSIENT -> AUDIO_FOCUS_STATE_GAIN_TRANSIENT
        AUDIO_FOCUS_REQ_GAIN_NAVI -> AUDIO_FOCUS_STATE_GAIN_TRANSIENT_GUIDANCE_ONLY
        AUDIO_FOCUS_REQ_RELEASE -> AUDIO_FOCUS_STATE_LOSS
        else -> AUDIO_FOCUS_STATE_GAIN
    }

    fun buildAvSetupResponse(maxUnacked: Int = 8, configCount: Int = 1): ByteArray {
        val parts = ArrayList<ByteArray>(configCount.coerceAtLeast(1) + 2)
        parts += CarLifeProtocol.varintField(1, AV_SETUP_STATUS_OK.toLong())
        parts += CarLifeProtocol.varintField(2, maxUnacked.toLong())
        for (i in 0 until configCount.coerceAtLeast(1)) {
            parts += CarLifeProtocol.varintField(3, i.toLong())
        }
        return CarLifeProtocol.join(*parts.toTypedArray())
    }

    fun buildAvMediaAck(sessionId: Int, count: Int = 1): ByteArray =
        CarLifeProtocol.fields(
            1 to sessionId.toLong(),
            2 to count.toLong(),
        )

    fun buildVideoFocusIndication(focused: Boolean = true, unrequested: Boolean = false): ByteArray =
        CarLifeProtocol.join(
            CarLifeProtocol.varintField(1, (if (focused) VIDEO_FOCUS_FOCUSED else VIDEO_FOCUS_UNFOCUSED).toLong()),
            CarLifeProtocol.varintField(2, if (unrequested) 1L else 0L),
        )

    fun buildSensorStartResponse(status: Int = 0): ByteArray =
        CarLifeProtocol.fields(1 to status.toLong())

    fun buildDrivingStatusEvent(status: Int = 0): ByteArray {
        val drivingStatus = CarLifeProtocol.fields(1 to status.toLong())
        return CarLifeProtocol.bytesField(13, drivingStatus)
    }

    fun buildNightModeEvent(isNight: Boolean): ByteArray {
        val nightMode = CarLifeProtocol.fields(1 to if (isNight) 1L else 0L)
        return CarLifeProtocol.bytesField(10, nightMode)
    }

    fun buildInputBindingResponse(status: Int = 0): ByteArray =
        CarLifeProtocol.fields(1 to status.toLong())

    fun buildTouchEventIndication(
        timestampMicros: Long,
        points: List<TouchPoint>,
        actionIndex: Int,
        touchAction: Int,
    ): ByteArray {
        val parts = ArrayList<ByteArray>(points.size + 2)
        for (p in points) {
            val loc = CarLifeProtocol.fields(
                1 to p.x.coerceAtLeast(0).toLong(),
                2 to p.y.coerceAtLeast(0).toLong(),
                3 to p.pointerId.coerceAtLeast(0).toLong(),
            )
            parts += CarLifeProtocol.bytesField(1, loc)
        }
        parts += CarLifeProtocol.varintField(2, actionIndex.coerceAtLeast(0).toLong())
        parts += CarLifeProtocol.varintField(3, touchAction.toLong())
        val touchEvent = CarLifeProtocol.join(*parts.toTypedArray())
        return CarLifeProtocol.join(
            CarLifeProtocol.varintField(1, timestampMicros),
            CarLifeProtocol.bytesField(3, touchEvent),
        )
    }

    /**
     * 提取 AV_MEDIA_WITH_TIMESTAMP (0x0000) 或 AV_MEDIA_INDICATION (0x0001) 的裸音视频载荷。
     * 返回 (timestampUs, payload)。
     */
    fun extractAvPayload(messageId: Int, body: ByteArray): Pair<Long, ByteArray>? {
        return when (messageId) {
            MSG_AV_MEDIA_WITH_TIMESTAMP -> {
                if (body.size <= 8) return null
                val ts = readBe64(body, 0)
                ts to body.copyOfRange(8, body.size)
            }
            MSG_AV_MEDIA_INDICATION -> {
                if (body.isEmpty()) return null
                0L to body
            }
            else -> null
        }
    }

    private fun readFully(input: InputStream, dst: ByteArray, offset: Int, len: Int) {
        var pos = offset
        var rem = len
        while (rem > 0) {
            val n = input.read(dst, pos, rem)
            if (n < 0) throw EOFException("Stream closed while reading AAP frame")
            pos += n
            rem -= n
        }
    }

    private fun readBe32(buf: ByteArray, off: Int): Int =
        ((buf[off].toInt() and 0xFF) shl 24) or
            ((buf[off + 1].toInt() and 0xFF) shl 16) or
            ((buf[off + 2].toInt() and 0xFF) shl 8) or
            (buf[off + 3].toInt() and 0xFF)

    private fun readBe64(buf: ByteArray, off: Int): Long =
        ((buf[off].toLong() and 0xFF) shl 56) or
            ((buf[off + 1].toLong() and 0xFF) shl 48) or
            ((buf[off + 2].toLong() and 0xFF) shl 40) or
            ((buf[off + 3].toLong() and 0xFF) shl 32) or
            ((buf[off + 4].toLong() and 0xFF) shl 24) or
            ((buf[off + 5].toLong() and 0xFF) shl 16) or
            ((buf[off + 6].toLong() and 0xFF) shl 8) or
            (buf[off + 7].toLong() and 0xFF)
}
