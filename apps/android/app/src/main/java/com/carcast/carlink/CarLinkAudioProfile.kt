package com.carcast.carlink

import java.io.IOException
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.min

/**
 * 5 大厂商 CarLife 音频配置文件与统一 48kHz 立体声 PCM 混音重采样器（与 CarMode AudioProfile/AudioProtocol/ProjectionPcm 1:1 对齐）。
 */
enum class CarLinkAudioProfile(val supportsMic: Boolean) {
    UNSUPPORTED(false),
    OPPO_8_6_8_260(true),
    VIVO_8_8_4_273(true),
    XIAOMI_PCM_V1(true),
    HONOR_8_8_5_274(true),
    ANDROID_AUTO_PCM(true),
    PCM_V1_COMPATIBILITY(false);

    companion object {
        fun select(source: CarLinkSourceProfile): CarLinkAudioProfile = when (source) {
            CarLinkSourceProfile.OPPO -> OPPO_8_6_8_260
            CarLinkSourceProfile.VIVO -> VIVO_8_8_4_273
            CarLinkSourceProfile.XIAOMI -> XIAOMI_PCM_V1
            CarLinkSourceProfile.HONOR -> HONOR_8_8_5_274
            CarLinkSourceProfile.ANDROID_AUTO -> ANDROID_AUTO_PCM
            CarLinkSourceProfile.FLYME, CarLinkSourceProfile.SAMSUNG, CarLinkSourceProfile.AUTO -> PCM_V1_COMPATIBILITY
        }
    }
}

data class CarLinkAudioFormat(
    val sampleRate: Int,
    val channels: Int,
    val bitsPerSample: Int,
) {
    val isSupported: Boolean
        get() = sampleRate in 8000..96000 && (channels == 1 || channels == 2) && (bitsPerSample == 16 || bitsPerSample == 0)

    fun bytesPerSecond(): Int = sampleRate * channels.coerceIn(1, 2) * 2
}

sealed class CarLinkAudioEvent {
    data class Init(val isTts: Boolean, val format: CarLinkAudioFormat) : CarLinkAudioEvent()
    data class Pcm(val isTts: Boolean, val data: ByteArray) : CarLinkAudioEvent()
    data class Control(val isTts: Boolean, val kind: ControlKind) : CarLinkAudioEvent()
}

enum class ControlKind { STOP, PAUSE, RESUME, END }

object CarLinkAudioProtocol {

    @Throws(IOException::class)
    fun parse(
        profile: CarLinkAudioProfile,
        isTts: Boolean,
        msgId: Int,
        rawBody: ByteArray,
        decrypt: (ByteArray) -> ByteArray,
    ): CarLinkAudioEvent? {
        if (profile == CarLinkAudioProfile.UNSUPPORTED) {
            throw IOException("未识别到受支持的车联音频配置")
        }
        val initId = if (isTts) CarLifeProtocol.MSG_TTS_INIT else CarLifeProtocol.MSG_MEDIA_INIT
        val pcmId = if (isTts) CarLifeProtocol.MSG_TTS_DATA else CarLifeProtocol.MSG_MEDIA_DATA
        return when (msgId) {
            initId -> {
                val plain = decrypt(rawBody)
                val map = CarLifeProtocol.parseProto(plain)
                val sr = CarLifeProtocol.protoInt(map, 1, 48000L).toInt()
                val rawCh = CarLifeProtocol.protoInt(map, 2, 2L).toInt()
                val channels = when (rawCh) {
                    1, 4 -> 1 // 1 or AudioFormat.CHANNEL_OUT_MONO(4)
                    2, 12 -> 2 // 2 or AudioFormat.CHANNEL_OUT_STEREO(12)
                    else -> if (rawCh <= 1) 1 else 2
                }
                val rawBits = CarLifeProtocol.protoInt(map, 3, 16L).toInt()
                val bits = if (rawBits == 2 || rawBits == 16) 16 else rawBits
                val fmt = CarLinkAudioFormat(sampleRate = sr, channels = channels, bitsPerSample = bits)
                if (!fmt.isSupported) {
                    throw IOException("Unsupported CarLink audio format $sr/$channels/$bits")
                }
                CarLinkAudioEvent.Init(isTts = isTts, format = fmt)
            }
            pcmId -> {
                if (rawBody.isEmpty()) return null
                // 对齐 CarMode 3.7 AudioProtocol.parse [145]：MEDIA_DATA(0x30006) 是明文 PCM（不走 AES），仅 TTS_DATA(0x40003) 走 AES 解密
                val plain = if (isTts) decrypt(rawBody) else rawBody
                if (plain.isEmpty()) return null
                CarLinkAudioEvent.Pcm(isTts = isTts, data = plain)
            }
            CarLifeProtocol.MSG_TTS_END -> CarLinkAudioEvent.Control(isTts = true, kind = ControlKind.END)
            CarLifeProtocol.MSG_MEDIA_STOP -> CarLinkAudioEvent.Control(isTts = false, kind = ControlKind.STOP)
            CarLifeProtocol.MSG_MEDIA_PAUSE -> CarLinkAudioEvent.Control(isTts = false, kind = ControlKind.PAUSE)
            CarLifeProtocol.MSG_MEDIA_RESUME -> CarLinkAudioEvent.Control(isTts = false, kind = ControlKind.RESUME)
            else -> null
        }
    }
}

