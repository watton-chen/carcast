import type { ControlMessage, HostInfo } from '../types';
import { mapClientToNormalizedVideo } from '../utils/coord';
import {
  barSizeForEdge,
  clamp,
  computePopoverPosition,
  resolveFabPosition,
  snapFabToNearestEdge,
  type FabDockState
} from '../utils/floatingSnap';
import { PcmStreamPlayer } from '../utils/pcmPlayer';
import type { CarCastWsClient } from '../utils/wsClient';

export interface CastViewOptions {
  container: HTMLElement;
  ws: CarCastWsClient;
  getInfo: () => HostInfo | null;
  navigate: (path: string) => void;
}

const BAR_SHORT = 54;
const BAR_LONG = 212;
const FAB_STORAGE_KEY = 'carcast_fab_dock_v2';

const BRAND_WING_SVG = `<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>`;

const ICON_BACK = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
const ICON_HOME = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="7"/></svg>`;
const ICON_RECENTS = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>`;
const ICON_MORE = `<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="5.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="18.5" cy="12" r="2"/></svg>`;

export class CastView {
  private readonly opts: CastViewOptions;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private activeSessionId = 0;

  private videoEl!: HTMLVideoElement;
  private placeholderEl!: HTMLElement;
  private statsEl!: HTMLElement;
  private barEl!: HTMLElement;
  private moreBtnEl!: HTMLButtonElement;
  private hudEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private controlBtn!: HTMLButtonElement;
  private fitBtn!: HTMLButtonElement;
  private fsBtn!: HTMLButtonElement;
  private statsBtn!: HTMLButtonElement;

  private objectFit: 'contain' | 'cover' = 'contain';
  private controlActive = true;
  private soundUnlocked = false;
  private showStats = false;
  private hudOpen = false;
  private hudTimer: number | null = null;
  private statsTimer: number | null = null;

  private dockState: FabDockState = loadDockState();
  private barX = 10;
  private barY = 360;
  private barW = BAR_SHORT;
  private barH = BAR_LONG;

  private lastFrames = 0;
  private lastStatsTs = performance.now();
  private lastBytesReceived = 0;
  private lastBytesTs = performance.now();
  private activeCodec = '';
  private activeBitrateMbps = '';
  private lastMoveSentTs = 0;
  private pointerDown = false;

  private readonly pcmPlayer = new PcmStreamPlayer(48000, 2);
  private unsubJson: (() => void) | null = null;
  private unsubBin: (() => void) | null = null;
  private unsubState: (() => void) | null = null;
  private readonly handleResizeBound = () => this.applyDockedPosition(false);

  constructor(opts: CastViewOptions) {
    this.opts = opts;
    this.buildDom();
    this.bindEvents();
    this.applyDockedPosition(false);
    this.joinIfReady();
  }

