import type { CarLinkStateDTO, HostInfo } from '../types';
import { appendPinQuery, authFetch } from '../utils/auth';
import { snapFabToNearestEdge, type DockEdge } from '../utils/floatingSnap';
import { enterBrowserFullscreen, isFullscreenActive, onFullscreenChange, toggleBrowserFullscreen } from '../utils/fullscreen';
import { jyIcon } from '../utils/icons';
import { showGlobalToast } from '../utils/toast';

export interface CarLinkViewOptions {
  container: HTMLElement;
  getInfo: () => HostInfo | null;
  navigate: (path: string) => void;
}

/**
 * CarMode 3.7 关键 DTLS 握手修复：
 * Mbed TLS 3.6 无法重组新版 Chromium 分片的 ClientHello，将浏览器 Answer SDP 中的
 * `a=setup:active` 改写为 `a=setup:passive`，让手机端 libdatachannel 主动发起 DTLS 握手。
 */
export function patchCarLinkAnswerSdp(sdp: string): string {
  return sdp.replace(/^a=setup:active\r?$/gm, 'a=setup:passive');
}

export function normalizeCarLinkAudioMode(
  browserAudio: boolean,
  audioBlocked = false
): { label: string; route: 'car' | 'phone' | 'unlock' } {
  if (!browserAudio) {
    return { label: '手机/蓝牙', route: 'phone' };
  }
  if (audioBlocked) {
    return { label: '开启声音', route: 'unlock' };
  }
  return { label: '车机出声', route: 'car' };
}

export function computeCarLinkAudioActive(state: {
  browserAudio: boolean;
  playing: boolean;
  unlocked: boolean;
  fresh: boolean;
  muted: boolean;
  paused: boolean;
}): boolean {
  return state.browserAudio && state.playing && state.unlocked && state.fresh && !state.muted && !state.paused;
}

export const CARLINK_MAX_AUTO_RECONNECTS = 5;

export function computeCarLinkAutoReconnectDelayMs(
  attempt: number,
  state: 'disconnected' | 'failed'
): number | null {
  if (attempt < 0 || attempt >= CARLINK_MAX_AUTO_RECONNECTS) {
    return null;
  }
  if (state === 'disconnected' && attempt === 0) {
    return 2000;
  }
  return Math.min(6000, 1500 * Math.pow(2, attempt));
}

/**
 * JY Cast 车机 Web「原厂手车互联」视图：
 * - 1:1 复刻 CarMode 3.7 零转码 H.264 + 原生 WebRTC Opus RED `<audio>`（零爆音）
 * - Answer SDP `a=setup:passive` DTLS 修复 + 4.5s 自动 recover-video + 10s 降级 `/compat`
 * - 严守 Android 12L WebView 硬件 `<video>` 零黑屏红线（无 backdrop-filter / 无动画 / 无壁纸层）
 */
export class CarLinkView {
  private readonly opts: CarLinkViewOptions;
  private destroyed = false;
  private pc: RTCPeerConnection | null = null;
  private controlDc: RTCDataChannel | null = null;
  private peerId: string | null = null;
  private claimToken = '';
  private browserAudio = true;
  private audioPlaying = false;
  private audioUnlocked = false;
  private audioBlocked = false;
  private audioPackets = 0;
  private lastAudioPacketAtMs = 0;
  private lastReportedAudioActive: boolean | null = null;
  private audioAttemptSeq = 0;
  private fitMode: 'contain' | 'cover' = 'contain';
  private compatMode = false;
  private hasVideoFrame = false;

  private stateTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private audioStatsTimer: number | null = null;
  private recoverTimer: number | null = null;
  private compatFallbackTimer: number | null = null;
  private autoReconnectTimer: number | null = null;
  private autoReconnectAttempts = 0;
  private compatFrameTimer: number | null = null;
  private compatAudioTimer: number | null = null;
  private compatAudioCtx: AudioContext | null = null;
  private compatNextAudioTime = 0;

  private videoEl: HTMLVideoElement | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private compatImgEl: HTMLImageElement | null = null;
  private audioUnlockBtnEl: HTMLButtonElement | null = null;
  private statusOverlayEl: HTMLElement | null = null;
  private statusTitleEl: HTMLElement | null = null;
  private statusSubEl: HTMLElement | null = null;
  private audioBtnEl: HTMLButtonElement | null = null;
  private fitBtnEl: HTMLButtonElement | null = null;
  private fsBtnEl: HTMLButtonElement | null = null;
  private barEl: HTMLElement | null = null;
  private handleBtnEl: HTMLButtonElement | null = null;
  private unsubFs: (() => void) | null = null;
  private dockEdge: DockEdge = 'right';
  private dockRatio = 0.22;
  private barCollapsed = false;
  private userExitedFullscreen = false;
  private barHideTimer: number | null = null;
  private activePointers = new Map<number, { x: number; y: number }>();

  private readonly onPageHideBound = () => this.beaconRelease();
  private readonly onResizeBound = () => this.applyBarSnap();

  constructor(opts: CarLinkViewOptions) {
    this.opts = opts;
    this.render();
    window.addEventListener('pagehide', this.onPageHideBound);
    window.addEventListener('resize', this.onResizeBound, { passive: true });
    this.unsubFs = onFullscreenChange(() => this.syncFsBtn());
    void this.bootstrapSession();
  }

