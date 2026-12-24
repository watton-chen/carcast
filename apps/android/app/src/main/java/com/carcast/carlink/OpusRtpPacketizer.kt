package com.carcast.carlink

import android.media.MediaCodec
import android.media.MediaFormat
import com.carcast.util.LogBook
import java.nio.charset.StandardCharsets
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * Opus RTP + RFC 2198 RED 冗余封包器（与 CarMode OpusRtp 1:1 对齐）：
 * - Opus Payload Type = 111（48kHz / 2ch / 20ms）
 * - RED Payload Type = 112（每包顺带前一帧 Opus，车机 Wi-Fi 丢单包时 Chromium NetEQ 无缝恢复、零爆音）
 */
class OpusRtpPacketizer(
    val ssrc: Int,
    initialSequence: Int = 1,
    private val sink: (ByteArray) -> Unit,
) {
    companion object {
        const val PT_OPUS = 111
        const val PT_RED = 112
        const val MAX_RTP_PAYLOAD = 1188
        private const val CNAME = "jycast-carlink"

        fun acceptsRed(answerSdp: String?): Boolean {
            if (answerSdp.isNullOrBlank()) return false
            val lines = answerSdp.split(Regex("\\r?\\n"))
            var inAudio = false
            var hasPayload112 = false
            var hasRtpmap112 = false
            for (raw in lines) {
                val line = raw.trim()
                if (line.startsWith("m=")) {
                    inAudio = line.startsWith("m=audio ") && !line.startsWith("m=audio 0 ")
                    if (inAudio) {
                        val parts = line.split(Regex(" +"))
                        for (i in 3 until parts.size) {
                            if (parts[i] == "112") hasPayload112 = true
                        }
                    }
                    continue
                }
                if (inAudio && line.equals("a=rtpmap:112 red/48000/2", ignoreCase = true)) {
                    hasRtpmap112 = true
                }
            }
            return hasPayload112 && hasRtpmap112
        }
    }

    private var sequence: Int = initialSequence and 0xFFFF
    var packetsSent: Long = 0L
        private set
    var octetsSent: Long = 0L
        private set
    @Volatile
    var redEnabled: Boolean = false
        private set

    private var previousPayload: ByteArray? = null
    private var previousTimestamp: Long = 0L

    @Synchronized
    fun setRedundancy(enabled: Boolean) {
        redEnabled = enabled
        previousPayload = null
    }

    @Synchronized
    fun sendFrame(opusFrame: ByteArray, rtpTimestamp48k: Long) {
        require(opusFrame.size <= MAX_RTP_PAYLOAD) { "Opus packet exceeds RTP bound (${opusFrame.size})" }
        val prev = previousPayload
        val tsDelta = (rtpTimestamp48k - previousTimestamp) and 0xFFFFFFFFL
        val useRed = redEnabled &&
            prev != null &&
            tsDelta in 1L..16383L &&
            prev.size <= 1023 &&
            (5 + prev.size + opusFrame.size) <= MAX_RTP_PAYLOAD

        val isFirst = packetsSent == 0L
        val seq = sequence
        sequence = (sequence + 1) and 0xFFFF

        val pkt: ByteArray
        val payloadLen: Int
        if (useRed && prev != null) {
            payloadLen = 5 + prev.size + opusFrame.size
            pkt = ByteArray(12 + payloadLen)
            pkt[0] = 0x80.toByte()
            pkt[1] = (PT_RED or if (isFirst) 0x80 else 0).toByte()
            H264RtpPacketizer.put16(pkt, 2, seq)
            H264RtpPacketizer.put32(pkt, 4, rtpTimestamp48k and 0xFFFFFFFFL)
            H264RtpPacketizer.put32(pkt, 8, ssrc.toLong() and 0xFFFFFFFFL)
            // RFC 2198 redundant block header (4 bytes): F=1 | PT=111 (0xEF), 14-bit tsOffset, 10-bit blockLen
            pkt[12] = (0x80 or PT_OPUS).toByte()
            pkt[13] = ((tsDelta ushr 6) and 0xFF).toByte()
            pkt[14] = ((((tsDelta and 0x3F) shl 2) or ((prev.size.toLong() ushr 8) and 0x03)) and 0xFF).toByte()
            pkt[15] = (prev.size and 0xFF).toByte()
            // Primary block header (1 byte): F=0 | PT=111
            pkt[16] = PT_OPUS.toByte()
            System.arraycopy(prev, 0, pkt, 17, prev.size)
            System.arraycopy(opusFrame, 0, pkt, 17 + prev.size, opusFrame.size)
        } else {
            payloadLen = opusFrame.size
            pkt = ByteArray(12 + payloadLen)
            pkt[0] = 0x80.toByte()
            pkt[1] = (PT_OPUS or if (isFirst) 0x80 else 0).toByte()
            H264RtpPacketizer.put16(pkt, 2, seq)
            H264RtpPacketizer.put32(pkt, 4, rtpTimestamp48k and 0xFFFFFFFFL)
            H264RtpPacketizer.put32(pkt, 8, ssrc.toLong() and 0xFFFFFFFFL)
            System.arraycopy(opusFrame, 0, pkt, 12, opusFrame.size)
        }

        packetsSent++
        octetsSent += payloadLen.toLong()
        sink(pkt)

        if (redEnabled) {
            previousPayload = opusFrame.copyOf()
            previousTimestamp = rtpTimestamp48k
        }
    }

    @Synchronized
    fun sendSenderReport(wallClockMs: Long, rtpTimestamp48k: Long) {
        val cnameBytes = CNAME.toByteArray(StandardCharsets.US_ASCII)
        val sdesBody = 4 + 2 + cnameBytes.size + 1
        val sdesPadded = ((sdesBody + 3) / 4) * 4
        val sdesTotal = 4 + sdesPadded
        val out = ByteArray(28 + sdesTotal)
        out[0] = 0x80.toByte()
        out[1] = 200.toByte()
        H264RtpPacketizer.put16(out, 2, 6)
        H264RtpPacketizer.put32(out, 4, ssrc.toLong() and 0xFFFFFFFFL)
        val ntpSec = (wallClockMs / 1000L) + 2208988800L
        val ntpFrac = ((wallClockMs % 1000L) shl 32) / 1000L
        H264RtpPacketizer.put32(out, 8, ntpSec)
        H264RtpPacketizer.put32(out, 12, ntpFrac)
        H264RtpPacketizer.put32(out, 16, rtpTimestamp48k and 0xFFFFFFFFL)
        H264RtpPacketizer.put32(out, 20, packetsSent and 0xFFFFFFFFL)
        H264RtpPacketizer.put32(out, 24, octetsSent and 0xFFFFFFFFL)

        out[28] = 0x81.toByte()
        out[29] = 202.toByte()
        H264RtpPacketizer.put16(out, 30, (sdesTotal / 4) - 1)
        H264RtpPacketizer.put32(out, 32, ssrc.toLong() and 0xFFFFFFFFL)
        out[36] = 1
        out[37] = cnameBytes.size.toByte()
        System.arraycopy(cnameBytes, 0, out, 38, cnameBytes.size)
        sink(out)
    }
}