  private buildDom(): void {
    const info = this.opts.getInfo();
    const isAndroidHost = info?.platform !== 'macos';

    this.opts.container.innerHTML = `
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${BRAND_WING_SVG}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 JY Cast App 中启动独立虚拟副屏或主屏投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱桌面</button>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>

        <!-- 自由拖动 + 四边自动磁吸悬浮导航条：3 枚导航键 + 1 枚三点更多键 -->
        <div class="cast-dock-bar" id="castDockBar" data-edge="left">
          <button class="cast-dock-btn" data-nav="${isAndroidHost ? 'BACK' : 'ESC'}" title="${isAndroidHost ? '返回' : 'ESC'}" aria-label="返回">${ICON_BACK}</button>
          <button class="cast-dock-btn" data-nav="${isAndroidHost ? 'HOME' : 'SPACE'}" title="${isAndroidHost ? '桌面' : '空格/暂停'}" aria-label="桌面">${ICON_HOME}</button>
          <button class="cast-dock-btn" data-nav="${isAndroidHost ? 'RECENTS' : 'PORTAL'}" title="${isAndroidHost ? '多任务' : '返回座舱'}" aria-label="多任务">${ICON_RECENTS}</button>
          <button class="cast-dock-btn cast-dock-more" id="castMoreBtn" data-action="more" title="更多控制" aria-label="更多">${ICON_MORE}</button>
        </div>

        <!-- 点击三点「更多」展开的精简控制气泡 -->
        <div class="cast-popover dim" id="castHud">
          <div class="cast-pop-head">
            <div class="cast-pop-title-wrap">
              <span class="cast-pop-dot"></span>
              <span class="cast-pop-title">更多控制</span>
            </div>
            <button class="cast-pop-close" id="hudCloseBtn" aria-label="收起">✕</button>
          </div>

          <div class="cast-primary-grid">
            <button class="cast-tile-btn warn" id="hudMuteBtn">
              <span class="tile-ico">🔇</span>
              <span class="tile-txt">开启声音</span>
            </button>
            <button class="cast-tile-btn ok" id="hudControlBtn">
              <span class="tile-ico">👆</span>
              <span class="tile-txt">反控: 开</span>
            </button>
          </div>

          <div class="cast-more-body">
            <div class="cast-sub-row">
              <span class="sub-label">画面比例</span>
              <button class="cast-pill-btn" id="hudFitBtn">完整显示</button>
            </div>
            <div class="cast-sub-row">
              <span class="sub-label">浏览器全屏</span>
              <button class="cast-pill-btn" id="hudFsBtn">进入全屏</button>
            </div>
            <div class="cast-sub-row">
              <span class="sub-label">性能指标浮层</span>
              <button class="cast-pill-btn" id="hudStatsBtn">关闭</button>
            </div>
            <div class="cast-sub-row">
              <span class="sub-label">悬浮条归位</span>
              <button class="cast-pill-btn" id="hudResetFabBtn">重置左侧</button>
            </div>
          </div>

          <button class="cast-exit-btn" id="hudHomeBtn">← 返回车机座舱桌面</button>
        </div>
      </div>
    `;

    this.videoEl = document.getElementById('castVideo') as HTMLVideoElement;
    this.placeholderEl = document.getElementById('castPlaceholder') as HTMLElement;
    this.statsEl = document.getElementById('castStats') as HTMLElement;
    this.barEl = document.getElementById('castDockBar') as HTMLElement;
    this.moreBtnEl = document.getElementById('castMoreBtn') as HTMLButtonElement;
    this.hudEl = document.getElementById('castHud') as HTMLElement;
    this.muteBtn = document.getElementById('hudMuteBtn') as HTMLButtonElement;
    this.controlBtn = document.getElementById('hudControlBtn') as HTMLButtonElement;
    this.fitBtn = document.getElementById('hudFitBtn') as HTMLButtonElement;
    this.fsBtn = document.getElementById('hudFsBtn') as HTMLButtonElement;
    this.statsBtn = document.getElementById('hudStatsBtn') as HTMLButtonElement;
  }

