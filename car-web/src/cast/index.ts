import type { ControlMessage, HostInfo } from '../types';
import { mapClientToNormalizedVideo } from '../utils/coord';
import { PcmStreamPlayer } from '../utils/pcmPlayer';
import type { CarCastWsClient } from '../utils/wsClient';

export interface CastViewOptions {
  container: HTMLElement;
  ws: CarCastWsClient;
  getInfo: () => HostInfo | null;
  navigate: (path: string) => void;
}

export class CastView {
  private readonly opts: CastViewOptions;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private activeSessionId = 0;
  private videoEl!: HTMLVideoElement;
  private placeholderEl!: HTMLElement;
  private statsEl!: HTMLElement;
  private hudEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private controlBtn!: HTMLButtonElement;
  private fitBtn!: HTMLButtonElement;

  private objectFit: 'contain' | 'cover' = 'contain';
  private controlActive = true;
  private soundUnlocked = false;
  private showStats = false;
  private hudOpen = false;
  private hudTimer: number | null = null;
  private statsTimer: number | null = null;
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

  constructor(opts: CastViewOptions) {
    this.opts = opts;
    this.buildDom();
    this.bindEvents();
    this.joinIfReady();
  }

  private buildDom(): void {
    const info = this.opts.getInfo();
    const isAndroidHost = info?.platform === 'android';

    const brandWing = `<svg viewBox="0 0 1024 1024" width="54" height="54" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>`;

    this.opts.container.innerHTML = `
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>
        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-logo">${brandWing}</div>
          <h2>等待宿主机开始投屏</h2>
          <p>请在手机或 Mac 的 CarCast App 中启动独立虚拟副屏或主屏投屏</p>
          <button class="btn primary" id="castBackHomeBtn">返回座舱主页</button>
        </div>
        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>
        <button class="cast-edge-handle" id="castEdgeHandle" title="展开控制栏" aria-label="展开控制栏">
          <span class="cast-edge-pill"></span>
        </button>
        <div class="cast-hud dim" id="castHud">
          <div class="cast-hud-head">
            <span class="cast-hud-title">控制栏</span>
            <button class="btn cast-hud-close" id="hudCloseBtn">✕</button>
          </div>
          <div class="cast-hud-group">
            <button class="btn" id="hudHomeBtn">← 桌面</button>
            <button class="btn warn" id="hudMuteBtn">🔇 声音</button>
            <button class="btn ok" id="hudControlBtn">👆 反控: 开</button>
            <button class="btn" id="hudFitBtn">比例: 完整</button>
            <button class="btn" id="hudFsBtn">⛶ 全屏</button>
            <button class="btn" id="hudStatsBtn">指标: 关</button>
          </div>
          <div class="cast-hud-divider"></div>
          <div class="cast-hud-group" id="hudKeysGroup">
            ${
              isAndroidHost
                ? `<button class="btn" data-key="BACK">◀ 返回</button>
                   <button class="btn" data-key="HOME">● 桌面</button>
                   <button class="btn" data-key="RECENTS">■ 多任务</button>`
                : `<button class="btn" data-key="ESC">ESC</button>
                   <button class="btn" data-key="SPACE">空格/暂停</button>`
            }
          </div>
        </div>
      </div>
    `;

    this.videoEl = document.getElementById('castVideo') as HTMLVideoElement;
    this.placeholderEl = document.getElementById('castPlaceholder') as HTMLElement;
    this.statsEl = document.getElementById('castStats') as HTMLElement;
    this.hudEl = document.getElementById('castHud') as HTMLElement;
    this.muteBtn = document.getElementById('hudMuteBtn') as HTMLButtonElement;
    this.controlBtn = document.getElementById('hudControlBtn') as HTMLButtonElement;
    this.fitBtn = document.getElementById('hudFitBtn') as HTMLButtonElement;
  }

  private bindEvents(): void {
    document.getElementById('castBackHomeBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    document.getElementById('hudHomeBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));

    this.muteBtn.addEventListener('click', async () => {
      this.soundUnlocked = !this.soundUnlocked;
      this.videoEl.muted = !this.soundUnlocked;
      this.opts.ws.sendJson({ type: 'rtc_audio', enabled: this.soundUnlocked });
      if (this.soundUnlocked) {
        this.videoEl.play().catch(() => {});
        await this.pcmPlayer.enable().catch(() => {});
        this.muteBtn.textContent = '🔊 声音已开启';
        this.muteBtn.className = 'btn ok';
      } else {
        this.pcmPlayer.disable();
        this.muteBtn.textContent = '🔇 点击开启声音';
        this.muteBtn.className = 'btn warn';
      }
      this.bumpHud();
    });

    this.controlBtn.addEventListener('click', () => {
      this.controlActive = !this.controlActive;
      this.controlBtn.textContent = this.controlActive ? '👆 反控: 开' : '🚫 反控: 关';
      this.controlBtn.className = this.controlActive ? 'btn ok' : 'btn';
      this.bumpHud();
    });

    this.fitBtn.addEventListener('click', () => {
      this.objectFit = this.objectFit === 'contain' ? 'cover' : 'contain';
      this.videoEl.classList.toggle('cover', this.objectFit === 'cover');
      this.fitBtn.textContent = this.objectFit === 'contain' ? '比例: 完整' : '比例: 铺满';
      this.bumpHud();
    });

    document.getElementById('hudFsBtn')?.addEventListener('click', () => {
      const shell = document.getElementById('castShell');
      if (!document.fullscreenElement) {
        shell?.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
      this.bumpHud();
    });

    document.getElementById('hudStatsBtn')?.addEventListener('click', (e) => {
      this.showStats = !this.showStats;
      this.statsEl.style.display = this.showStats ? 'block' : 'none';
      const btn = e.currentTarget as HTMLButtonElement | null;
      if (btn) btn.textContent = this.showStats ? '指标: 开' : '指标: 关';
      this.bumpHud();
    });

    document.getElementById('hudKeysGroup')?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-key]') as HTMLButtonElement | null;
      if (!btn) return;
      const code = btn.dataset.key as ControlMessage extends { t: 'key'; code: infer C } ? C : never;
      this.sendControl({ t: 'key', code });
      this.bumpHud();
    });

    this.hudEl.addEventListener('pointerdown', () => this.bumpHud());
    document.getElementById('hudCloseBtn')?.addEventListener('click', () => this.setHudOpen(false));
    document.getElementById('castEdgeHandle')?.addEventListener('click', () => this.setHudOpen(!this.hudOpen));
    this.bindTouchControl();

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
      // 点击投屏画面反控时绝不弹出控件；若控制栏当前展开则立即自动收起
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
      // 静音状态下不拉取 ws_pcm 原始音频，避免 1.5Mbps TCP 音频流抢占热点带宽和 JS 主线程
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
      // 关闭浏览器端 WebRTC 抖动缓冲延迟，确保实时画面与触摸反控零滞后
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
    // 客户端也显式将 H.264 置顶，确保车机 8295 走硬件解码管线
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
    } catch { /* ignore unsupported browsers */ }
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
    this.hudEl.classList.toggle('dim', !open);
    if (this.hudTimer !== null) {
      window.clearTimeout(this.hudTimer);
      this.hudTimer = null;
    }
    if (open) {
      this.hudTimer = window.setTimeout(() => {
        if (this.pc) this.setHudOpen(false);
      }, 5000);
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
    if (this.hudTimer !== null) window.clearTimeout(this.hudTimer);
    if (this.statsTimer !== null) window.clearInterval(this.statsTimer);
    this.unsubJson?.();
    this.unsubBin?.();
    this.unsubState?.();
  }
}