/**
 * 基于 Android 系统原生 MediaCodec("audio/opus") 的 20ms 实时 Opus 编码器（零额外 .so，48kHz 立体声 96kbps）。
 */
class CarLinkOpusEncoder(
    private val mixer: CarLinkPcmMixer,
    private val onEncodedPacket: (ByteArray) -> Unit,
) {
    private val running = AtomicBoolean(false)
    @Volatile var muteTts: Boolean = false
    @Volatile var lastError: String? = null
        private set
    private var worker: Thread? = null

    fun start() {
        if (!running.compareAndSet(false, true)) return
        lastError = null
        worker = thread(name = "CarLink-OpusEnc", isDaemon = true) {
            runLoop()
        }
    }

    fun stop() {
        if (!running.compareAndSet(true, false)) return
        worker?.interrupt()
        try {
            worker?.join(600)
        } catch (_: InterruptedException) {
            Thread.currentThread().interrupt()
        }
        worker = null
    }

    private fun runLoop() {
        var codec: MediaCodec? = null
        try {
            val format = MediaFormat.createAudioFormat("audio/opus", 48_000, 2).apply {
                setInteger(MediaFormat.KEY_BIT_RATE, 96_000)
                setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, CarLinkPcmMixer.BLOCK_BYTES)
            }
            codec = MediaCodec.createEncoderByType("audio/opus")
            codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            codec.start()

            val info = MediaCodec.BufferInfo()
            var ptsUs = 0L
            var encodedCount = 0L
            LogBook.i("CARLINK-AUD", "Android MediaCodec Opus encoder started (48kHz stereo 96kbps 20ms)")

            while (running.get()) {
                val block = mixer.pollBlock(muteTts = muteTts)
                if (block != null) {
                    val inIdx = codec.dequeueInputBuffer(8_000)
                    if (inIdx >= 0) {
                        val inBuf = codec.getInputBuffer(inIdx)
                        if (inBuf != null) {
                            inBuf.clear()
                            inBuf.put(block)
                            codec.queueInputBuffer(inIdx, 0, block.size, ptsUs, 0)
                            ptsUs += 20_000L
                        }
                    }
                } else {
                    try {
                        Thread.sleep(4)
                    } catch (_: InterruptedException) {
                        break
                    }
                }

                // Drain all ready Opus frames immediately
                while (running.get()) {
                    val outIdx = codec.dequeueOutputBuffer(info, 0)
                    if (outIdx < 0) break
                    val isConfig = (info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG) != 0
                    if (!isConfig && info.size > 0) {
                        val outBuf = codec.getOutputBuffer(outIdx)
                        if (outBuf != null) {
                            outBuf.position(info.offset)
                            outBuf.limit(info.offset + info.size)
                            val packet = ByteArray(info.size)
                            outBuf.get(packet)
                            encodedCount++
                            if (encodedCount == 1L) {
                                LogBook.i("CARLINK-AUD", "First Opus frame encoded (${packet.size}B)")
                            }
                            onEncodedPacket(packet)
                        }
                    }
                    codec.releaseOutputBuffer(outIdx, false)
                }
            }
        } catch (e: Throwable) {
            if (running.get()) {
                lastError = "${e.javaClass.simpleName}: ${e.message}"
                LogBook.w("CARLINK-AUD", "Opus encoder failed: $lastError")
            }
        } finally {
            try {
                codec?.stop()
            } catch (_: Throwable) {
            }
            try {
                codec?.release()
            } catch (_: Throwable) {
            }
        }
    }
}
