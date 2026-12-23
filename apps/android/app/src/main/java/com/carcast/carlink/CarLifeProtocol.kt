package com.carcast.carlink

import java.io.ByteArrayOutputStream
import java.io.EOFException
import java.io.IOException
import java.io.InputStream
import java.nio.charset.StandardCharsets

/**
 * CarLife 4.0 7 通道帧协议与轻量 Protobuf 编解码器（与 CarMode 3.7 1:1 对齐）。
 */
object CarLifeProtocol {

    enum class Channel(val port: Int, val headerBytes: Int, val maxBodyBytes: Int) {
        CMD(7240, 8, 32767),
        VIDEO(8240, 12, 4 * 1024 * 1024),
        MEDIA(9240, 12, 512 * 1024),
        TTS(9241, 12, 512 * 1024),
        VR(9242, 12, 256 * 1024),
        TOUCH(9340, 8, 32767),
        DATA(9440, 8, 32767),
    }

    // ---- CMD Message IDs ----
    const val MSG_HU_PROTOCOL_VERSION = 0x00018001
    const val MSG_MD_PROTOCOL_VERSION_MATCH_STATUS = 0x00010002
    const val MSG_HU_INFO = 0x00018003
    const val MSG_MD_INFO = 0x00010004
    const val MSG_HU_VIDEO_ENCODER_INIT = 0x00018007
    const val MSG_MD_VIDEO_ENCODER_INIT_DONE = 0x00010008
    const val MSG_HU_VIDEO_ENCODER_START = 0x00018009
    const val MSG_HU_VIDEO_ENCODER_PAUSE = 0x0001800A
    const val MSG_HU_VIDEO_ENCODER_I_FRAME_REQUEST = 0x0001800B
    const val MSG_HU_VIDEO_ENCODER_FRAME_RATE_CHANGE = 0x0001800C
    const val MSG_MD_VIDEO_ENCODER_FRAME_RATE_DONE = 0x0001000D
    const val MSG_MD_PHONE_IDLE = 0x00010016
    const val MSG_MD_RECEIVER_HOME = 0x00010021
    const val MSG_MD_MIC_RECORD_END = 0x00010023
    const val MSG_HU_STATISTIC_INFO = 0x00018027
    const val MSG_HU_AUTHEN_REQUEST = 0x00018048
    const val MSG_MD_AUTHEN_RESPONSE = 0x00010049
    const val MSG_HU_AUTHEN_RESULT = 0x0001804A
    const val MSG_MD_AUTHEN_RESULT = 0x0001004B
    const val MSG_MD_FEATURE_CONFIG_REQUEST = 0x00010051
    const val MSG_HU_FEATURE_CONFIG_RESPONSE = 0x00018052
    const val MSG_MD_RSA_PUBLIC_KEY_REQUEST = 0x0001006A
    const val MSG_HU_RSA_PUBLIC_KEY_RESPONSE = 0x0001806B
    const val MSG_MD_AES_KEY_SEND_REQUEST = 0x0001006C
    const val MSG_HU_AES_KEY_SEND_RESPONSE = 0x0001806D
    const val MSG_MD_ENCRYPT_READY = 0x0001006E

    // ---- VIDEO / MEDIA / TTS / TOUCH Message IDs ----
    const val MSG_VIDEO_DATA = 0x00020001
    const val MSG_MEDIA_INIT = 0x00030001
    const val MSG_MEDIA_STOP = 0x00030002
    const val MSG_MEDIA_PAUSE = 0x00030003
    const val MSG_MEDIA_RESUME = 0x00030004
    const val MSG_MEDIA_DATA = 0x00030006
    const val MSG_TTS_INIT = 0x00040001
    const val MSG_TTS_END = 0x00040002
    const val MSG_TTS_DATA = 0x00040003
    const val MSG_TOUCH_MULTI = 0x00068001
    const val MSG_TOUCH_DOWN = 0x00068002
    const val MSG_TOUCH_UP = 0x00068003
    const val MSG_TOUCH_MOVE = 0x00068004

    data class Frame(
        val id: Int,
        val body: ByteArray,
        val timestamp: Int = 0,
    )

    fun hex(id: Int): String = "0x%08X".format(id)