/**
 * 将 CarLife 媒体流（7242/9240）与导航播报流（7243/9241）重采样为统一 48kHz 立体声 16-bit PCM，
 * 并按 20ms（960 frames = 3840 bytes）严格切片输出给 Opus 编码器（低延迟、防堆积爆音）。
 */
class CarLinkPcmMixer {

    companion object {
        const val TARGET_SAMPLE_RATE = 48_000
        const val TARGET_CHANNELS = 2
        const val BLOCK_FRAMES = 960 // 20ms @ 48kHz
        const val BLOCK_BYTES = BLOCK_FRAMES * TARGET_CHANNELS * 2 // 3840 bytes
        private const val MAX_QUEUED_BLOCKS = 12 // 240ms hard cap to prevent drift/crackling

        fun normalizeTo48kStereo(pcm: ByteArray, fmt: CarLinkAudioFormat): ByteArray {
            val bytesPerSample = 2
            val inChannels = if (fmt.channels <= 1) 1 else 2
            val frameSize = inChannels * bytesPerSample
            val inFrames = pcm.size / frameSize
            if (inFrames <= 0) return ByteArray(0)
            if (fmt.sampleRate == TARGET_SAMPLE_RATE && inChannels == 2) {
                return if (pcm.size == inFrames * frameSize) pcm else pcm.copyOf(inFrames * frameSize)
            }
            val inBuf = ByteBuffer.wrap(pcm).order(ByteOrder.LITTLE_ENDIAN)
            val outFrames = ((inFrames.toLong() * TARGET_SAMPLE_RATE) / fmt.sampleRate.coerceAtLeast(8000)).toInt()
            if (outFrames <= 0) return ByteArray(0)
            val out = ByteArray(outFrames * 4)
            val outBuf = ByteBuffer.wrap(out).order(ByteOrder.LITTLE_ENDIAN)
            val ratio = fmt.sampleRate.toDouble() / TARGET_SAMPLE_RATE.toDouble()
            for (o in 0 until outFrames) {
                val srcPos = o * ratio
                val idx0 = srcPos.toInt().coerceIn(0, inFrames - 1)
                val idx1 = (idx0 + 1).coerceAtMost(inFrames - 1)
                val frac = srcPos - idx0
                val l0: Int
                val r0: Int
                val l1: Int
                val r1: Int
                if (inChannels == 1) {
                    val s0 = inBuf.getShort(idx0 * 2).toInt()
                    val s1 = inBuf.getShort(idx1 * 2).toInt()
                    l0 = s0; r0 = s0; l1 = s1; r1 = s1
                } else {
                    l0 = inBuf.getShort(idx0 * 4).toInt()
                    r0 = inBuf.getShort(idx0 * 4 + 2).toInt()
                    l1 = inBuf.getShort(idx1 * 4).toInt()
                    r1 = inBuf.getShort(idx1 * 4 + 2).toInt()
                }
                val l = (l0 + (l1 - l0) * frac).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                val r = (r0 + (r1 - r0) * frac).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                outBuf.putShort(o * 4, l.toShort())
                outBuf.putShort(o * 4 + 2, r.toShort())
            }
            return out
        }
    }

    private class StreamQueue(var format: CarLinkAudioFormat) {
        private val ring = ByteArray(BLOCK_BYTES * MAX_QUEUED_BLOCKS)
        private var readPos = 0
        private var writePos = 0
        private var count = 0

        fun availableBytes(): Int = count

        fun clear() {
            readPos = 0
            writePos = 0
            count = 0
        }

