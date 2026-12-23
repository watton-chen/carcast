package com.carcast.carlink

import android.graphics.Bitmap
import android.graphics.ImageFormat
import android.graphics.Rect
import android.graphics.YuvImage
import android.media.MediaCodec
import android.media.MediaFormat
import com.carcast.util.LogBook
import java.io.ByteArrayOutputStream
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.concurrent.thread

/**
 * 老旧车机纯 ES5 `/carlink/compat` 兜底桥接器（按需懒启动，正常 WebRTC 期间零开销）：
 * 仅当有老旧浏览器在 5 秒内轮询 `/api/carlink/compat/frame.jpg` 或 `/audio.pcm` 时才激活软解抽帧与 240ms PCM 缓冲。
 */
class CarLinkCompatBridge {
    private val active = AtomicBoolean(false)
    private val lastClientTouchMs = AtomicLong(0L)
    @Volatile private var latestJpeg: ByteArray? = null
    @Volatile private var latestJpegSeq: Long = 0L

    private val pcmLock = Any()
    private val pcmChunks = ArrayDeque<ByteArray>(16)
    private var pcmQueuedBytes = 0

    private val nalLock = Any()
    private var pendingKeyUnit: AvcAccessUnitParser.ParsedUnit? = null
    private var decoderThread: Thread? = null

    fun markClientActive() {
        lastClientTouchMs.set(System.currentTimeMillis())
        if (active.compareAndSet(false, true)) {
            startDecoderLoop()
        }
    }

    fun isClientActive(): Boolean =
        active.get() && (System.currentTimeMillis() - lastClientTouchMs.get() < 6000L)

    fun offerVideo(unit: AvcAccessUnitParser.ParsedUnit) {
        if (!isClientActive()) return
        if (!unit.isKeyFrame && latestJpeg != null) return
        synchronized(nalLock) {
            pendingKeyUnit = unit
        }
    }

    fun offerPcmBlock(pcm48kStereo: ByteArray) {
        if (!isClientActive()) return
        synchronized(pcmLock) {
            while (pcmQueuedBytes + pcm48kStereo.size > 48_000 * 4) { // cap at 1s
                val dropped = pcmChunks.removeFirstOrNull() ?: break
                pcmQueuedBytes -= dropped.size
            }
            pcmChunks.addLast(pcm48kStereo.copyOf())
            pcmQueuedBytes += pcm48kStereo.size
        }
    }

    fun getLatestJpeg(): Pair<Long, ByteArray?> {
        markClientActive()
        return latestJpegSeq to latestJpeg
    }

    fun drainPcmBatch(maxBytes: Int = 48_000 * 4 * 240 / 1000): ByteArray {
        markClientActive()
        synchronized(pcmLock) {
            if (pcmChunks.isEmpty()) return ByteArray(0)
            val out = ByteArrayOutputStream(minOf(pcmQueuedBytes, maxBytes))
            while (pcmChunks.isNotEmpty() && out.size() < maxBytes) {
                val chunk = pcmChunks.removeFirst()
                pcmQueuedBytes -= chunk.size
                out.write(chunk)
            }
            return out.toByteArray()
        }
    }

    fun stop() {
        active.set(false)
        decoderThread?.interrupt()
        decoderThread = null
        latestJpeg = null
        synchronized(pcmLock) {
            pcmChunks.clear()
            pcmQueuedBytes = 0
        }
        synchronized(nalLock) {
            pendingKeyUnit = null
        }
    }

    private fun startDecoderLoop() {
        decoderThread = thread(name = "CarLink-CompatDec", isDaemon = true) {
            var codec: MediaCodec? = null
            var configured = false
            try {
                while (active.get()) {
                    if (System.currentTimeMillis() - lastClientTouchMs.get() > 8000L) {
                        active.set(false)
                        break
                    }
                    val unit = synchronized(nalLock) {
                        val u = pendingKeyUnit
                        pendingKeyUnit = null
                        u
                    }
                    if (unit == null) {
                        Thread.sleep(60)
                        continue
                    }
                    if (!configured && unit.sps != null && unit.pps != null) {
                        val fmt = MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, 1280, 720)
                        fmt.setInteger(MediaFormat.KEY_COLOR_FORMAT, android.media.MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
                        codec = MediaCodec.createDecoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
                        codec.configure(fmt, null, null, 0)
                        codec.start()
                        configured = true
                    }
                    val dec = codec ?: continue
                    val auBytes = buildAnnexB(unit)
                    val inIdx = dec.dequeueInputBuffer(15_000)
                    if (inIdx >= 0) {
                        dec.getInputBuffer(inIdx)?.apply {
                            clear()
                            put(auBytes)
                        }
                        dec.queueInputBuffer(inIdx, 0, auBytes.size, System.nanoTime() / 1000L, 0)
                    }
                    val info = MediaCodec.BufferInfo()
                    val outIdx = dec.dequeueOutputBuffer(info, 25_000)
                    if (outIdx >= 0) {
                        try {
                            val img = dec.getOutputImage(outIdx)
                            if (img != null) {
                                val jpeg = imageToJpeg(img, 76)
                                if (jpeg != null) {
                                    latestJpeg = jpeg
                                    latestJpegSeq++
                                }
                                img.close()
                            }
                        } finally {
                            dec.releaseOutputBuffer(outIdx, false)
                        }
                    }
                }
            } catch (e: Throwable) {
                LogBook.w("CARLINK-COMPAT", "Compat decoder exited: ${e.message}")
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

    private fun buildAnnexB(unit: AvcAccessUnitParser.ParsedUnit): ByteArray {
        val out = ByteArrayOutputStream(32768)
        fun writeNal(nal: ByteArray) {
            out.write(0); out.write(0); out.write(0); out.write(1)
            out.write(nal)
        }
        if (unit.isKeyFrame) {
            unit.sps?.let { writeNal(it) }
            unit.pps?.let { writeNal(it) }
        }
        for (n in unit.nals) writeNal(n)
        return out.toByteArray()
    }

    private fun imageToJpeg(image: android.media.Image, quality: Int): ByteArray? {
        if (image.format != ImageFormat.YUV_420_888) return null
        val w = image.width
        val h = image.height
        val nv21 = ByteArray(w * h * 3 / 2)
        val yPlane = image.planes[0]
        val uPlane = image.planes[1]
        val vPlane = image.planes[2]
        val yBuf = yPlane.buffer
        val uBuf = uPlane.buffer
        val vBuf = vPlane.buffer
        val yRowStride = yPlane.rowStride
        var dst = 0
        for (r in 0 until h) {
            yBuf.position(r * yRowStride)
            yBuf.get(nv21, dst, w)
            dst += w
        }
        val uvRowStride = vPlane.rowStride
        val uvPixStride = vPlane.pixelStride
        for (r in 0 until h / 2) {
            for (c in 0 until w / 2) {
                val idx = r * uvRowStride + c * uvPixStride
                nv21[dst++] = vBuf.get(idx)
                nv21[dst++] = uBuf.get(idx)
            }
        }
        val out = ByteArrayOutputStream(40_000)
        YuvImage(nv21, ImageFormat.NV21, w, h, null).compressToJpeg(Rect(0, 0, w, h), quality, out)
        return out.toByteArray()
    }
}