  private bindEvents(): void {
    document.getElementById('castBackHomeBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    document.getElementById('hudHomeBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    document.getElementById('hudCloseBtn')?.addEventListener('click', () => this.setHudOpen(false));

    this.muteBtn.addEventListener('click', async () => {
      this.soundUnlocked = !this.soundUnlocked;
      this.videoEl.muted = !this.soundUnlocked;
      this.opts.ws.sendJson({ type: 'rtc_audio', enabled: this.soundUnlocked });
      if (this.soundUnlocked) {
        this.videoEl.play().catch(() => {});
        await this.pcmPlayer.enable().catch(() => {});
        this.muteBtn.className = 'cast-tile-btn ok';
        this.muteBtn.innerHTML = '<span class="tile-ico">🔊</span><span class="tile-txt">声音已开</span>';
      } else {
        this.pcmPlayer.disable();
        this.muteBtn.className = 'cast-tile-btn warn';
        this.muteBtn.innerHTML = '<span class="tile-ico">🔇</span><span class="tile-txt">开启声音</span>';
      }
      this.bumpHud();
    });

    this.controlBtn.addEventListener('click', () => {
      this.controlActive = !this.controlActive;
      this.controlBtn.className = this.controlActive ? 'cast-tile-btn ok' : 'cast-tile-btn';
      this.controlBtn.innerHTML = this.controlActive
        ? '<span class="tile-ico">👆</span><span class="tile-txt">反控: 开</span>'
        : '<span class="tile-ico">🚫</span><span class="tile-txt">反控: 关</span>';
      this.bumpHud();
    });

    this.fitBtn.addEventListener('click', () => {
      this.objectFit = this.objectFit === 'contain' ? 'cover' : 'contain';
      this.videoEl.classList.toggle('cover', this.objectFit === 'cover');
      this.fitBtn.textContent = this.objectFit === 'contain' ? '完整显示' : '铺满画面';
      this.fitBtn.classList.toggle('active', this.objectFit === 'cover');
      this.bumpHud();
    });

    this.fsBtn.addEventListener('click', () => {
      const shell = document.getElementById('castShell');
      if (!document.fullscreenElement) {
        shell?.requestFullscreen?.().catch(() => {});
        this.fsBtn.textContent = '退出全屏';
        this.fsBtn.classList.add('active');
      } else {
        document.exitFullscreen?.().catch(() => {});
        this.fsBtn.textContent = '进入全屏';
        this.fsBtn.classList.remove('active');
      }
      this.bumpHud();
    });

    this.statsBtn.addEventListener('click', () => {
      this.showStats = !this.showStats;
      this.statsEl.style.display = this.showStats ? 'block' : 'none';
      this.statsBtn.textContent = this.showStats ? '已开启' : '关闭';
      this.statsBtn.classList.toggle('active', this.showStats);
      this.bumpHud();
    });

    document.getElementById('hudResetFabBtn')?.addEventListener('click', () => {
      this.dockState = { edge: 'left', ratio: 0.5 };
      saveDockState(this.dockState);
      this.applyDockedPosition(true);
      this.bumpHud();
    });

    this.hudEl.addEventListener('pointerdown', () => this.bumpHud());
    this.bindDraggableDockBar();
    this.bindTouchControl();
    window.addEventListener('resize', this.handleResizeBound);
    document.addEventListener('fullscreenchange', this.handleResizeBound);

    this.unsubJson = this.opts.ws.onJson((msg) => this.handleWsMessage(msg));
    this.unsubBin = this.opts.ws.onBinary((buf) => {
      if (this.soundUnlocked) {
        this.pcmPlayer.pushInt16Interleaved(buf);
      }
    });
    this.unsubState = this.opts.ws.onState((connected) => {
      if (connected) this.joinIfReady();
    });

    this.statsTimer = window.setInterval(() => { void this.updateStats(); }, 1500);
    this.setHudOpen(false);
  }

  /**
   * 4 键胶囊条：短按（<8px）直接触发对应导航键或「⋯」更多气泡，拖动（>=8px）自由移动并松手磁吸四边（自动横竖排）
   */
  private bindDraggableDockBar(): void {
    let dragging = false;
    let moved = false;
    let startClientX = 0;
    let startClientY = 0;
    let originX = 0;
    let originY = 0;
    let pressedBtn: HTMLButtonElement | null = null;

    this.barEl.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      dragging = true;
      moved = false;
      startClientX = ev.clientX;
      startClientY = ev.clientY;
      originX = this.barX;
      originY = this.barY;
      pressedBtn = (ev.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      this.barEl.setPointerCapture?.(ev.pointerId);
      this.barEl.classList.add('dragging');
      this.barEl.classList.remove('snapping');
    });

    this.barEl.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      if (!moved && Math.hypot(dx, dy) > 8) {
        moved = true;
        if (this.hudOpen) this.setHudOpen(false);
      }
      if (!moved) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      this.barX = clamp(originX + dx, 4, Math.max(4, vw - this.barW - 4));
      this.barY = clamp(originY + dy, 4, Math.max(4, vh - this.barH - 4));
      this.barEl.style.transform = `translate3d(${this.barX}px, ${this.barY}px, 0)`;
    });

    const endDrag = (ev: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      this.barEl.classList.remove('dragging');
      try { this.barEl.releasePointerCapture?.(ev.pointerId); } catch { /* ignore */ }

      if (!moved) {
        this.handleBarButtonClick(pressedBtn);
        pressedBtn = null;
        return;
      }
      pressedBtn = null;

      const cx = this.barX + this.barW / 2;
      const cy = this.barY + this.barH / 2;
      const snapped = snapFabToNearestEdge(cx, cy, window.innerWidth, window.innerHeight, BAR_SHORT, BAR_LONG);
      this.dockState = { edge: snapped.edge, ratio: snapped.ratio };
      this.barX = snapped.x;
      this.barY = snapped.y;
      this.barW = snapped.width;
      this.barH = snapped.height;
      saveDockState(this.dockState);
      this.barEl.dataset.edge = snapped.edge;
      this.barEl.classList.add('snapping');
      this.barEl.style.transform = `translate3d(${this.barX}px, ${this.barY}px, 0)`;
    };

    this.barEl.addEventListener('pointerup', endDrag);
    this.barEl.addEventListener('pointercancel', endDrag);
  }

  private handleBarButtonClick(btn: HTMLButtonElement | null): void {
    if (!btn) return;
    if (btn.dataset.action === 'more') {
      this.setHudOpen(!this.hudOpen);
      return;
    }
    const nav = btn.dataset.nav;
    if (!nav) return;
    if (nav === 'PORTAL') {
      this.opts.navigate('/portal');
      return;
    }
    const code = nav as ControlMessage extends { t: 'key'; code: infer C } ? C : never;
    this.sendControl({ t: 'key', code });
  }

  private applyDockedPosition(animate: boolean): void {
    const rect = resolveFabPosition(this.dockState, window.innerWidth, window.innerHeight, BAR_SHORT, BAR_LONG);
    this.barX = rect.x;
    this.barY = rect.y;
    const sz = barSizeForEdge(this.dockState.edge, BAR_SHORT, BAR_LONG);
    this.barW = sz.width;
    this.barH = sz.height;
    this.barEl.dataset.edge = this.dockState.edge;
    this.barEl.classList.toggle('snapping', animate);
    this.barEl.style.transform = `translate3d(${this.barX}px, ${this.barY}px, 0)`;
    if (this.hudOpen) {
      this.positionPopover();
    }
  }

  private positionPopover(): void {
    const rect = this.hudEl.getBoundingClientRect();
    const popW = rect.width > 40 ? rect.width : 284;
    const popH = rect.height > 40 ? rect.height : 320;
    const pos = computePopoverPosition(
      this.dockState.edge,
      this.barX,
      this.barY,
      this.barW,
      this.barH,
      popW,
      popH,
      window.innerWidth,
      window.innerHeight
    );
    this.hudEl.style.left = `${pos.x}px`;
    this.hudEl.style.top = `${pos.y}px`;
  }

  private bindTouchControl(): void {
    const layer = document.getElementById('castTouchLayer') as HTMLElement;

    const sendTouch = (action: 'down' | 'move' | 'up', ev: PointerEvent) => {
      if (!this.controlActive) return;
      const rect = this.videoEl.getBoundingClientRect();
      const mapped = mapClientToNormalizedVideo(
        ev.clientX,
        ev.clientY,
        rect,
        this.videoEl.videoWidth,
        this.videoEl.videoHeight,
        this.objectFit
      );
      if (!mapped.inside && action === 'down') return;
      this.sendControl({ t: 'touch', action, x: mapped.x, y: mapped.y, id: ev.pointerId || 0 });
    };

    layer.addEventListener('pointerdown', (ev) => {
      if (this.hudOpen) this.setHudOpen(false);
      this.pointerDown = true;
      layer.setPointerCapture?.(ev.pointerId);
      sendTouch('down', ev);
    });

    layer.addEventListener('pointermove', (ev) => {
      if (!this.pointerDown) return;
      const now = performance.now();
      if (now - this.lastMoveSentTs < 16) return;
      this.lastMoveSentTs = now;
      sendTouch('move', ev);
    });

    const endTouch = (ev: PointerEvent) => {
      if (!this.pointerDown) return;
      this.pointerDown = false;
      sendTouch('up', ev);
    };
    layer.addEventListener('pointerup', endTouch);
    layer.addEventListener('pointercancel', endTouch);

    layer.addEventListener(
      'wheel',
      (ev) => {
        if (!this.controlActive) return;
        ev.preventDefault();
        const rect = this.videoEl.getBoundingClientRect();
        const mapped = mapClientToNormalizedVideo(
          ev.clientX,
          ev.clientY,
          rect,
          this.videoEl.videoWidth,
          this.videoEl.videoHeight,
          this.objectFit
        );
        if (!mapped.inside) return;
        this.sendControl({ t: 'wheel', dx: ev.deltaX, dy: ev.deltaY, x: mapped.x, y: mapped.y });
      },
      { passive: false }
    );
  }

  private sendControl(msg: ControlMessage): void {
    const raw = JSON.stringify(msg);
    if (this.dc && this.dc.readyState === 'open') {
      this.dc.send(raw);
    } else {
      this.opts.ws.sendJson({ type: 'control', payload: msg });
    }
  }

  private joinIfReady(): void {
    if (this.opts.ws.isConnected()) {
      this.opts.ws.sendJson({ type: 'rtc_join', wantAudio: this.soundUnlocked });
    }
  }

  private async handleWsMessage(msg: Record<string, unknown>): Promise<void> {
    const type = msg.type;
    if (type === 'status') {
      const info = msg.info as HostInfo | undefined;
      if (info?.casting && !this.pc) {
        this.joinIfReady();
      } else if (info && !info.casting) {
        this.closePeer();
      }
      return;
    }

    if (type === 'rtc_offer') {
      const sessionId = Number(msg.sessionId || 0);
      const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
      if (!sdp) return;
      await this.acceptOffer(sessionId, sdp);
      return;
    }

    if (type === 'rtc_ice') {
      const sessionId = Number(msg.sessionId || 0);
      const cand = msg.candidate as RTCIceCandidateInit | undefined;
      if (this.pc && sessionId === this.activeSessionId && cand) {
        this.pc.addIceCandidate(cand).catch(() => {});
      }
      return;
    }

    if (type === 'rtc_closed') {
      this.closePeer();
    }
  }

  private async acceptOffer(sessionId: number, offerSdp: RTCSessionDescriptionInit): Promise<void> {
    this.closePeer();
    this.activeSessionId = sessionId;
    const pc = new RTCPeerConnection({ iceServers: [] });
    this.pc = pc;

    pc.ondatachannel = (ev) => {
      if (ev.channel.label === 'control') this.dc = ev.channel;
    };

    pc.ontrack = (ev) => {
      const receiver = ev.receiver as RTCRtpReceiver & {
        playoutDelayHint?: number;
        jitterBufferTarget?: number;
      };
      if (receiver) {
        try { receiver.playoutDelayHint = 0; } catch { /* ignore */ }
        try {
          if ('jitterBufferTarget' in receiver) receiver.jitterBufferTarget = 0;
        } catch { /* ignore */ }
      }
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
      this.videoEl.srcObject = stream;
      this.videoEl.muted = !this.soundUnlocked;
      this.videoEl.disablePictureInPicture = true;
      this.videoEl.play().catch(() => {});
      this.placeholderEl.style.display = 'none';
      this.setHudOpen(false);
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.opts.ws.sendJson({ type: 'rtc_ice', sessionId, candidate: ev.candidate });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.placeholderEl.style.display = 'flex';
      }
    };

    await pc.setRemoteDescription(offerSdp);
    try {
      const caps = RTCRtpReceiver.getCapabilities?.('video');
      if (caps?.codecs?.length) {
        const h264 = caps.codecs.filter((c) => c.mimeType.toLowerCase() === 'video/h264');
        const others = caps.codecs.filter((c) => c.mimeType.toLowerCase() !== 'video/h264');
        if (h264.length > 0) {
          pc.getTransceivers().forEach((tr) => {
            if (tr.receiver?.track?.kind === 'video' && typeof tr.setCodecPreferences === 'function') {
              tr.setCodecPreferences([...h264, ...others]);
            }
          });
        }
      }
    } catch { /* ignore */ }
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    this.opts.ws.sendJson({ type: 'rtc_answer', sessionId, sdp: pc.localDescription });
  }

  private closePeer(): void {
    if (this.dc) {
      try { this.dc.close(); } catch { /* ignore */ }
      this.dc = null;
    }
    if (this.pc) {
      try { this.pc.close(); } catch { /* ignore */ }
      this.pc = null;
    }
    this.videoEl.srcObject = null;
    this.lastBytesReceived = 0;
    this.activeCodec = '';
    this.activeBitrateMbps = '';
    this.placeholderEl.style.display = 'flex';
  }

  private setHudOpen(open: boolean): void {
    this.hudOpen = open;
    this.moreBtnEl.classList.toggle('active', open);
    if (open) {
      this.hudEl.classList.remove('dim');
      this.positionPopover();
    } else {
      this.hudEl.classList.add('dim');
    }
    if (this.hudTimer !== null) {
      window.clearTimeout(this.hudTimer);
      this.hudTimer = null;
    }
    if (open) {
      this.hudTimer = window.setTimeout(() => {
        if (this.pc) this.setHudOpen(false);
      }, 6500);
    }
  }

  private bumpHud(): void {
    this.setHudOpen(true);
  }

  private async updateStats(): Promise<void> {
    if (!this.showStats) return;
    const q = this.videoEl.getVideoPlaybackQuality?.();
    const now = performance.now();
    let fps = '--';
    let dropStr = '0/0';
    if (q) {
      const dt = (now - this.lastStatsTs) / 1000;
      if (dt > 0.2 && q.totalVideoFrames >= this.lastFrames) {
        fps = ((q.totalVideoFrames - this.lastFrames) / dt).toFixed(1);
      }
      this.lastFrames = q.totalVideoFrames;
      this.lastStatsTs = now;
      dropStr = `${q.droppedVideoFrames}/${q.totalVideoFrames}`;
    }

    if (this.pc) {
      try {
        const report = await this.pc.getStats();
        const codecs = new Map<string, string>();
        let videoInbound: Record<string, unknown> | null = null;
        report.forEach((stat) => {
          if (stat.type === 'codec' && typeof stat.mimeType === 'string') {
            codecs.set(stat.id, stat.mimeType.replace(/^video\//i, '').toUpperCase());
          } else if (stat.type === 'inbound-rtp' && (stat.kind === 'video' || stat.mediaType === 'video')) {
            videoInbound = stat as unknown as Record<string, unknown>;
          }
        });
        if (videoInbound) {
          const codecId = videoInbound['codecId'];
          if (typeof codecId === 'string' && codecs.has(codecId)) {
            this.activeCodec = codecs.get(codecId) || '';
          }
          const bytes = Number(videoInbound['bytesReceived'] || 0);
          const dtB = (now - this.lastBytesTs) / 1000;
          if (this.lastBytesReceived > 0 && dtB > 0.2 && bytes >= this.lastBytesReceived) {
            const mbps = ((bytes - this.lastBytesReceived) * 8) / (dtB * 1_000_000);
            this.activeBitrateMbps = `${mbps.toFixed(1)}Mbps`;
          }
          this.lastBytesReceived = bytes;
          this.lastBytesTs = now;
        }
      } catch { /* ignore */ }
    }

    const res = this.videoEl.videoWidth ? `${this.videoEl.videoWidth}x${this.videoEl.videoHeight}` : '--';
    const dcState = this.dc?.readyState === 'open' ? 'DC就绪' : 'WS反控';
    const parts = [this.activeCodec, res, `${fps} FPS`, this.activeBitrateMbps, `丢帧 ${dropStr}`, dcState].filter(Boolean);
    this.statsEl.textContent = parts.join(' · ');
  }

  destroy(): void {
    this.opts.ws.sendJson({ type: 'rtc_leave' });
    this.closePeer();
    this.pcmPlayer.destroy();
    window.removeEventListener('resize', this.handleResizeBound);
    document.removeEventListener('fullscreenchange', this.handleResizeBound);
    if (this.hudTimer !== null) window.clearTimeout(this.hudTimer);
    if (this.statsTimer !== null) window.clearInterval(this.statsTimer);
    this.unsubJson?.();
    this.unsubBin?.();
    this.unsubState?.();
  }
}

function loadDockState(): FabDockState {
  try {
    const raw = localStorage.getItem(FAB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FabDockState>;
      if (parsed.edge === 'left' || parsed.edge === 'right' || parsed.edge === 'top' || parsed.edge === 'bottom') {
        return { edge: parsed.edge, ratio: typeof parsed.ratio === 'number' ? clamp(parsed.ratio, 0, 1) : 0.5 };
      }
    }
  } catch { /* ignore */ }
  return { edge: 'left', ratio: 0.5 };
}

function saveDockState(state: FabDockState): void {
  try {
    localStorage.setItem(FAB_STORAGE_KEY, JSON.stringify(state));
  } catch { /* ignore */ }
}