  private render(): void {
    const root = this.opts.container;
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'carlink-shell';
    shell.innerHTML = `
      <div class="carlink-stage" id="carlinkStage">
        <video id="carlinkVideo" class="carlink-video fit-contain" autoplay playsinline muted></video>
        <img id="carlinkCompatImg" class="carlink-video fit-contain" alt="" style="display:none;" />
        <audio id="carlinkAudio" autoplay playsinline></audio>
      </div>

      <button class="carlink-audio-unlock-pill" id="carlinkAudioUnlockBtn" style="display:none;" aria-label="点此开启车机声音">
        ${jyIcon('volUp', 18)}
        <span>点此开启车机声音</span>
      </button>

      <div class="carlink-status-overlay" id="carlinkStatusOverlay">
        <div class="carlink-status-card">
          <div class="carlink-status-icon">${jyIcon('car', 34)}</div>
          <div class="carlink-status-title" id="carlinkStatusTitle">正在连接原厂手车互联…</div>
          <div class="carlink-status-sub" id="carlinkStatusSub">请在手机端确认打开原厂车联，画面即将自动同步</div>
          <div class="carlink-status-actions">
            <button class="carlink-primary-btn" id="carlinkRetryBtn">重新连接</button>
            <button class="carlink-ghost-btn" id="carlinkCompatBtn">兼容模式</button>
            <button class="carlink-ghost-btn" id="carlinkBackFromOverlayBtn">返回座舱</button>
          </div>
        </div>
      </div>

      <div class="carlink-float-bar edge-right" id="carlinkFloatBar" role="toolbar" aria-label="手车互联控制栏">
        <button class="cl-edge-handle" id="clEdgeHandleBtn" title="展开手车互联控制栏" aria-label="展开控制栏">
          <span class="cl-handle-grip"></span>
        </button>
        <div class="cl-bar-items" id="clBarItems">
          <div class="jy-dock-drag-handle" data-drag-handle="1" title="按住拖动位置" aria-label="按住拖动控制栏">
            <span class="jy-drag-grip" aria-hidden="true"></span>
          </div>
          <button class="cl-bar-btn" id="clBackBtn" title="返回座舱">${jyIcon('portal', 20)}<span>座舱</span></button>
          <button class="cl-bar-btn" id="clAudioBtn" title="切换声音输出">${jyIcon('volUp', 20)}<span>车机出声</span></button>
          <button class="cl-bar-btn" id="clFitBtn" title="切换画面适应/铺满">${jyIcon('tune', 20)}<span>适应</span></button>
          <button class="cl-bar-btn" id="clFsBtn" title="全屏显示">${jyIcon('fullscreen', 20)}<span>全屏</span></button>
          <button class="cl-bar-btn" id="clReconnectBtn" title="重新连接">${jyIcon('refresh', 20)}<span>重连</span></button>
          <button class="cl-bar-btn danger" id="clDisconnectBtn" title="断开手车互联">${jyIcon('stop', 20)}<span>断开</span></button>
        </div>
      </div>
    `;
    root.appendChild(shell);

    this.videoEl = shell.querySelector('#carlinkVideo');
    this.audioEl = shell.querySelector('#carlinkAudio');
    this.compatImgEl = shell.querySelector('#carlinkCompatImg');
    this.audioUnlockBtnEl = shell.querySelector('#carlinkAudioUnlockBtn');
    this.statusOverlayEl = shell.querySelector('#carlinkStatusOverlay');
    this.statusTitleEl = shell.querySelector('#carlinkStatusTitle');
    this.statusSubEl = shell.querySelector('#carlinkStatusSub');
    this.audioBtnEl = shell.querySelector('#clAudioBtn');
    this.fitBtnEl = shell.querySelector('#clFitBtn');
    this.fsBtnEl = shell.querySelector('#clFsBtn');
    this.barEl = shell.querySelector('#carlinkFloatBar');
    this.handleBtnEl = shell.querySelector('#clEdgeHandleBtn');

    this.handleBtnEl?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.setBarCollapsed(false);
    });
    shell.querySelector('#clBackBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    shell.querySelector('#carlinkBackFromOverlayBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    shell.querySelector('#carlinkRetryBtn')?.addEventListener('click', () => {
      showGlobalToast('正在重新连接原厂手车互联…', 'info', 1800);
      void this.smartReconnect();
    });
    shell.querySelector('#clReconnectBtn')?.addEventListener('click', () => {
      showGlobalToast('正在刷新手车互联画面…', 'info', 1800);
      void this.smartReconnect();
    });
    shell.querySelector('#carlinkCompatBtn')?.addEventListener('click', () => this.enterCompatMode());
    shell.querySelector('#clDisconnectBtn')?.addEventListener('click', () => void this.disconnectAndExit());

    this.audioUnlockBtnEl?.addEventListener('click', () => this.unlockBrowserAudio());
    this.audioBtnEl?.addEventListener('click', () => this.toggleAudioMode());
    this.fitBtnEl?.addEventListener('click', () => this.toggleFitMode());
    this.fsBtnEl?.addEventListener('click', () => {
      const wasActive = isFullscreenActive();
      void toggleBrowserFullscreen(document.documentElement).then((nowActive) => {
        this.userExitedFullscreen = wasActive && !nowActive;
        this.syncFsBtn();
      });
      this.pokeBar();
    });

    const stage = shell.querySelector('#carlinkStage') as HTMLElement;
    this.bindTouchSurface(stage);
    this.bindFloatingBarDrag();
    this.applyBarSnap();
    this.syncFsBtn();
    this.pokeBar();
    if (!this.userExitedFullscreen && !isFullscreenActive()) {
      void enterBrowserFullscreen(document.documentElement);
    }
  }

  private async bootstrapSession(): Promise<void> {
    if (this.destroyed) return;
    try {
      const claimRes = await authFetch('/api/carlink/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: this.claimToken })
      });
      if (claimRes.ok) {
        const data = (await claimRes.json()) as { token?: string };
        if (data.token) this.claimToken = data.token;
      }
    } catch {
      // non-fatal
    }

    const st = await this.pollStateOnce();
    if (this.destroyed) return;

    this.stateTimer = window.setInterval(() => void this.pollStateOnce(), 2500);
    await this.reconnectWebRtc(!st?.active);
  }

  private async smartReconnect(manual = true): Promise<void> {
    if (manual) {
      this.autoReconnectAttempts = 0;
    }
    this.clearAutoReconnect();
    const st = await this.pollStateOnce();
    if (this.destroyed) return;
    const shouldStart = !st?.active || (st.stage !== 'streaming' && st.stage !== 'handshaking');
    await this.reconnectWebRtc(shouldStart);
  }

  private async pollStateOnce(): Promise<CarLinkStateDTO | null> {
    if (this.destroyed) return null;
    try {
      const res = await authFetch('/api/carlink/state');
      if (!res.ok) return null;
      const st = (await res.json()) as CarLinkStateDTO;
      this.browserAudio = st.browserAudioEnabled;
      this.syncAudioBtn();
      if (!this.hasVideoFrame && this.statusTitleEl && this.statusSubEl) {
        const srcLow = (st.detectedSourceName || '').toLowerCase();
        const isAndroidAuto = srcLow.includes('android auto');
        const isFlyme = srcLow.includes('flyme') || srcLow.includes('魅族');
        if (!st.active) {
          this.statusTitleEl.textContent = isAndroidAuto
            ? '准备连接 Android Auto'
            : isFlyme
              ? '准备连接魅族 Flyme Link'
              : '准备连接原厂手车互联';
          this.statusSubEl.textContent = isAndroidAuto
            ? '请在手机 Android Auto 中启动主控端服务器，或轻触「重新连接」'
            : isFlyme
              ? '将优先尝试魅族车联 / 百度 CarLife+ 通道；若未弹出可改用座舱「独立副屏」'
              : `将在手机拉起 ${st.detectedSourceName || '原厂车联'}，若未自动弹出请轻触「重新连接」`;
        } else {
          this.statusTitleEl.textContent = st.statusText || '正在连接原厂手车互联…';
          this.statusSubEl.textContent =
            st.stage === 'streaming'
              ? '视频通道已就绪，正在等待首帧画面…'
              : isAndroidAuto
                ? '当前源：Android Auto · 请确认手机已开启主控端服务器'
                : isFlyme
                  ? '当前源：魅族 Flyme Link · 若仅预装闭源车联请启用 CarLife+ 或使用「独立副屏」'
                  : `当前源：${st.detectedSourceName} · 保持手机车联运行即可自动上屏`;
        }
      }
      return st;
    } catch {
      return null;
    }
  }

  private async reconnectWebRtc(triggerStart: boolean): Promise<void> {
    if (this.destroyed) return;
    this.clearAutoReconnect();
    this.stopCompatMode();
    this.closePeer(true);
    this.hasVideoFrame = false;
    this.showOverlay('正在建立高速直连通道…', '原厂车联画面同步中，请稍候');

    try {
      if (triggerStart) {
        await authFetch('/api/carlink/start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            viewportWidth: Math.round(window.innerWidth * (window.devicePixelRatio || 1)),
            viewportHeight: Math.round(window.innerHeight * (window.devicePixelRatio || 1))
          })
        });
      }

      const offerRes = await authFetch('/api/carlink/offer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: this.claimToken })
      });
      if (!offerRes.ok) {
        const errData = (await offerRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || `HTTP ${offerRes.status}`);
      }
      const offerJson = (await offerRes.json()) as { ok: boolean; peerId?: string; sdp?: string; error?: string };
      if (!offerJson.ok || !offerJson.peerId || !offerJson.sdp) {
        throw new Error(offerJson.error || '未获取到连接会话');
      }
      if (this.destroyed) return;

      this.peerId = offerJson.peerId;
      const pc = new RTCPeerConnection({ iceServers: [], bundlePolicy: 'max-bundle' });
      this.pc = pc;

      pc.ontrack = (ev) => {
        if (this.destroyed) return;
        const receiver = ev.receiver as RTCRtpReceiver & {
          jitterBufferTarget?: number;
          playoutDelayHint?: number;
        };
        try {
          receiver.jitterBufferTarget = 0;
          receiver.playoutDelayHint = 0;
        } catch {
          // unsupported in older Chromium
        }
        // 严格按 track 隔离 MediaStream（对齐 CarMode projection.js，避免音视频共用流导致静音/解锁异常）
        const isolatedStream = new MediaStream([ev.track]);
        if (ev.track.kind === 'video' && this.videoEl) {
          this.videoEl.srcObject = isolatedStream;
          this.videoEl.muted = true;
          void this.videoEl.play().catch(() => {});
          this.watchFirstVideoFrame(this.videoEl);
        } else if (ev.track.kind === 'audio' && this.audioEl) {
          this.audioEl.srcObject = isolatedStream;
          this.audioEl.volume = 1;
          void this.tryPlayAudio();
        }
      };

      pc.ondatachannel = (ev) => {
        if (ev.channel.label === 'control') {
          this.controlDc = ev.channel;
          this.startHeartbeat();
          this.startAudioStatsMonitor();
        }
      };

      pc.onconnectionstatechange = () => {
        if (this.destroyed || this.pc !== pc) return;
        if (pc.connectionState === 'connected') {
          this.clearAutoReconnect();
          this.autoReconnectAttempts = 0;
          if (this.hasVideoFrame) {
            this.hideOverlay();
          }
          return;
        }
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          this.scheduleAutoReconnect(pc.connectionState);
        }
      };

      await pc.setRemoteDescription({ type: 'offer', sdp: offerJson.sdp });
      const answer = await pc.createAnswer();
      const patchedSdp = patchCarLinkAnswerSdp(answer.sdp || '');
      await pc.setLocalDescription({ type: 'answer', sdp: patchedSdp });
      await this.waitForIceGathering(pc, 1200);

      const finalAnswerSdp = patchCarLinkAnswerSdp(pc.localDescription?.sdp || patchedSdp);
      await authFetch('/api/carlink/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ peerId: this.peerId, sdp: finalAnswerSdp })
      });

      this.armVideoWatchdogs();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!this.destroyed && !this.compatMode) {
        const nextDelay = computeCarLinkAutoReconnectDelayMs(this.autoReconnectAttempts, 'failed');
        if (nextDelay !== null) {
          this.scheduleAutoReconnect('failed');
          return;
        }
      }
      this.showOverlay('暂未能建立高清通道', `${msg} — 可点击「重新连接」或「兼容模式」`);
    }
  }

  private scheduleAutoReconnect(reason: 'disconnected' | 'failed'): void {
    if (this.destroyed || this.compatMode || this.autoReconnectTimer !== null) return;
    const delayMs = computeCarLinkAutoReconnectDelayMs(this.autoReconnectAttempts, reason);
    if (delayMs === null) {
      this.showOverlay('连接已断开', '可点击下方「重新连接」或切换「兼容模式」');
      return;
    }
    this.autoReconnectAttempts += 1;
    this.showOverlay(
      '连接波动，正在自动恢复…',
      `第 ${this.autoReconnectAttempts} 次重连中，也可点下方「重新连接」`
    );
    this.autoReconnectTimer = window.setTimeout(() => {
      this.autoReconnectTimer = null;
      if (this.destroyed || this.compatMode) return;
      if (this.pc && this.pc.connectionState === 'connected') {
        this.autoReconnectAttempts = 0;
        if (this.hasVideoFrame) this.hideOverlay();
        return;
      }
      void this.smartReconnect(false);
    }, delayMs);
  }

  private clearAutoReconnect(): void {
    if (this.autoReconnectTimer !== null) {
      window.clearTimeout(this.autoReconnectTimer);
      this.autoReconnectTimer = null;
    }
  }

  private waitForIceGathering(pc: RTCPeerConnection, timeoutMs: number): Promise<void> {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        window.clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      };
      const onChange = () => {
        if (pc.iceGatheringState === 'complete') done();
      };
      const timer = window.setTimeout(done, timeoutMs);
      pc.addEventListener('icegatheringstatechange', onChange);
    });
  }

  private watchFirstVideoFrame(video: HTMLVideoElement): void {
    const onFrame = () => {
      if (this.destroyed) return;
      this.hasVideoFrame = true;
      this.autoReconnectAttempts = 0;
      this.clearAutoReconnect();
      this.clearWatchdogs();
      this.hideOverlay();
      void authFetch('/api/carlink/media-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event: 'first_frame',
          width: video.videoWidth,
          height: video.videoHeight
        })
      }).catch(() => {});
    };
    const rVfc = (video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number })
      .requestVideoFrameCallback;
    if (typeof rVfc === 'function') {
      rVfc.call(video, onFrame);
    } else {
      video.addEventListener('playing', onFrame, { once: true });
    }
  }

  private armVideoWatchdogs(): void {
    this.clearWatchdogs();
    this.recoverTimer = window.setTimeout(() => {
      if (this.destroyed || this.hasVideoFrame) return;
      this.sendControlJson({ type: 'recover-video' });
      void authFetch('/api/carlink/recover-video', { method: 'POST' }).catch(() => {});
    }, 4500);

    this.compatFallbackTimer = window.setTimeout(() => {
      if (this.destroyed || this.hasVideoFrame || this.compatMode) return;
      this.showOverlay('正在等待手机端出画…', '请确认手机已允许原厂车联连接；旧款车机也可点下方「兼容模式」');
    }, 10000);
  }

  private clearWatchdogs(): void {
    if (this.recoverTimer !== null) {
      window.clearTimeout(this.recoverTimer);
      this.recoverTimer = null;
    }
    if (this.compatFallbackTimer !== null) {
      window.clearTimeout(this.compatFallbackTimer);
      this.compatFallbackTimer = null;
    }
  }

  private startHeartbeat(): void {
    if (this.heartbeatTimer !== null) window.clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = window.setInterval(() => {
      this.sendControlJson({ type: 'heartbeat', ts: Date.now() });
    }, 2500);
  }

  private startAudioStatsMonitor(): void {
    if (this.audioStatsTimer !== null) window.clearInterval(this.audioStatsTimer);
    this.audioStatsTimer = window.setInterval(() => {
      void this.sampleAudioStatsAndReport();
    }, 500);
  }

  private resetAudioPlaybackState(): void {
    this.audioAttemptSeq++;
    this.audioPlaying = false;
    this.audioUnlocked = false;
    this.audioBlocked = false;
    this.audioPackets = 0;
    this.lastAudioPacketAtMs = 0;
    this.lastReportedAudioActive = null;
    if (this.audioEl) {
      this.audioEl.muted = true;
      try {
        this.audioEl.pause();
      } catch {
        // ignore
      }
    }
    this.syncAudioBtn();
  }

  private async tryPlayAudio(): Promise<void> {
    const el = this.audioEl;
    if (!el || !this.browserAudio || !el.srcObject) {
      this.audioPlaying = false;
      this.audioUnlocked = false;
      this.audioBlocked = false;
      if (el) el.muted = true;
      this.syncAudioBtn();
      this.reportAudioOwnership(false);
      return;
    }
    const attempt = ++this.audioAttemptSeq;
    try {
      el.muted = false;
      el.volume = 1;
      await el.play();
      if (attempt !== this.audioAttemptSeq || this.destroyed || !this.browserAudio) return;
      this.audioPlaying = true;
      this.audioUnlocked = true;
      this.audioBlocked = false;
      this.syncAudioBtn();
      void this.sampleAudioStatsAndReport();
    } catch {
      if (attempt !== this.audioAttemptSeq || this.destroyed || !this.browserAudio) return;
      this.audioPlaying = false;
      this.audioUnlocked = false;
      this.audioBlocked = true;
      this.syncAudioBtn();
      this.reportAudioOwnership(false);
    }
  }

  private async sampleAudioStatsAndReport(): Promise<void> {
    if (this.destroyed || !this.pc) return;
    let inboundPackets = this.audioPackets;
    try {
      const stats = await this.pc.getStats();
      stats.forEach((report) => {
        if (report.type === 'inbound-rtp') {
          const r = report as RTCInboundRtpStreamStats & { mediaType?: string };
          if ((r.kind || r.mediaType) === 'audio' && typeof r.packetsReceived === 'number') {
            inboundPackets = r.packetsReceived;
          }
        }
      });
    } catch {
      // ignore getStats failure
    }
    const now = Date.now();
    if (inboundPackets > this.audioPackets) {
      this.audioPackets = inboundPackets;
      this.lastAudioPacketAtMs = now;
    }
    const audioFresh = this.lastAudioPacketAtMs > 0 && now - this.lastAudioPacketAtMs < 2500;
    const active = computeCarLinkAudioActive({
      browserAudio: this.browserAudio,
      playing: this.audioPlaying,
      unlocked: this.audioUnlocked,
      fresh: audioFresh,
      muted: this.audioEl?.muted ?? true,
      paused: this.audioEl?.paused ?? true
    });
    this.sendControlJson({
      type: 'audio-state',
      playing: this.audioPlaying,
      unlocked: this.audioUnlocked,
      fresh: audioFresh,
      muted: this.audioEl?.muted ?? true,
      active
    });
    this.reportAudioOwnership(active);
  }

  private reportAudioOwnership(active: boolean): void {
    if (this.lastReportedAudioActive === active) return;
    this.lastReportedAudioActive = active;
    void authFetch('/api/carlink/media-status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'audio_state', audioActive: active })
    }).catch(() => {});
  }

  private unlockBrowserAudio(): void {
    this.browserAudio = true;
    this.audioBlocked = false;
    this.syncAudioBtn();
    // 必须在点击手势同步栈内先调用 play()，不能放在 await 之后（否则 Chromium 仍报 NotAllowedError）
    void this.tryPlayAudio();
    this.sendControlJson({ type: 'sound', output: 'browser' });
    void authFetch('/api/carlink/audio-mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ browserAudio: true })
    }).catch(() => {});
    this.pokeBar();
  }

  private sendControlJson(obj: Record<string, unknown>): void {
    if (this.controlDc && this.controlDc.readyState === 'open') {
      try {
        this.controlDc.send(JSON.stringify(obj));
      } catch {
        // ignore
      }
    }
  }

  private toggleAudioMode(): void {
    // 若当前处于车机自动播放被拦截状态，点击按钮直接解锁声音而不是误切静音
    if (this.browserAudio && this.audioBlocked) {
      this.unlockBrowserAudio();
      return;
    }
    const next = !this.browserAudio;
    if (next) {
      this.unlockBrowserAudio();
      showGlobalToast('已切换为车机出声', 'success', 1800);
      return;
    }
    this.browserAudio = false;
    showGlobalToast('已切换为手机 / 蓝牙出声', 'info', 1800);
    this.audioPlaying = false;
    this.audioUnlocked = false;
    this.audioBlocked = false;
    if (this.audioEl) {
      this.audioEl.muted = true;
      try {
        this.audioEl.pause();
      } catch {
        // ignore
      }
    }
    this.syncAudioBtn();
    this.sendControlJson({ type: 'sound', output: 'phone' });
    this.sendControlJson({ type: 'audio-state', playing: false, unlocked: false, fresh: false, muted: true, active: false });
    this.reportAudioOwnership(false);
    void authFetch('/api/carlink/audio-mode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ browserAudio: false })
    }).catch(() => {});
    this.pokeBar();
  }

  private syncAudioBtn(): void {
    if (this.audioUnlockBtnEl) {
      this.audioUnlockBtnEl.style.display = this.browserAudio && this.audioBlocked ? 'inline-flex' : 'none';
    }
    if (!this.audioBtnEl) return;
    const { label, route } = normalizeCarLinkAudioMode(this.browserAudio, this.audioBlocked);
    const iconName = route === 'phone' ? 'volMute' : 'volUp';
    this.audioBtnEl.innerHTML = `${jyIcon(iconName, 20)}<span>${label}</span>`;
    this.audioBtnEl.classList.toggle('active', route === 'car' || route === 'unlock');
  }

  private toggleFitMode(): void {
    this.fitMode = this.fitMode === 'contain' ? 'cover' : 'contain';
    const cls = this.fitMode === 'contain' ? 'fit-contain' : 'fit-cover';
    if (this.videoEl) {
      this.videoEl.className = `carlink-video ${cls}`;
    }
    if (this.compatImgEl) {
      this.compatImgEl.className = `carlink-video ${cls}`;
    }
    if (this.fitBtnEl) {
      this.fitBtnEl.innerHTML = `${jyIcon('tune', 20)}<span>${this.fitMode === 'contain' ? '适应' : '铺满'}</span>`;
    }
    showGlobalToast(this.fitMode === 'contain' ? '画面比例：完整适应' : '画面比例：铺满全屏', 'info', 1600);
    this.pokeBar();
  }

  private syncFsBtn(): void {
    if (!this.fsBtnEl) return;
    const fs = isFullscreenActive();
    this.fsBtnEl.innerHTML = `${jyIcon(fs ? 'exitFullscreen' : 'fullscreen', 20)}<span>${fs ? '退出' : '全屏'}</span>`;
  }

  private enterCompatMode(): void {
    this.clearAutoReconnect();
    this.closePeer(true);
    this.compatMode = true;
    this.hideOverlay();
    if (this.videoEl) this.videoEl.style.display = 'none';
    if (this.compatImgEl) this.compatImgEl.style.display = 'block';

    const pollFrame = () => {
      if (!this.compatMode || this.destroyed || !this.compatImgEl) return;
      const img = new Image();
      img.onload = () => {
        if (this.compatImgEl && this.compatMode) {
          this.compatImgEl.src = img.src;
        }
        this.compatFrameTimer = window.setTimeout(pollFrame, 120);
      };
      img.onerror = () => {
        this.compatFrameTimer = window.setTimeout(pollFrame, 350);
      };
      img.src = appendPinQuery(`/api/carlink/compat/frame?t=${Date.now()}`);
    };
    pollFrame();

    const pollAudio = async () => {
      if (!this.compatMode || this.destroyed) return;
      if (this.browserAudio) {
        try {
          const res = await authFetch('/api/carlink/compat/audio');
          if (res.status === 200) {
            const buf = await res.arrayBuffer();
            this.playCompatPcm(buf);
          }
        } catch {
          // ignore
        }
      }
      this.compatAudioTimer = window.setTimeout(() => void pollAudio(), 200);
    };
    void pollAudio();
  }

  private playCompatPcm(arrayBuffer: ArrayBuffer): void {
    const sampleCount = Math.floor(arrayBuffer.byteLength / 4);
    if (sampleCount <= 0) return;
    if (!this.compatAudioCtx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.compatAudioCtx = new Ctx({ sampleRate: 48000 });
    }
    const ctx = this.compatAudioCtx;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    const audioBuf = ctx.createBuffer(2, sampleCount, 48000);
    const left = audioBuf.getChannelData(0);
    const right = audioBuf.getChannelData(1);
    const view = new DataView(arrayBuffer);
    for (let i = 0; i < sampleCount; i++) {
      left[i] = view.getInt16(i * 4, true) / 32768;
      right[i] = view.getInt16(i * 4 + 2, true) / 32768;
    }
    const src = ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(ctx.destination);
    const now = ctx.currentTime;
    if (this.compatNextAudioTime < now + 0.04) {
      this.compatNextAudioTime = now + 0.12;
    }
    src.start(this.compatNextAudioTime);
    this.compatNextAudioTime += audioBuf.duration;
  }

  private stopCompatMode(): void {
    this.compatMode = false;
    if (this.compatFrameTimer !== null) {
      window.clearTimeout(this.compatFrameTimer);
      this.compatFrameTimer = null;
    }
    if (this.compatAudioTimer !== null) {
      window.clearTimeout(this.compatAudioTimer);
      this.compatAudioTimer = null;
    }
    if (this.compatAudioCtx) {
      void this.compatAudioCtx.close().catch(() => {});
      this.compatAudioCtx = null;
      this.compatNextAudioTime = 0;
    }
    if (this.videoEl) this.videoEl.style.display = 'block';
    if (this.compatImgEl) this.compatImgEl.style.display = 'none';
  }

  private mapPointerToNormalized(ev: PointerEvent): { x: number; y: number } | null {
    const target = (this.compatMode ? this.compatImgEl : this.videoEl) as HTMLElement | null;
    if (!target) return null;
    const rect = target.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    let vw = 1600;
    let vh = 800;
    if (!this.compatMode && this.videoEl && this.videoEl.videoWidth > 0 && this.videoEl.videoHeight > 0) {
      vw = this.videoEl.videoWidth;
      vh = this.videoEl.videoHeight;
    } else if (this.compatMode && this.compatImgEl && this.compatImgEl.naturalWidth > 0) {
      vw = this.compatImgEl.naturalWidth;
      vh = this.compatImgEl.naturalHeight;
    }

    const scale =
      this.fitMode === 'cover'
        ? Math.max(rect.width / vw, rect.height / vh)
        : Math.min(rect.width / vw, rect.height / vh);
    const drawnW = vw * scale;
    const drawnH = vh * scale;
    const offsetX = rect.left + (rect.width - drawnW) / 2;
    const offsetY = rect.top + (rect.height - drawnH) / 2;

    const x = Math.min(1, Math.max(0, (ev.clientX - offsetX) / drawnW));
    const y = Math.min(1, Math.max(0, (ev.clientY - offsetY) / drawnH));
    return { x, y };
  }

  private bindTouchSurface(stage: HTMLElement): void {
    const sendTouch = (action: 'down' | 'move' | 'up' | 'cancel', pt: { x: number; y: number }) => {
      if (this.compatMode) {
        void authFetch('/api/carlink/compat/touch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, x: pt.x, y: pt.y })
        }).catch(() => {});
        return;
      }
      if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const code = action === 'down' ? 5 : action === 'up' || action === 'cancel' ? 6 : 2;
        this.sendControlJson({
          type: 'multitouch',
          actionCode: code,
          x0: pts[0].x,
          y0: pts[0].y,
          x1: pts[1].x,
          y1: pts[1].y
        });
      } else {
        this.sendControlJson({ type: 'touch', action, x: pt.x, y: pt.y });
      }
    };

    stage.addEventListener('pointerdown', (ev) => {
      if (!this.userExitedFullscreen && !isFullscreenActive()) {
        void enterBrowserFullscreen(document.documentElement);
      }
      if (!this.barCollapsed && this.hasVideoFrame) {
        this.setBarCollapsed(true);
      }
      if (this.audioEl && this.browserAudio && (this.audioBlocked || this.audioEl.paused)) {
        void this.tryPlayAudio();
      }
      const pt = this.mapPointerToNormalized(ev);
      if (!pt) return;
      stage.setPointerCapture(ev.pointerId);
      this.activePointers.set(ev.pointerId, pt);
      sendTouch('down', pt);
    });

    stage.addEventListener('pointermove', (ev) => {
      if (!this.activePointers.has(ev.pointerId)) return;
      const pt = this.mapPointerToNormalized(ev);
      if (!pt) return;
      this.activePointers.set(ev.pointerId, pt);
      sendTouch('move', pt);
    });

    const endHandler = (ev: PointerEvent, kind: 'up' | 'cancel') => {
      if (!this.activePointers.has(ev.pointerId)) return;
      const pt = this.mapPointerToNormalized(ev) || this.activePointers.get(ev.pointerId)!;
      sendTouch(kind, pt);
      this.activePointers.delete(ev.pointerId);
    };

    stage.addEventListener('pointerup', (ev) => endHandler(ev, 'up'));
    stage.addEventListener('pointercancel', (ev) => endHandler(ev, 'cancel'));
  }

  private bindFloatingBarDrag(): void {
    const bar = this.barEl;
    if (!bar) return;
    let pointerActive = false;
    let dragging = false;
    let startedOnHandle = false;
    let suppressNextClick = false;
    let pointerId = -1;
    let startX = 0;
    let startY = 0;
    let baseLeft = 0;
    let baseTop = 0;
    let barW = 0;
    let barH = 0;
    let rafId = 0;
    let latestDx = 0;
    let latestDy = 0;

    bar.addEventListener('click', (ev) => {
      if (suppressNextClick) {
        ev.preventDefault();
        ev.stopPropagation();
        suppressNextClick = false;
      }
    }, true);

    bar.addEventListener('pointerdown', (ev) => {
      this.pokeBar();
      if (this.barCollapsed) return;
      pointerActive = true;
      dragging = false;
      startedOnHandle = Boolean((ev.target as HTMLElement).closest('[data-drag-handle="1"]'));
      pointerId = ev.pointerId;
      const rect = bar.getBoundingClientRect();
      startX = ev.clientX;
      startY = ev.clientY;
      baseLeft = rect.left;
      baseTop = rect.top;
      barW = bar.offsetWidth;
      barH = bar.offsetHeight;
      latestDx = 0;
      latestDy = 0;
    });

    bar.addEventListener('pointermove', (ev) => {
      if (!pointerActive || ev.pointerId !== pointerId) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      const threshold = startedOnHandle ? 4 : 16;
      if (!dragging) {
        if (Math.hypot(dx, dy) < threshold) return;
        dragging = true;
        suppressNextClick = true;
        bar.classList.add('is-dragging');
        try { bar.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
      }
      latestDx = dx;
      latestDy = dy;
      if (!rafId) {
        rafId = window.requestAnimationFrame(() => {
          rafId = 0;
          bar.style.transform = `translate3d(${latestDx}px, ${latestDy}px, 0)`;
        });
      }
    });

    const finish = (ev: PointerEvent) => {
      if (!pointerActive || ev.pointerId !== pointerId) return;
      pointerActive = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!dragging) return;
      dragging = false;
      bar.classList.remove('is-dragging');
      try { bar.releasePointerCapture(ev.pointerId); } catch { /* ignore */ }
      bar.style.transform = '';
      const cx = baseLeft + latestDx + barW / 2;
      const cy = baseTop + latestDy + barH / 2;
      const shortSide = Math.min(barW, barH);
      const longSide = Math.max(barW, barH);
      const snapped = snapFabToNearestEdge(cx, cy, window.innerWidth, window.innerHeight, shortSide, longSide, 14, 20, 58);
      this.dockEdge = snapped.edge;
      this.dockRatio = snapped.ratio;
      this.applyBarSnap();
      window.setTimeout(() => { suppressNextClick = false; }, 120);
    };
    bar.addEventListener('pointerup', finish);
    bar.addEventListener('pointercancel', finish);
  }

  private applyBarSnap(): void {
    const bar = this.barEl;
    if (!bar) return;
    bar.classList.remove('edge-left', 'edge-right', 'edge-top', 'edge-bottom');
    bar.classList.add(`edge-${this.dockEdge}`);
    bar.classList.toggle('collapsed', this.barCollapsed);
    const w = bar.offsetWidth || (this.barCollapsed ? 26 : 82);
    const h = bar.offsetHeight || (this.barCollapsed ? 86 : 388);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bottomSafe = 58;
    const edgeInset = this.barCollapsed ? 0 : 14;
    if (this.dockEdge === 'left' || this.dockEdge === 'right') {
      const x = this.dockEdge === 'left' ? edgeInset : Math.max(0, vw - w - edgeInset);
      const minY = 20;
      const maxY = Math.max(minY, vh - h - bottomSafe);
      const y = minY + (maxY - minY) * this.dockRatio;
      bar.style.left = `${Math.round(x)}px`;
      bar.style.top = `${Math.round(y)}px`;
    } else {
      const y = this.dockEdge === 'top' ? edgeInset : Math.max(0, vh - h - (this.barCollapsed ? 0 : bottomSafe));
      const minX = 20;
      const maxX = Math.max(minX, vw - w - 20);
      const x = minX + (maxX - minX) * this.dockRatio;
      bar.style.left = `${Math.round(x)}px`;
      bar.style.top = `${Math.round(y)}px`;
    }
  }

  private setBarCollapsed(collapsed: boolean): void {
    this.barCollapsed = collapsed;
    if (this.barHideTimer !== null) {
      window.clearTimeout(this.barHideTimer);
      this.barHideTimer = null;
    }
    this.barEl?.classList.toggle('collapsed', collapsed);
    this.barEl?.classList.toggle('dimmed', collapsed);
    this.applyBarSnap();
    if (!collapsed && this.hasVideoFrame) {
      this.barHideTimer = window.setTimeout(() => {
        if (this.hasVideoFrame) {
          this.setBarCollapsed(true);
        }
      }, 3600);
    }
  }

  private pokeBar(): void {
    if (!this.barEl) return;
    if (this.barCollapsed) {
      this.setBarCollapsed(false);
      return;
    }
    this.barEl.classList.remove('dimmed');
    if (this.barHideTimer !== null) window.clearTimeout(this.barHideTimer);
    this.barHideTimer = window.setTimeout(() => {
      if (this.hasVideoFrame) {
        this.setBarCollapsed(true);
      }
    }, 3600);
  }

  private showOverlay(title: string, sub: string): void {
    if (this.statusTitleEl) this.statusTitleEl.textContent = title;
    if (this.statusSubEl) this.statusSubEl.textContent = sub;
    if (this.statusOverlayEl) this.statusOverlayEl.style.display = 'flex';
  }

  private hideOverlay(): void {
    if (this.statusOverlayEl) this.statusOverlayEl.style.display = 'none';
    this.pokeBar();
  }

  private async disconnectAndExit(): Promise<void> {
    try {
      await authFetch('/api/carlink/disconnect', { method: 'POST' });
    } catch {
      // ignore
    }
    this.opts.navigate('/portal');
  }

  private beaconRelease(): void {
    if (!this.peerId) return;
    try {
      navigator.sendBeacon(
        appendPinQuery('/api/carlink/release'),
        new Blob([JSON.stringify({ peerId: this.peerId })], { type: 'application/json' })
      );
    } catch {
      // ignore
    }
  }

  private closePeer(notifyServer: boolean): void {
    this.clearWatchdogs();
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.audioStatsTimer !== null) {
      window.clearInterval(this.audioStatsTimer);
      this.audioStatsTimer = null;
    }
    this.resetAudioPlaybackState();
    const id = this.peerId;
    this.peerId = null;
    if (this.controlDc) {
      try {
        this.controlDc.close();
      } catch {
        // ignore
      }
      this.controlDc = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }
    if (this.videoEl) this.videoEl.srcObject = null;
    if (this.audioEl) this.audioEl.srcObject = null;
    if (notifyServer && id) {
      void authFetch('/api/carlink/release', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ peerId: id })
      }).catch(() => {});
    }
  }

  destroy(): void {
    this.destroyed = true;
    window.removeEventListener('pagehide', this.onPageHideBound);
    window.removeEventListener('resize', this.onResizeBound);
    this.unsubFs?.();
    this.unsubFs = null;
    if (this.stateTimer !== null) {
      window.clearInterval(this.stateTimer);
      this.stateTimer = null;
    }
    if (this.barHideTimer !== null) {
      window.clearTimeout(this.barHideTimer);
      this.barHideTimer = null;
    }
    this.clearAutoReconnect();
    this.stopCompatMode();
    this.closePeer(true);
  }
}