        fun pushPcm(rawPcm: ByteArray) {
            val normalized = normalizeTo48kStereo(rawPcm, format)
            if (normalized.isEmpty()) return
            // Drop oldest full block if overflowing to preserve real-time low latency
            if (count + normalized.size > ring.size) {
                val overflow = (count + normalized.size) - ring.size
                val drop = min(count, ((overflow + 3) / 4) * 4)
                readPos = (readPos + drop) % ring.size
                count -= drop
            }
            val toWrite = min(normalized.size, ring.size - count)
            val startSrc = normalized.size - toWrite
            val firstPart = min(toWrite, ring.size - writePos)
            System.arraycopy(normalized, startSrc, ring, writePos, firstPart)
            if (toWrite > firstPart) {
                System.arraycopy(normalized, startSrc + firstPart, ring, 0, toWrite - firstPart)
            }
            writePos = (writePos + toWrite) % ring.size
            count += toWrite
        }

        fun readInto(dst: ByteArray, len: Int): Int {
            val n = min(len, count)
            if (n <= 0) return 0
            val firstPart = min(n, ring.size - readPos)
            System.arraycopy(ring, readPos, dst, 0, firstPart)
            if (n > firstPart) {
                System.arraycopy(ring, 0, dst, firstPart, n - firstPart)
            }
            readPos = (readPos + n) % ring.size
            count -= n
            return n
        }
    }

    private val lock = Any()
    private val mediaQueue = StreamQueue(CarLinkAudioFormat(48_000, 2, 16))
    private val ttsQueue = StreamQueue(CarLinkAudioFormat(16_000, 1, 16))
    private val mediaScratch = ByteArray(BLOCK_BYTES)
    private val ttsScratch = ByteArray(BLOCK_BYTES)

    fun accept(event: CarLinkAudioEvent) = synchronized(lock) {
        val q = if (event is CarLinkAudioEvent.Init && event.isTts ||
            event is CarLinkAudioEvent.Pcm && event.isTts ||
            event is CarLinkAudioEvent.Control && event.isTts
        ) ttsQueue else mediaQueue

        when (event) {
            is CarLinkAudioEvent.Init -> {
                q.format = event.format
                q.clear()
            }
            is CarLinkAudioEvent.Pcm -> q.pushPcm(event.data)
            is CarLinkAudioEvent.Control -> {
                if (event.kind == ControlKind.STOP || event.kind == ControlKind.END || event.kind == ControlKind.PAUSE) {
                    q.clear()
                }
            }
        }
    }

    fun hasBlockReady(): Boolean = synchronized(lock) {
        mediaQueue.availableBytes() >= BLOCK_BYTES || ttsQueue.availableBytes() >= BLOCK_BYTES
    }

    /**
     * 拉取恰好 20ms (3840B) 的 48kHz 立体声 16-bit LE PCM 混音块；不足一块返回 null。
     */
    fun pollBlock(muteTts: Boolean = false): ByteArray? = synchronized(lock) {
        val hasMedia = mediaQueue.availableBytes() >= BLOCK_BYTES
        val hasTts = !muteTts && ttsQueue.availableBytes() >= BLOCK_BYTES
        if (!hasMedia && !hasTts) return null

        val out = ByteArray(BLOCK_BYTES)
        val mediaLen = if (hasMedia) mediaQueue.readInto(mediaScratch, BLOCK_BYTES) else 0
        val ttsLen = if (!muteTts && ttsQueue.availableBytes() > 0) ttsQueue.readInto(ttsScratch, BLOCK_BYTES) else 0

        if (mediaLen == BLOCK_BYTES && ttsLen == 0) {
            System.arraycopy(mediaScratch, 0, out, 0, BLOCK_BYTES)
            return out
        }
        if (ttsLen == BLOCK_BYTES && mediaLen == 0) {
            System.arraycopy(ttsScratch, 0, out, 0, BLOCK_BYTES)
            return out
        }

        val mBuf = ByteBuffer.wrap(mediaScratch).order(ByteOrder.LITTLE_ENDIAN)
        val tBuf = ByteBuffer.wrap(ttsScratch).order(ByteOrder.LITTLE_ENDIAN)
        val oBuf = ByteBuffer.wrap(out).order(ByteOrder.LITTLE_ENDIAN)
        val totalSamples = BLOCK_BYTES / 2
        for (i in 0 until totalSamples) {
            val ms = if (i * 2 + 1 < mediaLen) mBuf.getShort(i * 2).toInt() else 0
            val ts = if (i * 2 + 1 < ttsLen) tBuf.getShort(i * 2).toInt() else 0
            // Soft duck media by 40% during active TTS voice prompts
            val mixed = if (ttsLen > 0) ((ms * 6) / 10) + ts else ms
            val clamped = mixed.coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
            oBuf.putShort(i * 2, clamped.toShort())
        }
        out
    }

    fun clear() = synchronized(lock) {
        mediaQueue.clear()
        ttsQueue.clear()
    }
}
