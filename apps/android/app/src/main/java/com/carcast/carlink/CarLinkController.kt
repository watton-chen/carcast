package com.carcast.carlink

import android.content.Context
import com.carcast.util.LogBook
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.Serializable
import java.util.UUID
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference
import kotlin.concurrent.thread

@Serializable
data class CarLinkUiState(
    val active: Boolean = false,
    val stage: String = "idle", // idle | waiting_source | handshaking | streaming | reconnecting | error
    val statusText: String = "未连接",
    val sourceId: String = "auto",
    val detectedSourceName: String = "原厂手车互联",
    val detectedSourceAvailable: Boolean = false,
    val width: Int = 1600,
    val height: Int = 800,
    val fps: Int = 60,
    val browserConnected: Boolean = false,
    val browserAudioEnabled: Boolean = true,
    val browserAudioActive: Boolean = false,
    val opusRedActive: Boolean = false,
    val easyConnEnabled: Boolean = false,
    val easyConnHost: String = "",
    val easyConnStatus: String = "未启用",
    val videoFrames: Long = 0L,
    val audioFrames: Long = 0L,
    val lastError: String? = null,
)

/**
 * JY Cast 手车互联统一调度控制器：
 * 管理 5 大原厂手车互联拉起、CarLife 4.0 七通道回环、零转码 libdatachannel WebRTC 推流、
 * Opus RED 零爆音音频、车机浏览器 ↔ 手机蓝牙声音切换、`/compat` 兜底与可选亿连输出。
 */