    @Throws(IOException::class)
    fun readFrame(input: InputStream, channel: Channel): Frame {
        val hdr = ByteArray(channel.headerBytes)
        readFully(input, hdr, 0, hdr.size)
        val length: Int
        val timestamp: Int
        val id: Int
        if (channel.headerBytes == 8) {
            length = ((hdr[0].toInt() and 0xFF) shl 8) or (hdr[1].toInt() and 0xFF)
            timestamp = 0
            id = readBe32(hdr, 4)
        } else {
            length = readBe32(hdr, 0)
            timestamp = readBe32(hdr, 4)
            id = readBe32(hdr, 8)
        }
        if (length < 0 || length > channel.maxBodyBytes) {
            throw IOException("CarLife ${channel.name} invalid frame length=$length id=${hex(id)}")
        }
        val body = ByteArray(length)
        if (length > 0) readFully(input, body, 0, length)
        return Frame(id = id, body = body, timestamp = timestamp)
    }

    fun encodeFrame(channel: Channel, frame: Frame): ByteArray {
        val len = frame.body.size
        val out = ByteArray(channel.headerBytes + len)
        if (channel.headerBytes == 8) {
            out[0] = ((len ushr 8) and 0xFF).toByte()
            out[1] = (len and 0xFF).toByte()
            out[2] = 0
            out[3] = 0
            writeBe32(out, 4, frame.id)
        } else {
            writeBe32(out, 0, len)
            writeBe32(out, 4, frame.timestamp)
            writeBe32(out, 8, frame.id)
        }
        if (len > 0) System.arraycopy(frame.body, 0, out, channel.headerBytes, len)
        return out
    }

    private fun readFully(input: InputStream, dst: ByteArray, offset: Int, len: Int) {
        var pos = offset
        var rem = len
        while (rem > 0) {
            val n = input.read(dst, pos, rem)
            if (n < 0) throw EOFException("Stream closed while reading CarLife frame")
            pos += n
            rem -= n
        }
    }

    private fun readBe32(buf: ByteArray, off: Int): Int =
        ((buf[off].toInt() and 0xFF) shl 24) or
            ((buf[off + 1].toInt() and 0xFF) shl 16) or
            ((buf[off + 2].toInt() and 0xFF) shl 8) or
            (buf[off + 3].toInt() and 0xFF)

    private fun writeBe32(buf: ByteArray, off: Int, value: Int) {
        buf[off] = ((value ushr 24) and 0xFF).toByte()
        buf[off + 1] = ((value ushr 16) and 0xFF).toByte()
        buf[off + 2] = ((value ushr 8) and 0xFF).toByte()
        buf[off + 3] = (value and 0xFF).toByte()
    }

    // ---- Lightweight Protobuf Wire Helpers ----

    fun writeVarint(out: ByteArrayOutputStream, value: Long) {
        var v = value
        while (true) {
            if ((v and 0x7FL.inv()) == 0L) {
                out.write(v.toInt())
                return
            }
            out.write(((v.toInt() and 0x7F) or 0x80))
            v = v ushr 7
        }
    }

    fun varintField(fieldNumber: Int, value: Long): ByteArray {
        val out = ByteArrayOutputStream(12)
        writeVarint(out, ((fieldNumber shl 3) or 0).toLong())
        writeVarint(out, value)
        return out.toByteArray()
    }

    fun fields(vararg pairs: Pair<Int, Long>): ByteArray {
        val out = ByteArrayOutputStream(pairs.size * 6)
        for ((num, value) in pairs) {
            writeVarint(out, ((num shl 3) or 0).toLong())
            writeVarint(out, value)
        }
        return out.toByteArray()
    }

    fun textField(fieldNumber: Int, text: String): ByteArray =
        bytesField(fieldNumber, text.toByteArray(StandardCharsets.UTF_8))

    fun bytesField(fieldNumber: Int, payload: ByteArray): ByteArray {
        val out = ByteArrayOutputStream(payload.size + 10)
        writeVarint(out, ((fieldNumber shl 3) or 2).toLong())
        writeVarint(out, payload.size.toLong())
        out.write(payload)
        return out.toByteArray()
    }

    fun join(vararg parts: ByteArray): ByteArray {
        val total = parts.sumOf { it.size }
        val out = ByteArray(total)
        var pos = 0
        for (p in parts) {
            System.arraycopy(p, 0, out, pos, p.size)
            pos += p.size
        }
        return out
    }

    data class ProtoValue(
        val varint: Long? = null,
        val bytes: ByteArray? = null,
    )

