package com.carcast.carlink

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioFormat
import android.media.AudioManager
import android.media.AudioTrack
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import com.carcast.util.LogBook
import java.io.Closeable
import java.util.ArrayDeque
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import kotlin.math.max

/**
 * 车机浏览器 ↔ 手机/蓝牙音频所有权仲裁（与 CarMode 3.7 1:1 一致）：
 * 只有当用户选择车机出声、车机 WebRTC 已连接、车机浏览器真实确认 `<audio>` 已解锁且正在收到音频包、
 * 且 Opus 编码器无异常时，才静音手机/蓝牙本地回放；任一条件不满足则由手机/蓝牙无缝接管，杜绝双端静音或双端重音。
 */
object CarLinkAudioOwnership {
    fun shouldMuteLocalReplay(
        browserAudioPreferred: Boolean,
        browserConnected: Boolean,
        browserAudioConfirmedActive: Boolean,
        opusEncoderHasError: Boolean,
    ): Boolean {
        if (!browserAudioPreferred) return false
        if (!browserConnected) return false
        if (!browserAudioConfirmedActive) return false
        if (opusEncoderHasError) return false
        return true
    }

    fun replayUsageFor(sourceProfile: CarLinkSourceProfile, isTts: Boolean): Int {
        if (isTts) {
            return if (sourceProfile == CarLinkSourceProfile.XIAOMI || sourceProfile == CarLinkSourceProfile.HONOR) {
                AudioAttributes.USAGE_ASSISTANT
            } else {
                AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE
            }
        }
        // OPPO / vivo 原厂车联及 Android Auto 会二次内录 USAGE_MEDIA，采用 USAGE_UNKNOWN + ALLOW_CAPTURE_BY_NONE 杜绝回声环路
        return if (
            sourceProfile == CarLinkSourceProfile.OPPO ||
            sourceProfile == CarLinkSourceProfile.VIVO ||
            sourceProfile == CarLinkSourceProfile.ANDROID_AUTO
        ) {
            AudioAttributes.USAGE_UNKNOWN
        } else {
            AudioAttributes.USAGE_MEDIA
        }
    }
}

/**
 * 原厂手车互联本机/车载蓝牙双轨（MEDIA + TTS）AudioTrack 回放引擎（与 CarMode 3.7 AudioPlayback 1:1 对齐）：
 * - 当 OPPO Car+ / CarLife+ / CarWith / Jovi 接管系统音频并转发到本机 9240/9241 通道后，
 *   通过设置 ALLOW_CAPTURE_BY_NONE（及 OPPO/vivo 专用 USAGE_UNKNOWN）在手机扬声器或车载蓝牙无回声回放；
 * - 当车机浏览器确认真实出声（remoteMuted = true）时自动静默释放轨道，断连或切回手机/蓝牙时毫秒级无缝恢复。
 */