class CarLinkController(
    private val context: Context,
    private val onStopNormalCast: () -> Unit,
) {
    private val _state = MutableStateFlow(initialState())
    val state: StateFlow<CarLinkUiState> = _state.asStateFlow()

    private val mixer = CarLinkPcmMixer()
    private val compatBridge = CarLinkCompatBridge()
    private val easyConn = EasyConnBridge(context) { action, x, y ->
        session?.sendSingleTouch(action, x, y)
    }

    private val activePeer = AtomicReference<CarLinkRtcPeer?>(null)
    private val lastKeyFrame = AtomicReference<AvcAccessUnitParser.ParsedUnit?>(null)
    private val sessionGen = AtomicLong(0L)
    @Volatile private var session: CarLinkSession? = null
    @Volatile private var opusEncoder: CarLinkOpusEncoder? = null
    @Volatile private var audioPlayback: CarLinkAudioPlayback? = null
    @Volatile private var browserAudioConfirmedActive: Boolean = false
    @Volatile private var lastBrowserAudioConfirmMs: Long = 0L
    @Volatile private var claimedBrowserToken: String? = null
    @Volatile private var latestProfileHex: String = "42e01f"
    @Volatile private var nightModeEnabled: Boolean = true

    // User preferences
    @Volatile var preferredSource: CarLinkSourceProfile = CarLinkSourceProfile.AUTO
    @Volatile var preferredWidth: Int = 1600
    @Volatile var preferredHeight: Int = 800
    @Volatile var preferredFps: Int = 60
    @Volatile var browserAudioEnabled: Boolean = true
    @Volatile var easyConnEnabled: Boolean = false
    @Volatile var easyConnHost: String = ""

    private fun initialState(): CarLinkUiState {
        val detected = OemBootstraps.detectPreferred(context, CarLinkSourceProfile.AUTO)
        return CarLinkUiState(
            detectedSourceName = detected.profile.displayName,
            detectedSourceAvailable = detected.available,
        )
    }

    fun refreshDetectedSource() {
        val detected = OemBootstraps.detectPreferred(context, preferredSource)
        _state.value = _state.value.copy(
            sourceId = preferredSource.id,
            detectedSourceName = detected.profile.displayName,
            detectedSourceAvailable = detected.available,
        )
    }

    fun updatePreferences(
        source: CarLinkSourceProfile = preferredSource,
        width: Int = preferredWidth,
        height: Int = preferredHeight,
        fps: Int = preferredFps,
        defaultBrowserAudio: Boolean = browserAudioEnabled,
        enableEasyConn: Boolean = easyConnEnabled,
        ecHost: String = easyConnHost,
    ) {
        preferredSource = source
        preferredWidth = ((width.coerceIn(800, 2560) + 8) / 16) * 16
        preferredHeight = ((height.coerceIn(480, 1440) + 8) / 16) * 16
        preferredFps = if (fps >= 45) 60 else 30
        browserAudioEnabled = defaultBrowserAudio
        easyConnEnabled = enableEasyConn
        easyConnHost = ecHost.trim()
        activePeer.get()?.browserAudioEnabled = browserAudioEnabled
        if (!browserAudioEnabled) {
            browserAudioConfirmedActive = false
        }
        recomputeAudioOwnership()
        val detected = OemBootstraps.detectPreferred(context, preferredSource)
        _state.value = _state.value.copy(
            sourceId = preferredSource.id,
            detectedSourceName = detected.profile.displayName,
            detectedSourceAvailable = detected.available,
            width = preferredWidth,
            height = preferredHeight,
            fps = preferredFps,
            browserAudioEnabled = browserAudioEnabled,
            easyConnEnabled = easyConnEnabled,
            easyConnHost = easyConnHost,
        )
    }

    fun start(
        carViewportW: Int = 0,
        carViewportH: Int = 0,
        launchOemApp: Boolean = true,
        forceRestart: Boolean = true,
    ): LaunchOutcome {
        // 如果已与原厂手车互联建立连接或正在握手，浏览器重连不得杀掉现有 CarLife 会话（避免后台拉起被 Android 14+ 拦截）
        val curStage = _state.value.stage
        if (!forceRestart && session != null && (curStage == "streaming" || curStage == "handshaking")) {
            session?.requestKeyFrame()
            lastKeyFrame.get()?.let { cached ->
                activePeer.get()?.offerVideoUnit(cached, System.nanoTime())
            }
            return LaunchOutcome(true, _state.value.statusText)
        }

        // Ensure mutual exclusion with normal phone screen cast / virtual display
        onStopNormalCast()
        stopInternal(resetBrowserToken = false)

        val detected = OemBootstraps.detectPreferred(context, preferredSource)
        val reqW: Int
        val reqH: Int
        val vpRatio = if (carViewportH > 0) carViewportW.toFloat() / carViewportH.toFloat() else 0f
        if (carViewportW >= 800 && carViewportH >= 400 && carViewportW > carViewportH &&
            vpRatio in 1.35f..2.6f && preferredWidth == 1600 && preferredHeight == 800
        ) {
            // Adapt smoothly to landscape car screen aspect ratio up to 1920 wide
            val maxW = 1920
            val scale = if (carViewportW > maxW) maxW.toFloat() / carViewportW.toFloat() else 1f
            reqW = (((carViewportW * scale).toInt().coerceIn(960, maxW) + 8) / 16) * 16
            reqH = (((carViewportH * scale).toInt().coerceIn(480, 1080) + 8) / 16) * 16
        } else {
            reqW = preferredWidth
            reqH = preferredHeight
        }

        val outcome = if (launchOemApp && detected.profile != CarLinkSourceProfile.ANDROID_AUTO) {
            OemBootstraps.launchSource(context, detected.profile)
        } else if (detected.profile == CarLinkSourceProfile.ANDROID_AUTO) {
            LaunchOutcome(true, "正在连接 Android Auto 主控端服务…")
        } else {
            LaunchOutcome(true, "等待${detected.profile.displayName}连接…")
        }

        mixer.clear()
        browserAudioConfirmedActive = false
        lastBrowserAudioConfirmMs = 0L
        val playback = CarLinkAudioPlayback(context, detected.profile)
        audioPlayback = playback
        val enc = CarLinkOpusEncoder(mixer) { opusPacket ->
            activePeer.get()?.offerOpusFrame(opusPacket)
        }
        opusEncoder = enc
        enc.start()
        recomputeAudioOwnership()

        if (easyConnEnabled) {
            easyConn.start(easyConnHost)
        }

        val sessionListener = object : CarLinkSessionListener {
            override fun onStageChanged(stage: String, detail: String) {
                _state.value = _state.value.copy(
                    active = true,
                    stage = stage,
                    statusText = detail,
                    easyConnStatus = easyConn.stateLabel,
                )
            }

            override fun onVideoFormatNegotiated(width: Int, height: Int, fps: Int) {
                _state.value = _state.value.copy(
                    width = width,
                    height = height,
                    fps = fps,
                )
            }

            override fun onVideoAccessUnit(unit: AvcAccessUnitParser.ParsedUnit, timestampNs: Long) {
                if (unit.sps != null && unit.sps.size >= 4) {
                    latestProfileHex = "%02x%02x%02x".format(
                        unit.sps[1].toInt() and 0xFF,
                        unit.sps[2].toInt() and 0xFF,
                        unit.sps[3].toInt() and 0xFF,
                    )
                }
                if (unit.isKeyFrame) {
                    lastKeyFrame.set(unit)
                }
                activePeer.get()?.offerVideoUnit(unit, timestampNs)
                compatBridge.offerVideo(unit)
                if (easyConnEnabled) easyConn.offerVideo(unit)
                val count = session?.videoFramesReceived?.get() ?: 0L
                if (count == 1L || count % 60L == 0L) {
                    _state.value = _state.value.copy(videoFrames = count)
                }
            }

            override fun onAudioEvent(event: CarLinkAudioEvent) {
                audioPlayback?.accept(event)
                mixer.accept(event)
                if (event is CarLinkAudioEvent.Pcm) {
                    if (compatBridge.isClientActive()) {
                        compatBridge.offerPcmBlock(event.data)
                    }
                    if (browserAudioConfirmedActive &&
                        System.currentTimeMillis() - lastBrowserAudioConfirmMs > 5_000L
                    ) {
                        browserAudioConfirmedActive = false
                        recomputeAudioOwnership()
                    }
                    val count = session?.audioFramesReceived?.get() ?: 0L
                    if (count == 1L || count % 50L == 0L) {
                        _state.value = _state.value.copy(audioFrames = count)
                    }
                }
            }

            override fun onReceiverHomeRequested() {
                LogBook.i("CARLINK", "OEM requested returning to cockpit home")
            }

            override fun onEnded(reason: String) {
                LogBook.i("CARLINK", "CarLink session ended ($reason)")
            }
        }

        val loopback: CarLinkSession = if (detected.profile == CarLinkSourceProfile.ANDROID_AUTO) {
            AndroidAutoLoopbackSession(
                requestedWidth = reqW,
                requestedHeight = reqH,
                requestedFps = preferredFps,
                initialNightMode = nightModeEnabled,
                onFirstConnectUnavailable = if (launchOemApp) {
                    {
                        val opened = OemBootstraps.launchSource(context, CarLinkSourceProfile.ANDROID_AUTO)
                        _state.value = _state.value.copy(
                            statusText = opened.summary,
                            lastError = if (opened.launched) null else opened.summary,
                        )
                    }
                } else {
                    null
                },
                listener = sessionListener,
            )
        } else {
            CarLifeLoopbackSession(
                sourceProfile = detected.profile,
                requestedWidth = reqW,
                requestedHeight = reqH,
                requestedFps = preferredFps,
                listener = sessionListener,
            )
        }
        session = loopback
        loopback.start()
        val gen = sessionGen.incrementAndGet()

        if (detected.profile == CarLinkSourceProfile.FLYME && !OemBootstraps.hasCarLifeBridgeForFlyme(context)) {
            thread(name = "Flyme-Fallback-Watchdog", isDaemon = true) {
                try {
                    Thread.sleep(10_000L)
                } catch (_: InterruptedException) {
                    return@thread
                }
                if (sessionGen.get() == gen && _state.value.active && _state.value.stage == "waiting_source") {
                    _state.value = _state.value.copy(
                        statusText = "未检测到本机 CarLife 通道：请安装百度 CarLife+ 或改用「独立副屏」",
                    )
                }
            }
        }

        _state.value = _state.value.copy(
            active = true,
            stage = "waiting_source",
            statusText = outcome.summary,
            detectedSourceName = detected.profile.displayName,
            detectedSourceAvailable = detected.available,
            width = reqW,
            height = reqH,
            fps = preferredFps,
            browserAudioEnabled = browserAudioEnabled,
            easyConnStatus = easyConn.stateLabel,
            lastError = if (outcome.launched) null else outcome.summary,
        )
        return outcome
    }

    fun stop() {
        stopInternal(resetBrowserToken = true)
        val detected = OemBootstraps.detectPreferred(context, preferredSource)
        _state.value = CarLinkUiState(
            active = false,
            stage = "idle",
            statusText = "未连接",
            sourceId = preferredSource.id,
            detectedSourceName = detected.profile.displayName,
            detectedSourceAvailable = detected.available,
            width = preferredWidth,
            height = preferredHeight,
            fps = preferredFps,
            browserAudioEnabled = browserAudioEnabled,
            easyConnEnabled = easyConnEnabled,
            easyConnHost = easyConnHost,
        )
    }

    private fun stopInternal(resetBrowserToken: Boolean) {
        sessionGen.incrementAndGet()
        activePeer.getAndSet(null)?.close()
        lastKeyFrame.set(null)
        session?.stop("controller_stop")
        session = null
        opusEncoder?.stop()
        opusEncoder = null
        audioPlayback?.close()
        audioPlayback = null
        browserAudioConfirmedActive = false
        lastBrowserAudioConfirmMs = 0L
        mixer.clear()
        compatBridge.stop()
        easyConn.stop()
        if (resetBrowserToken) claimedBrowserToken = null
    }

    fun claimBrowserSession(existingToken: String?): String {
        val token = existingToken?.takeIf { it.isNotBlank() } ?: UUID.randomUUID().toString()
        claimedBrowserToken = token
        return token
    }

    fun createBrowserOffer(): Pair<String, String> {
        val peerId = UUID.randomUUID().toString().substring(0, 8)
        val newPeer = CarLinkRtcPeer(
            id = peerId,
            profileLevelIdHex = latestProfileHex,
            onTouch = { action, x, y -> session?.sendSingleTouch(action, x, y) },
            onMultiTouch = { code, x0, y0, x1, y1 -> session?.sendMultiTouch(code, x0, y0, x1, y1) },
            onPliRequested = { session?.requestKeyFrame() },
            onStateChanged = { isConn ->
                if (isConn) {
                    lastKeyFrame.get()?.let { cached ->
                        activePeer.get()?.offerVideoUnit(cached, System.nanoTime())
                    }
                    session?.requestKeyFrame()
                } else {
                    browserAudioConfirmedActive = false
                }
                recomputeAudioOwnership()
                _state.value = _state.value.copy(
                    browserConnected = isConn,
                    browserAudioActive = audioPlayback?.isRemoteMuted == true,
                    opusRedActive = activePeer.get()?.redNegotiated == true,
                )
            },
            onBrowserAudioState = { active, muted ->
                reportBrowserAudioState(active = active && !muted)
            },
            onSoundRouteRequest = { wantBrowser ->
                setBrowserAudio(wantBrowser)
            },
        )
        newPeer.browserAudioEnabled = browserAudioEnabled
        activePeer.getAndSet(newPeer)?.close()
        val offerSdp = newPeer.createOfferSdp()
        return peerId to offerSdp
    }

    fun applyBrowserAnswer(peerId: String, answerSdp: String): Boolean {
        val peer = activePeer.get() ?: return false
        if (peer.id != peerId) return false
        peer.applyAnswerSdp(answerSdp)
        _state.value = _state.value.copy(opusRedActive = peer.redNegotiated)
        session?.requestKeyFrame()
        return true
    }

    fun releaseBrowserPeer(peerId: String?) {
        val current = activePeer.get() ?: return
        if (peerId == null || current.id == peerId) {
            if (activePeer.compareAndSet(current, null)) {
                current.close()
                browserAudioConfirmedActive = false
                recomputeAudioOwnership()
                _state.value = _state.value.copy(
                    browserConnected = false,
                    browserAudioActive = false,
                    opusRedActive = false,
                )
            }
        }
    }

    fun reportBrowserAudioState(active: Boolean) {
        browserAudioConfirmedActive = active
        if (active) {
            lastBrowserAudioConfirmMs = System.currentTimeMillis()
        }
        recomputeAudioOwnership()
    }

    fun setBrowserAudio(enabled: Boolean) {
        browserAudioEnabled = enabled
        val peer = activePeer.get()
        peer?.browserAudioEnabled = enabled
        if (enabled) {
            peer?.clearAudioQueue()
        } else {
            browserAudioConfirmedActive = false
        }
        recomputeAudioOwnership()
        _state.value = _state.value.copy(
            browserAudioEnabled = enabled,
            browserAudioActive = audioPlayback?.isRemoteMuted == true,
        )
        LogBook.i("CARLINK-AUD", "Audio route preference -> ${if (enabled) "car_browser" else "phone_bluetooth"} (localMuted=${audioPlayback?.isRemoteMuted == true})")
    }

    private fun recomputeAudioOwnership() {
        val peer = activePeer.get()
        val connected = peer?.connected == true
        val freshActive = browserAudioConfirmedActive &&
            (System.currentTimeMillis() - lastBrowserAudioConfirmMs <= 5_000L)
        val muteLocal = CarLinkAudioOwnership.shouldMuteLocalReplay(
            browserAudioPreferred = browserAudioEnabled,
            browserConnected = connected,
            browserAudioConfirmedActive = freshActive,
            opusEncoderHasError = opusEncoder?.lastError != null,
        )
        audioPlayback?.setRemoteMuted(muteLocal)
        if (_state.value.browserAudioActive != muteLocal) {
            _state.value = _state.value.copy(browserAudioActive = muteLocal)
        }
    }

    fun updateNightMode(isNight: Boolean) {
        nightModeEnabled = isNight
        session?.setNightMode(isNight)
    }

    fun requestKeyFrame() {
        lastKeyFrame.get()?.let { cached ->
            activePeer.get()?.offerVideoUnit(cached, System.nanoTime())
        }
        session?.requestKeyFrame()
    }

    fun sendCompatTouch(action: String, x: Float, y: Float) {
        session?.sendSingleTouch(action, x, y)
    }

    fun getCompatJpeg(): Pair<Long, ByteArray?> = compatBridge.getLatestJpeg()

    fun drainCompatPcm(): ByteArray = compatBridge.drainPcmBatch()
}