    fun parseProto(bytes: ByteArray): Map<Int, ProtoValue> {
        val map = LinkedHashMap<Int, ProtoValue>()
        var pos = 0
        while (pos < bytes.size) {
            val (tag, next1) = readVarint(bytes, pos) ?: break
            pos = next1
            val fieldNum = (tag ushr 3).toInt()
            val wireType = (tag and 0x7L).toInt()
            when (wireType) {
                0 -> {
                    val (v, next2) = readVarint(bytes, pos) ?: break
                    pos = next2
                    map[fieldNum] = ProtoValue(varint = v)
                }
                1 -> {
                    if (pos + 8 > bytes.size) break
                    pos += 8
                }
                2 -> {
                    val (lenLong, next2) = readVarint(bytes, pos) ?: break
                    val len = lenLong.toInt()
                    if (len < 0 || next2 + len > bytes.size) break
                    val slice = bytes.copyOfRange(next2, next2 + len)
                    pos = next2 + len
                    map[fieldNum] = ProtoValue(bytes = slice)
                }
                5 -> {
                    if (pos + 4 > bytes.size) break
                    pos += 4
                }
                else -> break
            }
        }
        return map
    }

    fun protoInt(map: Map<Int, ProtoValue>, field: Int, defaultValue: Long = -1L): Long =
        map[field]?.varint ?: defaultValue

    fun protoString(map: Map<Int, ProtoValue>, field: Int): String {
        val b = map[field]?.bytes ?: return ""
        return String(b, StandardCharsets.UTF_8)
    }

    private fun readVarint(bytes: ByteArray, start: Int): Pair<Long, Int>? {
        var result = 0L
        var shift = 0
        var idx = start
        while (idx < bytes.size && shift < 64) {
            val b = bytes[idx++].toInt() and 0xFF
            result = result or ((b and 0x7F).toLong() shl shift)
            if ((b and 0x80) == 0) return result to idx
            shift += 7
        }
        return null
    }
}

/**
 * H.264 Annex-B 原始码流解析器（零解码提取 SPS/PPS 与帧类型，直接供 H264Rtp 封包）。
 */
class AvcAccessUnitParser {
    @Volatile var sps: ByteArray? = null
        private set
    @Volatile var pps: ByteArray? = null
        private set

    data class ParsedUnit(
        val nals: List<ByteArray>,
        val sps: ByteArray?,
        val pps: ByteArray?,
        val isKeyFrame: Boolean,
    )

    fun parse(annexB: ByteArray): ParsedUnit {
        val rawNals = splitAnnexBNals(annexB)
        var isIdr = false
        val payloadNals = ArrayList<ByteArray>(rawNals.size)
        for (nal in rawNals) {
            if (nal.isEmpty()) continue
            val nalType = nal[0].toInt() and 0x1F
            when (nalType) {
                7 -> sps = nal.copyOf()
                8 -> pps = nal.copyOf()
                5 -> {
                    isIdr = true
                    payloadNals.add(nal)
                }
                else -> payloadNals.add(nal)
            }
        }
        return ParsedUnit(
            nals = payloadNals,
            sps = sps,
            pps = pps,
            isKeyFrame = isIdr,
        )
    }

    fun profileLevelIdHex(): String {
        val s = sps
        return if (s != null && s.size >= 4) {
            "%02x%02x%02x".format(s[1].toInt() and 0xFF, s[2].toInt() and 0xFF, s[3].toInt() and 0xFF)
        } else {
            "42e01f"
        }
    }

    fun reset() {
        sps = null
        pps = null
    }

    companion object {
        fun splitAnnexBNals(data: ByteArray): List<ByteArray> {
            val nals = ArrayList<ByteArray>(4)
            var i = 0
            val n = data.size
            var nalStart = -1
            while (i < n) {
                val scLen = startCodeLen(data, i)
                if (scLen > 0) {
                    if (nalStart >= 0 && i > nalStart) {
                        nals.add(data.copyOfRange(nalStart, i))
                    }
                    i += scLen
                    nalStart = i
                } else {
                    i++
                }
            }
            if (nalStart >= 0 && nalStart < n) {
                nals.add(data.copyOfRange(nalStart, n))
            } else if (nalStart < 0 && n > 0) {
                // Single raw NAL without Annex-B prefix
                nals.add(data.copyOf())
            }
            return nals
        }

        private fun startCodeLen(data: ByteArray, idx: Int): Int {
            val n = data.size
            if (idx + 3 <= n && data[idx] == 0.toByte() && data[idx + 1] == 0.toByte()) {
                if (data[idx + 2] == 1.toByte()) return 3
                if (idx + 4 <= n && data[idx + 2] == 0.toByte() && data[idx + 3] == 1.toByte()) return 4
            }
            return 0
        }
    }
}