class CarLinkAudioPlayback(
    context: Context,
    private val sourceProfile: CarLinkSourceProfile,
) : Closeable {

    private val appContext = context.applicationContext
    private val audioManager = appContext.getSystemService(Context.AUDIO_SERVICE) as? AudioManager
    private val closed = AtomicBoolean(false)
    private val ttsSpeaking = AtomicBoolean(false)
    private val routeGeneration = AtomicLong(0L)

    @Volatile
    private var remoteMutedFlag: Boolean = false

    @Volatile
    private var ttsMutedFlag: Boolean = false

    val isRemoteMuted: Boolean
        get() = remoteMutedFlag

    val mediaBytesPlayed = AtomicLong(0L)
    val ttsBytesPlayed = AtomicLong(0L)

    private val deviceCallback = object : AudioDeviceCallback() {
        override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>?) {
            routeGeneration.incrementAndGet()
        }

        override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>?) {
            routeGeneration.incrementAndGet()
        }
    }

    private val mediaLane = Lane(name = "MEDIA", isTts = false)
    private val ttsLane = Lane(name = "TTS", isTts = true)

    init {
        runCatching {
            audioManager?.registerAudioDeviceCallback(deviceCallback, Handler(Looper.getMainLooper()))
        }
        mediaLane.start()
        ttsLane.start()
    }

    fun setRemoteMuted(muted: Boolean) {
        if (remoteMutedFlag == muted) return
        remoteMutedFlag = muted
        mediaLane.onMuteChanged()
        ttsLane.onMuteChanged()
        LogBook.i(
            "CARLINK-AUD",
            "AUDIO_BROWSER_OUTPUT remoteMuted=$muted (local phone/BT replay ${if (muted) "paused" else "active"})",
        )
    }

    fun setTtsMuted(muted: Boolean) {
        if (ttsMutedFlag == muted) return
        ttsMutedFlag = muted
        ttsLane.onMuteChanged()
    }

    fun accept(event: CarLinkAudioEvent) {
        if (closed.get()) return
        val isTts = when (event) {
            is CarLinkAudioEvent.Init -> event.isTts
            is CarLinkAudioEvent.Pcm -> event.isTts
            is CarLinkAudioEvent.Control -> event.isTts
        }
        if (isTts) {
            ttsLane.offer(event)
        } else {
            mediaLane.offer(event)
        }
    }

    override fun close() {
        if (!closed.compareAndSet(false, true)) return
        runCatching { audioManager?.unregisterAudioDeviceCallback(deviceCallback) }
        mediaLane.shutdown()
        ttsLane.shutdown()
        mediaLane.join(500)
        ttsLane.join(500)
    }

    private inner class Lane(
        private val name: String,
        private val isTts: Boolean,
    ) {
        private val lock = Object()
        private val queue = ArrayDeque<CarLinkAudioEvent>()
        private var queuedBytes = 0
        @Volatile private var running = true
        private var worker: Thread? = null

        private var format: CarLinkAudioFormat? = null
        private var track: AudioTrack? = null
        private var paused = false
        private var currentGain = 1.0f
        private var lastDataAtMs = 0L
        private var retryAtMs = 0L
        private var rebuildCount = 0
        private var loggedFirstWrite = false

        fun start() {
            worker = Thread({ runLoop() }, "CarLink-LocalAudio-$name").apply {
                isDaemon = true
                start()
            }
        }

        fun offer(event: CarLinkAudioEvent) {
            synchronized(lock) {
                if (!running) return
                if (event is CarLinkAudioEvent.Pcm) {
                    val fmt = format
                    val maxQueueBytes = max(32_768, (fmt?.bytesPerSecond() ?: 192_000)) // ~1s cap
                    // Drop oldest PCM frames if queue grows stale while keeping Init/Control intact
                    while (queuedBytes + event.data.size > maxQueueBytes && queue.isNotEmpty()) {
                        val first = queue.peekFirst()
                        if (first is CarLinkAudioEvent.Pcm) {
                            queue.removeFirst()
                            queuedBytes = max(0, queuedBytes - first.data.size)
                        } else {
                            break
                        }
                    }
                    queuedBytes += event.data.size
                }
                queue.addLast(event)
                lock.notifyAll()
            }
        }

        fun onMuteChanged() {
            synchronized(lock) {
                lock.notifyAll()
            }
        }

        fun shutdown() {
            synchronized(lock) {
                running = false
                queue.clear()
                queuedBytes = 0
                lock.notifyAll()
            }
        }

        fun join(timeoutMs: Long) {
            try {
                worker?.join(timeoutMs)
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
            }
            worker = null
        }

        private fun isMutedNow(): Boolean = remoteMutedFlag || (isTts && ttsMutedFlag)

        private fun runLoop() {
            try {
                while (running) {
                    if (isMutedNow()) {
                        if (track != null) {
                            releaseTrack()
                        }
                        if (isTts) ttsSpeaking.set(false)
                        drainPcmWhileMuted()
                        synchronized(lock) {
                            if (running && isMutedNow() && queue.isEmpty()) {
                                lock.wait(120)
                            }
                        }
                        continue
                    }

                    val next = takeNextEvent()
                    if (next == null) {
                        if (isTts && ttsSpeaking.get() && SystemClock.elapsedRealtime() - lastDataAtMs > 600L) {
                            ttsSpeaking.set(false)
                        }
                        updateGainIfNeeded()
                        continue
                    }

                    processEvent(next)
                }
            } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
            } finally {
                if (isTts) ttsSpeaking.set(false)
                releaseTrack()
            }
        }

        private fun drainPcmWhileMuted() {
            synchronized(lock) {
                // Keep Init / Control events to preserve latest audio format for instant unmute resume,
                // discard stale PCM so unmuting doesn't replay old audio.
                val iter = queue.iterator()
                while (iter.hasNext()) {
                    val ev = iter.next()
                    when (ev) {
                        is CarLinkAudioEvent.Init -> {
                            format = ev.format
                            paused = false
                            iter.remove()
                        }
                        is CarLinkAudioEvent.Control -> {
                            if (ev.kind == ControlKind.PAUSE) paused = true
                            if (ev.kind == ControlKind.RESUME) paused = false
                            iter.remove()
                        }
                        is CarLinkAudioEvent.Pcm -> {
                            queuedBytes = max(0, queuedBytes - ev.data.size)
                            iter.remove()
                        }
                    }
                }
            }
        }

        private fun takeNextEvent(): CarLinkAudioEvent? {
            synchronized(lock) {
                if (!running) return null
                if (queue.isEmpty()) {
                    lock.wait(120)
                }
                val ev = queue.pollFirst() ?: return null
                if (ev is CarLinkAudioEvent.Pcm) {
                    queuedBytes = max(0, queuedBytes - ev.data.size)
                }
                return ev
            }
        }

        private fun processEvent(event: CarLinkAudioEvent) {
            when (event) {
                is CarLinkAudioEvent.Init -> {
                    val prev = format
                    format = event.format
                    paused = false
                    if (prev != event.format || track == null) {
                        releaseTrack()
                        openTrackIfReady()
                    }
                }
                is CarLinkAudioEvent.Control -> {
                    when (event.kind) {
                        ControlKind.PAUSE -> {
                            paused = true
                            runCatching { track?.pause(); track?.flush() }
                        }
                        ControlKind.RESUME -> {
                            paused = false
                            openTrackIfReady()
                            runCatching { track?.play() }
                        }
                        ControlKind.STOP, ControlKind.END -> {
                            paused = false
                            if (isTts) ttsSpeaking.set(false)
                            runCatching { track?.pause(); track?.flush() }
                            clearQueuedPcm()
                        }
                    }
                }
                is CarLinkAudioEvent.Pcm -> {
                    if (paused || isMutedNow() || event.data.isEmpty()) return
                    if (format == null) {
                        format = if (isTts) CarLinkAudioFormat(16_000, 1, 16) else CarLinkAudioFormat(48_000, 2, 16)
                    }
                    if (track == null) {
                        openTrackIfReady()
                    }
                    val t = track ?: return
                    if (isTts) {
                        ttsSpeaking.set(true)
                    }
                    lastDataAtMs = SystemClock.elapsedRealtime()
                    updateGainIfNeeded()
                    val written = try {
                        t.write(event.data, 0, event.data.size, AudioTrack.WRITE_BLOCKING)
                    } catch (e: Throwable) {
                        LogBook.w("CARLINK-AUD", "$name AudioTrack write error: ${e.message}")
                        -1
                    }
                    if (written < 0) {
                        releaseTrack()
                        retryAtMs = SystemClock.elapsedRealtime() + 400L
                    } else if (written > 0) {
                        if (isTts) ttsBytesPlayed.addAndGet(written.toLong()) else mediaBytesPlayed.addAndGet(written.toLong())
                        if (!loggedFirstWrite) {
                            loggedFirstWrite = true
                            LogBook.i("CARLINK-AUD", "Local $name AudioTrack active (${format?.sampleRate}Hz/${format?.channels}ch, first=${written}B)")
                        }
                    }
                }
            }
        }

        private fun clearQueuedPcm() {
            synchronized(lock) {
                val iter = queue.iterator()
                while (iter.hasNext()) {
                    val ev = iter.next()
                    if (ev is CarLinkAudioEvent.Pcm) {
                        queuedBytes = max(0, queuedBytes - ev.data.size)
                        iter.remove()
                    }
                }
            }
        }

        private fun openTrackIfReady() {
            if (track != null || paused || isMutedNow()) return
            val fmt = format ?: return
            val now = SystemClock.elapsedRealtime()
            if (now < retryAtMs) return

            val channelMask = if (fmt.channels <= 1) AudioFormat.CHANNEL_OUT_MONO else AudioFormat.CHANNEL_OUT_STEREO
            val encoding = AudioFormat.ENCODING_PCM_16BIT
            val minBuf = AudioTrack.getMinBufferSize(fmt.sampleRate, channelMask, encoding)
            if (minBuf <= 0) {
                retryAtMs = now + 1000L
                return
            }
            val targetBuf = max(minBuf * 2, (fmt.bytesPerSecond() / 5).coerceAtLeast(minBuf))

            val usage = CarLinkAudioOwnership.replayUsageFor(sourceProfile, isTts)
            val contentType = if (isTts) AudioAttributes.CONTENT_TYPE_SPEECH else AudioAttributes.CONTENT_TYPE_MUSIC
            val attrsBuilder = AudioAttributes.Builder()
                .setUsage(usage)
                .setContentType(contentType)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                attrsBuilder.setAllowedCapturePolicy(AudioAttributes.ALLOW_CAPTURE_BY_NONE)
            }
            val attrs = attrsBuilder.build()
            val audioFormat = AudioFormat.Builder()
                .setSampleRate(fmt.sampleRate)
                .setChannelMask(channelMask)
                .setEncoding(encoding)
                .build()

            try {
                val created = AudioTrack.Builder()
                    .setAudioAttributes(attrs)
                    .setAudioFormat(audioFormat)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .setBufferSizeInBytes(targetBuf)
                    .build()
                created.play()
                track = created
                currentGain = 1.0f
                rebuildCount++
                LogBook.i(
                    "CARLINK-AUD",
                    "AUDIO_TRACK_READY $name ${fmt.sampleRate}Hz/${fmt.channels}ch usage=$usage buf=$targetBuf rebuilds=$rebuildCount",
                )
            } catch (e: Throwable) {
                LogBook.w("CARLINK-AUD", "Failed to open $name AudioTrack: ${e.javaClass.simpleName}: ${e.message}")
                retryAtMs = now + 800L
            }
        }

        private fun updateGainIfNeeded() {
            if (isTts) return
            val t = track ?: return
            val target = if (ttsSpeaking.get()) 0.35f else 1.0f
            if (target != currentGain) {
                currentGain = target
                runCatching { t.setVolume(target) }
            }
        }

        private fun releaseTrack() {
            val t = track ?: return
            track = null
            runCatching { t.pause() }
            runCatching { t.flush() }
            runCatching { t.stop() }
            runCatching { t.release() }
        }
    }
}
