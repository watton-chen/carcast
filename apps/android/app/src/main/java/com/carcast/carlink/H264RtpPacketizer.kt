package com.carcast.carlink

import java.nio.charset.StandardCharsets

/**
 * RFC 6184 H.264 零转码 RTP 封包器（与 CarMode H264Rtp 1:1 对齐）：
 * - MTU 1200B（12B RTP 头 + <=1188B 负载），支持单 NAL 与 FU-A 分片
 * - IDR 关键帧自动前置缓存的 SPS + PPS
 * - 维护最近 512 个 RTP 包用于 RTCP NACK 瞬时重传
 * - 解析浏览器 RTCP PLI/FIR 并触发原厂关键帧请求
 * - 周期性生成 RTCP SR + SDES CNAME 同步包
 */
class H264RtpPacketizer(
    val ssrc: Int,
    initialSequence: Int = 1,
    private val sink: Sink,
) {
    interface Sink {
        fun send(packet: ByteArray)
        fun onPliRequested() {}
    }

    companion object {
        const val PAYLOAD_TYPE = 96
        const val MAX_RTP_PAYLOAD = 1188 // 1200 MTU - 12B RTP header
        const val HISTORY_LIMIT = 512
        private const val CNAME = "jycast-carlink"

        fun put16(buf: ByteArray, off: Int, value: Int) {
            buf[off] = ((value ushr 8) and 0xFF).toByte()
            buf[off + 1] = (value and 0xFF).toByte()
        }

        fun put32(buf: ByteArray, off: Int, value: Long) {
            buf[off] = ((value ushr 24) and 0xFF).toByte()
            buf[off + 1] = ((value ushr 16) and 0xFF).toByte()
            buf[off + 2] = ((value ushr 8) and 0xFF).toByte()
            buf[off + 3] = (value and 0xFF).toByte()
        }

        fun u16(buf: ByteArray, off: Int): Int =
            ((buf[off].toInt() and 0xFF) shl 8) or (buf[off + 1].toInt() and 0xFF)

        fun u32(buf: ByteArray, off: Int): Long =
            ((buf[off].toLong() and 0xFF) shl 24) or
                ((buf[off + 1].toLong() and 0xFF) shl 16) or
                ((buf[off + 2].toLong() and 0xFF) shl 8) or
                (buf[off + 3].toLong() and 0xFF)
    }

    private var sequence: Int = initialSequence and 0xFFFF
    var packetsSent: Long = 0L
        private set
    var octetsSent: Long = 0L
        private set
    var nackRetransmits: Long = 0L
        private set
    var pliRequests: Long = 0L
        private set

    private val history = object : LinkedHashMap<Int, ByteArray>(HISTORY_LIMIT + 16, 0.75f, false) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<Int, ByteArray>?): Boolean =
            size > HISTORY_LIMIT
    }

    @Synchronized
    fun sendAccessUnit(
        nals: List<ByteArray>,
        sps: ByteArray?,
        pps: ByteArray?,
        isKeyFrame: Boolean,
        rtpTimestamp90k: Long,
    ) {
        val toEmit = ArrayList<ByteArray>(nals.size + 2)
        if (isKeyFrame) {
            if (sps != null && sps.isNotEmpty()) toEmit.add(sps)
            if (pps != null && pps.isNotEmpty()) toEmit.add(pps)
        }
        for (nal in nals) {
            if (nal.isNotEmpty()) toEmit.add(nal)
        }
        if (toEmit.isEmpty()) return
        for (i in toEmit.indices) {
            val isLastNal = i == toEmit.lastIndex
            packetizeNal(toEmit[i], rtpTimestamp90k, isLastNal)
        }
    }

    private fun packetizeNal(nal: ByteArray, rtpTimestamp90k: Long, markerOnLast: Boolean) {
        if (nal.size <= MAX_RTP_PAYLOAD) {
            emitRtp(nal, 0, nal.size, rtpTimestamp90k, markerOnLast)
            return
        }
        val nalHeader = nal[0].toInt() and 0xFF
        val fNri = nalHeader and 0xE0
        val nalType = nalHeader and 0x1F
        val fuIndicator = (fNri or 28).toByte() // FU-A type = 28

        val maxFragPayload = MAX_RTP_PAYLOAD - 2 // 2 bytes FU-A header
        var offset = 1 // skip original 1-byte NAL header
        val totalRemaining = nal.size - 1
        var sent = 0
        while (sent < totalRemaining) {
            val chunk = minOf(maxFragPayload, totalRemaining - sent)
            val isStart = sent == 0
            val isEnd = sent + chunk >= totalRemaining
            val fuHeader = ((if (isStart) 0x80 else 0) or (if (isEnd) 0x40 else 0) or nalType).toByte()

            val pkt = ByteArray(12 + 2 + chunk)
            val seq = nextSequence()
            writeRtpHeader(pkt, seq, rtpTimestamp90k, markerOnLast && isEnd)
            pkt[12] = fuIndicator
            pkt[13] = fuHeader
            System.arraycopy(nal, offset, pkt, 14, chunk)
            recordAndSend(seq, pkt, 2 + chunk)

            offset += chunk
            sent += chunk
        }
    }

    private fun emitRtp(payload: ByteArray, offset: Int, len: Int, rtpTimestamp90k: Long, marker: Boolean) {
        val pkt = ByteArray(12 + len)
        val seq = nextSequence()
        writeRtpHeader(pkt, seq, rtpTimestamp90k, marker)
        System.arraycopy(payload, offset, pkt, 12, len)
        recordAndSend(seq, pkt, len)
    }

    private fun writeRtpHeader(pkt: ByteArray, seq: Int, ts: Long, marker: Boolean) {
        pkt[0] = 0x80.toByte()
        pkt[1] = (PAYLOAD_TYPE or if (marker) 0x80 else 0).toByte()
        put16(pkt, 2, seq)
        put32(pkt, 4, ts and 0xFFFFFFFFL)
        put32(pkt, 8, ssrc.toLong() and 0xFFFFFFFFL)
    }

    private fun nextSequence(): Int {
        val s = sequence
        sequence = (sequence + 1) and 0xFFFF
        return s
    }

    private fun recordAndSend(seq: Int, pkt: ByteArray, payloadLen: Int) {
        history[seq] = pkt
        packetsSent++
        octetsSent += payloadLen.toLong()
        sink.send(pkt)
    }

    /**
     * 处理来自浏览器 SRTP 轨道的 RTCP 复合包（支持 RFC 4585 NACK 与 PLI/FIR）。
     */
    @Synchronized
    fun handleRtcpFeedback(rtcp: ByteArray) {
        var offset = 0
        while (offset + 4 <= rtcp.size) {
            val vpx = rtcp[offset].toInt() and 0xFF
            if ((vpx ushr 6) != 2) break
            val fmt = vpx and 0x1F
            val pt = rtcp[offset + 1].toInt() and 0xFF
            val lenWords = u16(rtcp, offset + 2)
            val pktBytes = (lenWords + 1) * 4
            if (pktBytes < 4 || offset + pktBytes > rtcp.size) break

            when {
                // Generic NACK: PT=205 (RTPFB), FMT=1
                pt == 205 && fmt == 1 && pktBytes >= 16 -> {
                    var fciOff = offset + 12
                    while (fciOff + 4 <= offset + pktBytes) {
                        val pid = u16(rtcp, fciOff)
                        val blp = u16(rtcp, fciOff + 2)
                        retransmit(pid)
                        for (bit in 0 until 16) {
                            if ((blp and (1 shl bit)) != 0) {
                                retransmit((pid + 1 + bit) and 0xFFFF)
                            }
                        }
                        fciOff += 4
                    }
                }
                // PLI (PT=206, FMT=1) or FIR (PT=206, FMT=4)
                pt == 206 && (fmt == 1 || fmt == 4) -> {
                    pliRequests++
                    sink.onPliRequested()
                }
            }
            offset += pktBytes
        }
    }

    @Synchronized
    fun retransmit(seq: Int): Boolean {
        val pkt = history[seq and 0xFFFF] ?: return false
        nackRetransmits++
        sink.send(pkt)
        return true
    }

    @Synchronized
    fun sendSenderReport(wallClockMs: Long, rtpTimestamp90k: Long) {
        val cnameBytes = CNAME.toByteArray(StandardCharsets.US_ASCII)
        val sdesBody = 4 + 2 + cnameBytes.size + 1 // ssrc + item(type+len) + cname + END(0)
        val sdesPadded = ((sdesBody + 3) / 4) * 4
        val sdesTotal = 4 + sdesPadded
        val total = 28 + sdesTotal
        val out = ByteArray(total)

        // RTCP SR (PT=200, 28 bytes = 7 words -> length=6)
        out[0] = 0x80.toByte()
        out[1] = 200.toByte()
        put16(out, 2, 6)
        put32(out, 4, ssrc.toLong() and 0xFFFFFFFFL)
        val ntpSec = (wallClockMs / 1000L) + 2208988800L
        val ntpFrac = ((wallClockMs % 1000L) shl 32) / 1000L
        put32(out, 8, ntpSec)
        put32(out, 12, ntpFrac)
        put32(out, 16, rtpTimestamp90k and 0xFFFFFFFFL)
        put32(out, 20, packetsSent and 0xFFFFFFFFL)
        put32(out, 24, octetsSent and 0xFFFFFFFFL)

        // RTCP SDES (PT=202, SC=1)
        out[28] = 0x81.toByte()
        out[29] = 202.toByte()
        put16(out, 30, (sdesTotal / 4) - 1)
        put32(out, 32, ssrc.toLong() and 0xFFFFFFFFL)
        out[36] = 1 // CNAME
        out[37] = cnameBytes.size.toByte()
        System.arraycopy(cnameBytes, 0, out, 38, cnameBytes.size)
        sink.send(out)
    }
}
