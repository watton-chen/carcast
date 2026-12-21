import type { HostInfo, LaunchableApp, NowPlayingInfo, PortalConfig, PortalWidget, WallpaperAlbumItem } from '../types';
import { appendPinQuery, authFetch, WEB_APP_VERSION } from '../utils/auth';
import { getVisibleWidgets } from '../utils/config';
import { isFullscreenActive, onFullscreenChange, toggleBrowserFullscreen } from '../utils/fullscreen';
import { buildIconSquircleStyle, jyIcon, type JiyueIconName } from '../utils/icons';
import { applyStaggerReveal, closeOverlayAnimated, resolveTabSwapDirection } from '../utils/motion';
import { applyWebTheme, cycleWebTheme, getActiveWebTheme, getWebThemeLabel, WEB_THEMES, type WebTheme } from '../utils/theme';
import {
  loadPhotoFramePrefs,
  PHOTO_FRAME_IDLE_OPTIONS,
  PHOTO_FRAME_INTERVALS,
  PHOTO_FRAME_LAYOUTS,
  PhotoFrameController,
  type PhotoFrameIdleMin,
  type PhotoFrameIntervalSec,
  type PhotoFrameLayout,
  type PhotoFrameMediaKey
} from '../utils/photoFrame';
import {
  CAR_COLOR_OPTIONS,
  CAR_MODEL_OPTIONS,
  CAR_STUDIO_LIGHTING_OPTIONS,
  INTERACTIVE_OVERLAY_PRESETS,
  interactiveWallpaperManager,
  isInteractiveOverlayActive,
  MUSIC_PALETTE_OPTIONS,
  MUSIC_STYLE_OPTIONS,
  WEATHER_MODE_OPTIONS
} from '../utils/interactiveWallpaper';
import { mountLottieMicro, type LottieMicroHandle } from '../utils/lottieMicro';
import {
  buildWallpaperPhotoUrl,
  getWallpaperAlbum,
  getWallpaperAutoRotate,
  getWallpaperLiveMotion,
  isAnimatedWebpWallpaperItem,
  isGifWallpaperItem,
  isVideoWallpaperItem,
  notifyInteractiveNowPlaying,
  setWallpaperAlbum,
  setWallpaperAutoRotate,
  setWallpaperLiveMotion,
  WALLPAPER_PRESETS
} from '../utils/wallpaper';
import type { CarCastWsClient } from '../utils/wsClient';
import {
  loadPinnedApps,
  loadNavShortcuts,
  MUSIC_WEB_APPS,
  saveNavShortcuts,
  savePinnedApps,
  sortAndFilterPhoneApps,
  type MusicWebApp,
  type NavShortcuts,
  type PhoneAppFilter
} from './carApps';

export interface PortalViewOptions {
  container: HTMLElement;
  ws: CarCastWsClient;
  getConfig: () => PortalConfig;
  getInfo: () => HostInfo | null;
  isWsConnected: () => boolean;
  onSelectTheme?: (theme: WebTheme) => void;
  onUpdateWallpaper?: (
    partial: Partial<Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId' | 'wallpaperDim' | 'wallpaperBurnInGuard'>>
  ) => void;
  navigate: (path: string) => void;
}

interface KeptAliveWebApp {
  key: string;
  title: string;
  url: string;
  overlay: HTMLElement;
  offFs: () => void;
  pillDimTimer: number | null;
}

// 后台保活音乐 / 站点应用池（切回座舱后不销毁 iframe，继续后台播歌，再次进入 0ms 秒开）
const keepAliveWebApps = new Map<string, KeptAliveWebApp>();

type StageTab = 'featured' | 'apps_music' | 'web';
const STAGE_TAB_ORDER: readonly StageTab[] = ['featured', 'apps_music', 'web'];
type WallpaperModalTab = 'base' | 'effects' | 'frame';

const BRAND_WING_SVG = `<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`;

const ARROW_SVG = jyIcon('arrowUpRight', 15);

export class PortalView {
  private readonly opts: PortalViewOptions;
  private clockTimer: number | null = null;
  private lastClockStr = '';
  private nowPlayingTimer: number | null = null;
  private toastTimer: number | null = null;
  private idleFrameTimer: number | null = null;
  private unsubFs: (() => void) | null = null;
  private readonly photoFrame: PhotoFrameController;
  private readonly onUserActivityBound = () => this.resetIdlePhotoFrameTimer();

  private stageTab: StageTab = 'featured';
  private wpModalTab: WallpaperModalTab = 'base';
  private phoneFilter: PhoneAppFilter = 'car';
  private phoneQuery = '';
  private pinnedPkgs: Set<string> = loadPinnedApps();
  private navShortcuts: NavShortcuts = loadNavShortcuts();

  private phoneApps: LaunchableApp[] = [];
  private phoneAppsLoaded = false;
  private phoneAppsLoading = false;
  private nowPlaying: NowPlayingInfo | null = null;
  private vinylProgress = 0;
  private vinylProgressTickTimer: number | null = null;
  private renderedAndroidReady: boolean | null = null;
  private renderedProReady: boolean | null = null;
  private renderedCasting: boolean | null = null;
  private fluidLottie: LottieMicroHandle | null = null;
  private vinylWaveLottie: LottieMicroHandle | null = null;
  private readonly onResizeSliderBound = () => this.updateStageTabSlider(false);

  constructor(opts: PortalViewOptions) {
    this.opts = opts;
    this.photoFrame = new PhotoFrameController({
      getConfig: () => this.opts.getConfig(),
      getNowPlaying: () => this.nowPlaying,
      onMediaCommand: (code) => this.dispatchMediaKey(code),
      onSyncActivePhoto: (photoId) => {
        if (this.opts.getConfig().wallpaper === 'custom') {
          this.opts.onUpdateWallpaper?.({ wallpaper: 'custom', activeWallpaperId: photoId });
        }
      },
      onClosed: () => this.resetIdlePhotoFrameTimer()
    });
    this.render();
    this.clockTimer = window.setInterval(() => this.updateClock(), 1000);
    this.ensureProDataIfReady();
    this.nowPlayingTimer = window.setInterval(() => void this.pollNowPlaying(), 4000);
    this.vinylProgressTickTimer = window.setInterval(() => this.tickVinylProgress(), 1000);
    this.unsubFs = onFullscreenChange(() => this.syncDockFullscreenBtn());
    window.addEventListener('pointerdown', this.onUserActivityBound, { passive: true });
    window.addEventListener('keydown', this.onUserActivityBound, { passive: true });
    window.addEventListener('resize', this.onResizeSliderBound, { passive: true });
    this.resetIdlePhotoFrameTimer();
  }

  handlePhotoFrameCommand(action: string): void {
    if (action === 'enter') {
      this.photoFrame.open();
    } else if (action === 'exit') {
      this.photoFrame.close(true);
    } else if (action === 'next') {
      if (!this.photoFrame.isOpen()) this.photoFrame.open();
      this.photoFrame.stepPhoto(1);
    } else if (action === 'prev') {
      if (!this.photoFrame.isOpen()) this.photoFrame.open();
      this.photoFrame.stepPhoto(-1);
    }
  }

  onAlbumUpdated(): void {
    this.photoFrame.refreshAlbumFromStore();
  }

  private resetIdlePhotoFrameTimer(): void {
    if (this.idleFrameTimer !== null) {
      window.clearTimeout(this.idleFrameTimer);
      this.idleFrameTimer = null;
    }
    const idleMin = loadPhotoFramePrefs().idleAutoEnterMin;
    if (idleMin <= 0 || this.photoFrame.isOpen()) return;
    this.idleFrameTimer = window.setTimeout(() => {
      if (this.photoFrame.isOpen()) return;
      if (this.opts.getInfo()?.casting) return;
      if (document.querySelector('.cos-modal-backdrop') || document.querySelector('.cos-web-shell-overlay')) return;
      this.photoFrame.open();
    }, idleMin * 60_000);
  }

  private syncDockFullscreenBtn(): void {
    const fsBtn = document.getElementById('dockFsBtn');
    if (!fsBtn) return;
    const active = isFullscreenActive();
    fsBtn.classList.toggle('active', active);
    const lbl = fsBtn.querySelector('.dock-icon-label');
    if (lbl) lbl.textContent = active ? '退出' : '全屏';
  }

  private isAndroidAppsReady(): boolean {
    const info = this.opts.getInfo();
    return Boolean(info && (info.platform === 'android' || info.appsAvailable));
  }

  private isProReady(): boolean {
    const info = this.opts.getInfo();
    return Boolean(info?.advancedEnabled && info?.shizukuReady);
  }

  private ensureProDataIfReady(): void {
    if (this.isAndroidAppsReady() && !this.phoneAppsLoaded && !this.phoneAppsLoading) {
      void this.fetchPhoneApps();
    }
    if (this.isAndroidAppsReady() || this.isProReady()) {
      void this.pollNowPlaying();
    }
  }

  private async fetchPhoneApps(): Promise<void> {
    this.phoneAppsLoading = true;
    try {
      const res = await authFetch('/api/apps');
      if (res.ok) {
        const raw = await res.json();
        this.phoneApps = Array.isArray(raw) ? raw : Array.isArray(raw?.apps) ? raw.apps : [];
        this.phoneAppsLoaded = true;
        this.renderStageBodyOnly();
      }
    } catch { /* ignore */ }
    finally {
      this.phoneAppsLoading = false;
    }
  }

  private async pollNowPlaying(): Promise<void> {
    if (!this.isAndroidAppsReady() && !this.isProReady()) return;
    try {
      const endpoint = this.isProReady() ? '/api/shizuku/now-playing' : '/api/now-playing';
      const res = await authFetch(endpoint);
      if (!res.ok) return;
      const incoming = (await res.json()) as NowPlayingInfo;
      const prevTitle = this.nowPlaying?.title || '';
      this.nowPlaying = incoming;
      if (!incoming.active) {
        this.vinylProgress = 0;
      } else if (incoming.durationMs && incoming.durationMs > 0 && typeof incoming.positionMs === 'number') {
        this.vinylProgress = Math.max(0.02, Math.min(0.98, incoming.positionMs / incoming.durationMs));
      } else if (incoming.title !== prevTitle || this.vinylProgress <= 0) {
        // 未提供总时长时按位置估算或从 0.24 平滑推进，确保进度环与光珠自然生动
        const pos = incoming.positionMs || 0;
        this.vinylProgress = pos > 0 ? Math.max(0.06, Math.min(0.94, (pos % 210_000) / 210_000)) : 0.28;
      }
      this.updateNowPlayingDom();
    } catch { /* ignore */ }
  }

  private tickVinylProgress(): void {
    if (!this.nowPlaying?.active || !this.nowPlaying.playing) return;
    const step = this.nowPlaying.durationMs && this.nowPlaying.durationMs > 0
      ? 1000 / this.nowPlaying.durationMs
      : 1 / 210;
    this.vinylProgress += step;
    if (this.vinylProgress >= 0.98) this.vinylProgress = 0.04;
    this.updateVinylRingDom();
  }

  private updateVinylRingDom(): void {
    const arc = document.getElementById('vinylProgArc') as SVGCircleElement | null;
    const dot = document.getElementById('vinylProgDot') as SVGCircleElement | null;
    if (!arc || !dot) return;

    const isActive = Boolean(this.nowPlaying?.active && this.nowPlaying.title);
    const radius = 58;
    const circumference = 2 * Math.PI * radius;
    if (!isActive || this.vinylProgress <= 0) {
      arc.style.opacity = '0';
      dot.style.opacity = '0';
      arc.style.strokeDashoffset = String(circumference);
      return;
    }

    const p = Math.max(0.02, Math.min(0.98, this.vinylProgress));
    arc.style.opacity = '1';
    arc.style.strokeDasharray = `${circumference}`;
    arc.style.strokeDashoffset = String(circumference * (1 - p));

    // 光珠坐标计算（圆心 68, 68，起点 12 点钟方向 -90° 顺时针）
    const rad = (-90 + p * 360) * (Math.PI / 180);
    const dx = 68 + radius * Math.cos(rad);
    const dy = 68 + radius * Math.sin(rad);
    dot.setAttribute('cx', dx.toFixed(2));
    dot.setAttribute('cy', dy.toFixed(2));
    dot.style.opacity = '1';
  }

  private updateNowPlayingDom(): void {
    const cardEl = document.getElementById('portalVinylCard');
    const titleEl = document.getElementById('portalNpTitle');
    const artistEl = document.getElementById('portalNpArtist');
    const playBtn = document.getElementById('portalNpPlayBtn');
    const coverImg = document.getElementById('vinylCoverImg') as HTMLImageElement | null;
    if (!cardEl || !titleEl || !artistEl || !playBtn) return;

    const np = this.nowPlaying;
    const isActive = Boolean(np?.active && np.title);
    const isPlaying = Boolean(isActive && np?.playing);
    const hasCover = Boolean(isActive && np?.artworkUrl);

    const vinylState: 'idle' | 'playing' | 'paused' = !isActive ? 'idle' : isPlaying ? 'playing' : 'paused';
    cardEl.dataset.vinylState = vinylState;
    cardEl.dataset.hasCover = hasCover ? '1' : '0';

    if (isActive && np) {
      titleEl.textContent = np.title;
      artistEl.textContent = np.artist || '未知艺术家';
      artistEl.style.display = 'block';
      playBtn.innerHTML = jyIcon(isPlaying ? 'solidPause' : 'solidPlay', 22);
      if (coverImg) {
        if (hasCover && np.artworkUrl) {
          if (coverImg.dataset.src !== np.artworkUrl) {
            coverImg.dataset.src = np.artworkUrl;
            coverImg.src = np.artworkUrl;
          }
          coverImg.style.display = 'block';
        } else {
          coverImg.style.display = 'none';
        }
      }
    } else {
      titleEl.textContent = '未在播放';
      artistEl.textContent = '';
      artistEl.style.display = 'none';
      playBtn.innerHTML = jyIcon('solidPlay', 22);
      if (coverImg) {
        coverImg.style.display = 'none';
      }
    }
    this.vinylWaveLottie?.setActive(isPlaying);
    const waveSlot = document.getElementById('portalNpWaveLottie');
    if (waveSlot) waveSlot.classList.toggle('is-playing', isPlaying);
    this.updateVinylRingDom();
    this.photoFrame.syncNowPlaying();
    notifyInteractiveNowPlaying(this.nowPlaying);
  }

  private dispatchMediaKey(code: PhotoFrameMediaKey): void {
    this.opts.ws.sendJson({ type: 'control', payload: { t: 'key', code } });
    // 若 WS 短暂重连，走 HTTP 兜底确保息屏相框切歌同样 100% 响应
    if (!this.opts.isWsConnected()) {
      void authFetch('/api/media-control', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      }).catch(() => {});
    }
    if (code === 'MEDIA_PLAY_PAUSE') {
      if (this.nowPlaying?.active) {
        this.nowPlaying = { ...this.nowPlaying, playing: !this.nowPlaying.playing };
        this.updateNowPlayingDom();
      } else {
        this.nowPlaying = {
          active: true,
          playing: true,
          title: '手机音乐播放中',
          artist: '已连接手机音频',
          packageName: ''
        };
        this.vinylProgress = 0.24;
        this.updateNowPlayingDom();
      }
    }
    window.setTimeout(() => void this.pollNowPlaying(), 650);
  }

  render(): void {
    // 若用户正在输入框打字（搜目的地或搜应用），仅局部更新状态，绝不打断输入焦点
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
      this.ensureProDataIfReady();
      this.updateLiveBadgesOnly();
      return;
    }

    const config = this.opts.getConfig();
    const info = this.opts.getInfo();
    const wsOk = this.opts.isWsConnected();
    const androidAppsReady = this.isAndroidAppsReady();
    const proReady = this.isProReady();
    this.renderedAndroidReady = androidAppsReady;
    this.renderedProReady = proReady;
    this.renderedCasting = Boolean(info?.casting);
    this.ensureProDataIfReady();

    const activeTheme = getActiveWebTheme();
    applyWebTheme(activeTheme, false);

    const root = this.opts.container;
    this.fluidLottie?.destroy();
    this.fluidLottie = null;
    this.vinylWaveLottie?.destroy();
    this.vinylWaveLottie = null;
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'cos-shell';

    // ===== 1. 左侧常驻悬浮 Dock（去重时钟，仅留状态灯与 4 大高频直达） =====
    const dock = document.createElement('aside');
    dock.className = 'cos-dock';
    const dotClass = !wsOk ? 'dot' : info?.casting ? 'dot live' : 'dot on';
    dock.innerHTML = `
      <div class="dock-clock-wrap">
        <div class="dock-pulse"><span class="${dotClass}" id="dockStatusDot"></span><span id="dockStatusTxt">${info?.casting ? 'LIVE' : wsOk ? '在线' : '离线'}</span></div>
      </div>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          ${jyIcon('portal', 26, 'dock-icon-svg')}
          <span class="dock-icon-label">桌面</span>
        </button>
        <button class="dock-icon-btn" id="dockMediaBtn" title="本地影院与音乐">
          ${jyIcon('media', 26, 'dock-icon-svg')}
          <span class="dock-icon-label">影音</span>
        </button>
        <button class="dock-icon-btn ${info?.casting ? 'live-ring' : ''}" id="dockCastBtn" title="实时投屏">
          ${jyIcon('cast', 26, 'dock-icon-svg')}
          <span class="dock-icon-label">投屏</span>
        </button>
        <button class="dock-icon-btn" id="dockFsBtn" title="全屏显示">
          ${jyIcon('fullscreen', 26, 'dock-icon-svg')}
          <span class="dock-icon-label">全屏</span>
        </button>
      </div>
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 JY Cast · 连接地址与帮助">${BRAND_WING_SVG}</button>
    `;
    shell.appendChild(dock);

    // ===== 2. 主工作区 =====
    const main = document.createElement('main');
    main.className = 'cos-main';

    // 2.1 极简顶栏：连接状态 + 壁纸/相框/主题 3 个大触控按钮
    if (config.showStatusBar) {
      const topBar = document.createElement('div');
      topBar.className = 'cos-topbar';
      const hostLabel = info
        ? `${info.deviceName} · ${info.casting ? (info.sourceName || '投屏运行中') : proReady ? '独立副屏与直达就绪' : '座舱互联在线'}`
        : wsOk
          ? '设备已连接'
          : '正在连接手机...';
      const themeIcon =
        activeTheme === 'frost'
          ? jyIcon('sparkle', 16)
          : activeTheme === 'light'
            ? jyIcon('sun', 16)
            : activeTheme === 'amoled'
              ? jyIcon('amoled', 16)
              : jyIcon('moon', 16);
      const themeText = getWebThemeLabel(activeTheme);
      const wpText = isInteractiveOverlayActive(config.interactiveOverlay)
        ? `壁纸 · ${INTERACTIVE_OVERLAY_PRESETS.find((p) => p.id === config.interactiveOverlay)?.shortName || '特效'}`
        : '壁纸';
      const runningBgApp = Array.from(keepAliveWebApps.values()).pop() || null;
      topBar.innerHTML = `
        <div class="cos-fluid-cloud ${info?.casting ? 'live' : ''}" id="fluidCloudPill" title="${info?.casting ? '点击切入实时投屏' : '点击查看设备连接信息'}">
          <span class="fluid-mark">${BRAND_WING_SVG}</span>
          <div class="fluid-text-group">
            <span class="fluid-lottie-slot" id="fluidLottieSlot" aria-hidden="true"></span>
            <span class="${dotClass}" id="fluidStatusDot" style="display:none;"></span>
            <span id="fluidHostTxt">${escapeHtml(hostLabel)}</span>
          </div>
          ${info?.casting ? `<span class="fluid-cta" id="fluidCtaTxt">LIVE →</span>` : ''}
        </div>
        <div class="cos-top-right">
          ${runningBgApp ? `
            <div class="cos-chip cos-bg-app-chip" id="bgAppChip">
              <button class="bg-app-resume" id="bgAppResumeBtn" title="回到后台运行中的应用">${jyIcon('music', 15)}<span>${escapeHtml(truncate(runningBgApp.title, 8))} · 后台</span></button>
              <button class="bg-app-stop" id="bgAppStopBtn" title="停止后台播放" aria-label="停止后台播放">✕</button>
            </div>
          ` : ''}
          <button class="cos-chip cos-chip-btn ${config.wallpaper !== 'none' || config.interactiveOverlay !== 'none' ? 'active-chip' : ''}" id="wallpaperBtn">${jyIcon('wallpaper', 16)}<span>${escapeHtml(wpText)}</span></button>
          <button class="cos-chip cos-chip-btn cos-pf-launch-chip" id="photoFrameBtn" title="一键进入息屏电子相框">${jyIcon('clock', 16)}<span>息屏相框</span></button>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${themeIcon}<span>${themeText}</span></button>
        </div>
      `;
      main.appendChild(topBar);
    }

    // 2.2 Web-First 双区主框架：左原生控制柱（36%）+ 右车机应用主舞台（64%）
    const cockpit = document.createElement('div');
    cockpit.className = 'cos-cockpit-grid cos-cockpit-webfirst';

    cockpit.appendChild(this.buildLeftPillar(config, info, androidAppsReady, proReady));
    cockpit.appendChild(this.buildAppStage(config, info, androidAppsReady, proReady));

    main.appendChild(cockpit);
    shell.appendChild(main);

    // 轻提示 Toast & 无感启动蒙层
    const toast = document.createElement('div');
    toast.id = 'portalToast';
    toast.className = 'cos-portal-toast';
    toast.style.display = 'none';
    shell.appendChild(toast);

    root.appendChild(shell);

    // Dock & 顶栏事件
    dock.querySelector('#dockHomeBtn')?.addEventListener('click', () => {
      if (this.stageTab !== 'featured') {
        const dir = resolveTabSwapDirection(STAGE_TAB_ORDER, this.stageTab, 'featured');
        this.stageTab = 'featured';
        this.syncStageTabButtons();
        this.renderStageBodyOnly(dir);
      }
    });
    dock.querySelector('#dockCastBtn')?.addEventListener('click', () => this.opts.navigate('/cast'));
    dock.querySelector('#dockMediaBtn')?.addEventListener('click', () => this.opts.navigate('/media'));
    dock.querySelector('#dockFsBtn')?.addEventListener('click', () => {
      void toggleBrowserFullscreen(document.documentElement).then(() => this.syncDockFullscreenBtn());
    });
    this.syncDockFullscreenBtn();
    dock.querySelector('#dockAboutBtn')?.addEventListener('click', () => this.openAboutModal(info));
    main.querySelector('#fluidCloudPill')?.addEventListener('click', () => {
      if (info?.casting) {
        this.opts.navigate('/cast');
      } else {
        this.openAboutModal(info);
      }
    });
    main.querySelector('#bgAppResumeBtn')?.addEventListener('click', () => {
      const latest = Array.from(keepAliveWebApps.values()).pop();
      if (latest) this.openEmbeddedWebShell(latest.key, latest.title, latest.url);
    });
    main.querySelector('#bgAppStopBtn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const latest = Array.from(keepAliveWebApps.values()).pop();
      if (latest) {
        this.destroyKeepAliveWebApp(latest.key);
        this.render();
        this.showToast(`已停止后台应用：${latest.title}`);
      }
    });
    main.querySelector('#wallpaperBtn')?.addEventListener('click', () => this.openWallpaperModal(info));
    main.querySelector('#photoFrameBtn')?.addEventListener('click', () => this.openWallpaperClockScreen());
    main.querySelector('#themeToggleBtn')?.addEventListener('click', () => {
      const next = cycleWebTheme(activeTheme);
      if (this.opts.onSelectTheme) {
        this.opts.onSelectTheme(next);
      } else {
        applyWebTheme(next, true);
        this.render();
      }
    });

    this.renderStageBodyOnly();
    this.updateNowPlayingDom();

    // 挂载极越光场 Lottie 微动效（LTPO AMOLED 自动暂停）
    const fluidSlot = document.getElementById('fluidLottieSlot');
    if (fluidSlot) {
      this.fluidLottie = mountLottieMicro(fluidSlot, info?.casting ? 'cast_live' : 'link_handshake', {
        active: Boolean(info?.casting || wsOk),
        speed: info?.casting ? 1.05 : 0.85
      });
    }
    const waveSlot = document.getElementById('portalNpWaveLottie');
    if (waveSlot) {
      this.vinylWaveLottie = mountLottieMicro(waveSlot, 'music_wave', {
        active: Boolean(this.nowPlaying?.active && this.nowPlaying?.playing)
      });
    }
    window.requestAnimationFrame(() => this.updateStageTabSlider(false));
  }

  private buildLeftPillar(
    config: PortalConfig,
    info: HostInfo | null,
    androidAppsReady: boolean,
    proReady: boolean
  ): HTMLElement {
    const col = document.createElement('section');
    col.className = 'cos-left-pillar';

    // 1) Flux 紧凑大时钟 + 宿主信息卡
    const clockCard = document.createElement('div');
    clockCard.className = 'cos-flux-card';
    const hostSub = info
      ? `${info.deviceName} · ${proReady ? '内置 UID 2000 副屏直达' : androidAppsReady ? '原生车机直达就绪' : '60fps 纯局域网互联'}`
      : '请保持车机与手机处于同一局域网';
    clockCard.innerHTML = `
      <div class="flux-row">
        <div class="flux-left">
          ${config.showClock ? `<div class="flux-time" id="heroFluxClock">${formatNow()}</div>` : ''}
          <div class="flux-date" id="heroFluxDate">${formatDateLongCN()}</div>
          <div class="flux-host">${escapeHtml(hostSub)}</div>
        </div>
        <div class="flux-mini-orb">
          <div class="flux-orb-ring"></div>
          <div class="flux-orb-core">${BRAND_WING_SVG}</div>
        </div>
      </div>
    `;
    col.appendChild(clockCard);

    if (androidAppsReady) {
      // 2) Android 端（免 Shizuku 可用！）：🧭 一键直达原生导航（高德 / 百度 DeepLink）
      const navCard = document.createElement('div');
      navCard.className = 'cos-nav-card';
      const homeLabel = this.navShortcuts.home ? truncate(this.navShortcuts.home, 10) : '点此设置家的地址';
      const workLabel = this.navShortcuts.work ? truncate(this.navShortcuts.work, 10) : '点此设置公司地址';
      navCard.innerHTML = `
        <div class="pillar-card-head">
          <span class="pillar-card-title">${jyIcon('compass', 17)}<span>原生车机导航</span></span>
          <button class="pillar-ghost-btn" id="portalNavSettingsBtn">${jyIcon('tune', 15)}<span>地址</span></button>
        </div>
        <div class="nav-quick-grid">
          <button class="nav-shortcut-btn" id="portalNavHomeBtn">
            <span class="nav-ico jy-tinted-box" style="${buildIconSquircleStyle('#6b21d9')}">${jyIcon('home', 19)}</span>
            <span class="nav-meta"><strong>导航回家</strong><small>${escapeHtml(homeLabel)}</small></span>
          </button>
          <button class="nav-shortcut-btn" id="portalNavWorkBtn">
            <span class="nav-ico jy-tinted-box" style="${buildIconSquircleStyle('#0284c7')}">${jyIcon('building', 19)}</span>
            <span class="nav-meta"><strong>去公司</strong><small>${escapeHtml(workLabel)}</small></span>
          </button>
        </div>
        <div class="nav-search-row">
          <input class="nav-search-input" id="portalNavInput" type="text" placeholder="输入目的地，直接拉起高德/百度原生导航..." autocomplete="off" />
          <button class="nav-go-btn" id="portalNavGoBtn">出发 →</button>
        </div>
      `;
      col.appendChild(navCard);

      navCard.querySelector('#portalNavSettingsBtn')?.addEventListener('click', () => this.openNavSettingsModal());
      navCard.querySelector('#portalNavHomeBtn')?.addEventListener('click', () => {
        if (!this.navShortcuts.home) {
          this.openNavSettingsModal();
        } else {
          void this.triggerNativeNavigation(this.navShortcuts.home);
        }
      });
      navCard.querySelector('#portalNavWorkBtn')?.addEventListener('click', () => {
        if (!this.navShortcuts.work) {
          this.openNavSettingsModal();
        } else {
          void this.triggerNativeNavigation(this.navShortcuts.work);
        }
      });
      const navInput = navCard.querySelector('#portalNavInput') as HTMLInputElement;
      const submitNav = () => {
        const dest = navInput.value.trim();
        if (!dest) {
          this.showToast('请输入目的地名称');
          return;
        }
        void this.triggerNativeNavigation(dest);
      };
      navCard.querySelector('#portalNavGoBtn')?.addEventListener('click', submitNav);
      navInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitNav();
        }
      });

      // 3) Android 端（免 Shizuku 可用！）：高保真「黑胶唱臂」音乐空间卡片
      // 4 态完整还原：01 未播放 / 02 暂无封面（黑胶旋转+唱臂入轨）/ 03 正在播放（封面+光环+唱臂）/ 04 已暂停（唱臂离轨）
      const npCard = document.createElement('div');
      npCard.id = 'portalVinylCard';
      npCard.className = 'cos-now-card vinyl-card';
      npCard.dataset.vinylState = 'idle';
      npCard.dataset.hasCover = '0';
      npCard.innerHTML = `
        <div class="vinyl-deck" aria-hidden="true">
          <svg class="vinyl-progress-svg" viewBox="0 0 136 136">
            <defs>
              <linearGradient id="vinylProgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#38bdf8"/>
                <stop offset="52%" stop-color="#2dd4bf"/>
                <stop offset="100%" stop-color="#7dd3fc"/>
              </linearGradient>
              <filter id="vinylDotGlow" x="-80%" y="-80%" width="260%" height="260%">
                <feGaussianBlur stdDeviation="2.6" result="blur"/>
                <feMerge>
                  <feMergeNode in="blur"/>
                  <feMergeNode in="SourceGraphic"/>
                </feMerge>
              </filter>
            </defs>
            <circle class="vinyl-prog-track" cx="68" cy="68" r="58"/>
            <circle class="vinyl-prog-arc" id="vinylProgArc" cx="68" cy="68" r="58" transform="rotate(-90 68 68)" stroke="url(#vinylProgGrad)" stroke-dasharray="364.42" stroke-dashoffset="364.42"/>
            <circle class="vinyl-prog-dot" id="vinylProgDot" cx="68" cy="10" r="3.8" filter="url(#vinylDotGlow)"/>
          </svg>

          <div class="vinyl-disc-wrap">
            <div class="vinyl-disc" id="vinylDisc">
              <div class="vinyl-grooves"></div>
              <div class="vinyl-sheen"></div>
              <div class="vinyl-label-default">
                <span class="vinyl-label-ring"></span>
                <span class="vinyl-spindle"></span>
              </div>
              <img class="vinyl-cover-img" id="vinylCoverImg" alt="" style="display:none;" />
            </div>
          </div>

          <svg class="vinyl-tonearm-svg" id="vinylTonearm" viewBox="0 0 60 124">
            <defs>
              <linearGradient id="armMetal" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#cbd5e1"/>
                <stop offset="48%" stop-color="#f8fafc"/>
                <stop offset="100%" stop-color="#94a3b8"/>
              </linearGradient>
              <linearGradient id="armBase" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#475569"/>
                <stop offset="100%" stop-color="#0f172a"/>
              </linearGradient>
              <linearGradient id="armHead" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#334155"/>
                <stop offset="100%" stop-color="#0f172a"/>
              </linearGradient>
            </defs>
            <!-- 顶枢转轴底座 -->
            <circle cx="30" cy="18" r="10.5" fill="url(#armBase)" stroke="rgba(255,255,255,0.45)" stroke-width="1"/>
            <circle cx="30" cy="18" r="5.2" fill="#e2e8f0"/>
            <circle cx="30" cy="18" r="2.2" fill="#1e293b"/>
            <!-- 金属唱臂管身 -->
            <path d="M30 24 L30 74 Q30 85 21 95" fill="none" stroke="rgba(15,23,42,0.28)" stroke-width="6.5" stroke-linecap="round" transform="translate(1.5,2)"/>
            <path d="M30 24 L30 74 Q30 85 21 95" fill="none" stroke="url(#armMetal)" stroke-width="4.4" stroke-linecap="round"/>
            <!-- 唱头与唱针 -->
            <g transform="translate(17 92) rotate(34)">
              <rect x="-5.5" y="-2" width="11" height="17" rx="3.2" fill="url(#armHead)" stroke="rgba(255,255,255,0.35)" stroke-width="0.8"/>
              <rect x="-2.4" y="2.2" width="4.8" height="7" rx="1.2" fill="#cbd5e1" opacity="0.72"/>
              <line x1="0" y1="15" x2="0" y2="18.5" stroke="#e2e8f0" stroke-width="1.6" stroke-linecap="round"/>
            </g>
          </svg>
        </div>

        <div class="vinyl-body">
          <div class="vinyl-meta-row">
            <div class="vinyl-text-stack">
              <div class="vinyl-title-line">
                <span class="vinyl-wave-lottie" id="portalNpWaveLottie" aria-hidden="true"></span>
                <div class="vinyl-title" id="portalNpTitle">未在播放</div>
              </div>
              <div class="vinyl-artist" id="portalNpArtist" style="display:none;"></div>
            </div>
            <div class="vinyl-vol-mini">
              <button class="vinyl-vol-btn" data-np-key="VOL_DOWN" title="音量减">${jyIcon('volDown', 15)}</button>
              <button class="vinyl-vol-btn" data-np-key="VOL_UP" title="音量加">${jyIcon('volUp', 15)}</button>
            </div>
          </div>

          <div class="vinyl-transport-pill">
            <button class="vinyl-ctrl-btn" data-np-key="MEDIA_PREV" title="上一首">${jyIcon('solidPrev', 22)}</button>
            <button class="vinyl-play-btn" id="portalNpPlayBtn" data-np-key="MEDIA_PLAY_PAUSE" title="播放/暂停">${jyIcon('solidPlay', 22)}</button>
            <button class="vinyl-ctrl-btn" data-np-key="MEDIA_NEXT" title="下一首">${jyIcon('solidNext', 22)}</button>
          </div>
        </div>
      `;
      col.appendChild(npCard);

      npCard.querySelectorAll<HTMLButtonElement>('[data-np-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.dataset.npKey as PhotoFrameMediaKey | undefined;
          if (!code) return;
          this.dispatchMediaKey(code);
        });
      });
    } else {
      // 标准模式：突出原生 60fps 本地影院与无损音乐台（无需投屏！）
      const cinemaCard = document.createElement('div');
      cinemaCard.className = 'cos-media-hero cos-media-pillar';
      cinemaCard.innerHTML = `
        <div class="card-head">
          <div class="card-icon-squircle jy-tinted-box" style="${buildIconSquircleStyle('#10b981')}">${jyIcon('media', 26)}</div>
          <span class="card-tag">60fps 硬件直解</span>
        </div>
        <div class="media-hero-mid">
          <div class="card-title">本地车机影院 & 音乐台</div>
          <div class="card-sub">原画直放 · 断点续播 · 倍速切换 · 大封面无损连播</div>
        </div>
        <div class="media-hero-foot">
          <div class="hero-specs">
            <span class="spec-pill">MP4 / MKV</span>
            <span class="spec-pill">FLAC / MP3</span>
          </div>
          <span class="cos-soft-btn">进入影音 →</span>
        </div>
      `;
      cinemaCard.addEventListener('click', () => this.opts.navigate('/media'));
      col.appendChild(cinemaCard);
    }

    // 4) 仅当后台虚拟副屏正在运行时显示一条紧凑「正在投屏」控制条，平时不重复放置投屏卡片（左侧 Dock 已有唯一入口）
    const isLive = Boolean(info?.casting);
    if (isLive) {
      const castMini = document.createElement('div');
      castMini.id = 'portalCastMiniCard';
      castMini.className = 'cos-cast-mini-card live';
      castMini.innerHTML = `
        <div class="cast-mini-left" id="portalEnterCastArea">
          <span class="cast-mini-ico jy-tinted-box" style="${buildIconSquircleStyle('#6b21d9')}">${jyIcon('cast', 22)}</span>
          <div class="cast-mini-text">
            <div class="cast-mini-title" id="portalCastMiniTitle">LIVE · ${escapeHtml(info?.sourceName || '投屏运行中')}</div>
            <div class="cast-mini-sub" id="portalCastMiniSub">点击立即切入 60fps 画面</div>
          </div>
        </div>
        <div class="cast-mini-actions">
          ${info?.virtualMode && proReady ? `<button class="cast-mini-stop" id="portalStopVirtualBtn" title="关闭后台虚拟副屏省电">${jyIcon('stop', 16)}</button>` : ''}
          <button class="cast-mini-go" id="portalEnterCastBtn">观看 →</button>
        </div>
      `;
      col.appendChild(castMini);

      castMini.querySelector('#portalEnterCastArea')?.addEventListener('click', () => this.opts.navigate('/cast'));
      castMini.querySelector('#portalEnterCastBtn')?.addEventListener('click', () => this.opts.navigate('/cast'));
      castMini.querySelector('#portalStopVirtualBtn')?.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        try {
          await authFetch('/api/shizuku/stop-virtual', { method: 'POST' });
          this.showToast('已关闭后台虚拟副屏，手机更省电');
        } catch {
          this.showToast('关闭副屏失败');
        }
      });
    }

    return col;
  }

  private buildAppStage(
    config: PortalConfig,
    info: HostInfo | null,
    androidAppsReady: boolean,
    proReady: boolean
  ): HTMLElement {
    const stage = document.createElement('section');
    stage.className = 'cos-app-stage';

    const dpiVal = info?.virtualDpi || 200;
    stage.innerHTML = `
      <div class="stage-head">
        <div class="stage-tabs" id="portalStageTabs">
          <span class="stage-tab-slider" id="portalStageTabSlider" aria-hidden="true"></span>
          <button class="stage-tab ${this.stageTab === 'featured' ? 'active' : ''}" data-stage-tab="featured">${jyIcon('sparkle', 16)}<span>精选</span></button>
          <button class="stage-tab ${this.stageTab === 'apps_music' ? 'active' : ''}" data-stage-tab="apps_music">${jyIcon('music', 16)}<span>原生与音乐</span></button>
          <button class="stage-tab ${this.stageTab === 'web' ? 'active' : ''}" data-stage-tab="web">${jyIcon('globe', 16)}<span>影院与站点</span></button>
        </div>
        <div class="stage-head-right" id="portalStageControls" style="display:${proReady && this.stageTab === 'apps_music' ? 'flex' : 'none'};">
          ${proReady ? `
            <div class="stage-dpi-pills" title="虚拟副屏布局密度">
              <button class="stage-dpi-btn ${dpiVal === 180 ? 'active' : ''}" data-portal-dpi="180">平板</button>
              <button class="stage-dpi-btn ${dpiVal === 200 ? 'active' : ''}" data-portal-dpi="200">标准</button>
              <button class="stage-dpi-btn ${dpiVal === 240 ? 'active' : ''}" data-portal-dpi="240">大字</button>
            </div>
          ` : ''}
        </div>
      </div>

      ${androidAppsReady ? `
        <div class="stage-phone-bar" id="portalPhoneBar" style="display:${this.stageTab === 'apps_music' ? 'flex' : 'none'};">
          <div class="stage-sub-pills">
            <button class="stage-sub-pill ${this.phoneFilter === 'car' ? 'active' : ''}" data-phone-filter="car">${jyIcon('car', 15)}<span>全部车机/HD</span></button>
            <button class="stage-sub-pill ${this.phoneFilter === 'nav' ? 'active' : ''}" data-phone-filter="nav">${jyIcon('compass', 15)}<span>导航</span></button>
            <button class="stage-sub-pill ${this.phoneFilter === 'music' ? 'active' : ''}" data-phone-filter="music">${jyIcon('music', 15)}<span>音乐</span></button>
            <button class="stage-sub-pill ${this.phoneFilter === 'video' ? 'active' : ''}" data-phone-filter="video">${jyIcon('film', 15)}<span>影音</span></button>
          </div>
          <div class="stage-phone-right">
            <input class="stage-search-input" id="portalAppSearch" type="search" value="${escapeHtml(this.phoneQuery)}" placeholder="搜索车机/HD 应用..." autocomplete="off" />
          </div>
        </div>
      ` : ''}

      <div class="stage-body" id="portalStageBody"></div>
    `;

    // 绑定 Tab 切换（方向感知微滑入动效）
    stage.querySelectorAll<HTMLButtonElement>('[data-stage-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.stageTab as StageTab | undefined;
        if (!t || t === this.stageTab) return;
        const dir = resolveTabSwapDirection(STAGE_TAB_ORDER, this.stageTab, t);
        this.stageTab = t;
        this.syncStageTabButtons();
        this.renderStageBodyOnly(dir);
      });
    });

    stage.querySelectorAll<HTMLButtonElement>('[data-phone-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.phoneFilter as PhoneAppFilter | undefined;
        if (!f) return;
        this.phoneFilter = f;
        stage.querySelectorAll<HTMLButtonElement>('[data-phone-filter]').forEach((b) =>
          b.classList.toggle('active', b.dataset.phoneFilter === f)
        );
        this.renderStageBodyOnly();
      });
    });

    stage.querySelectorAll<HTMLButtonElement>('[data-portal-dpi]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const dpi = Number(btn.dataset.portalDpi || 200);
        try {
          await authFetch('/api/shizuku/display', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dpi })
          });
          stage.querySelectorAll<HTMLButtonElement>('[data-portal-dpi]').forEach((b) =>
            b.classList.toggle('active', Number(b.dataset.portalDpi) === dpi)
          );
          this.showToast(`副屏布局密度已设为 ${dpi} DPI`);
        } catch {
          this.showToast('调整副屏 DPI 失败');
        }
      });
    });

    const searchInput = stage.querySelector('#portalAppSearch') as HTMLInputElement | null;
    searchInput?.addEventListener('input', () => {
      this.phoneQuery = searchInput.value;
      this.renderStageBodyOnly();
    });

    return stage;
  }

  private syncStageTabButtons(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-stage-tab]').forEach((b) =>
      b.classList.toggle('active', b.dataset.stageTab === this.stageTab)
    );
    const bar = document.getElementById('portalPhoneBar');
    if (bar) bar.style.display = this.stageTab === 'apps_music' ? 'flex' : 'none';
    const stageCtrl = document.getElementById('portalStageControls');
    if (stageCtrl) stageCtrl.style.display = this.isProReady() && this.stageTab === 'apps_music' ? 'flex' : 'none';
    this.updateStageTabSlider(true);
  }

  private updateStageTabSlider(animate: boolean): void {
    const tabsEl = document.getElementById('portalStageTabs');
    const slider = document.getElementById('portalStageTabSlider');
    if (!tabsEl || !slider) return;
    const activeBtn = tabsEl.querySelector<HTMLButtonElement>(`.stage-tab[data-stage-tab="${this.stageTab}"]`);
    if (!activeBtn) {
      slider.style.opacity = '0';
      return;
    }
    const left = activeBtn.offsetLeft;
    const width = activeBtn.offsetWidth;
    if (width <= 0) return;
    if (!animate) {
      slider.style.transition = 'none';
    }
    slider.style.width = `${width}px`;
    slider.style.transform = `translate3d(${left}px, 0, 0)`;
    slider.style.opacity = '1';
    if (!animate) {
      void slider.offsetWidth;
      slider.style.transition = '';
    }
  }

  private renderStageBodyOnly(animate: false | 'left' | 'right' = false): void {
    const body = document.getElementById('portalStageBody');
    if (!body) return;
    body.innerHTML = '';
    if (animate) {
      body.classList.remove('stage-body-swap', 'stage-swap-left', 'stage-swap-right');
      void body.offsetWidth;
      const cls = animate === 'left' ? 'stage-swap-left' : 'stage-swap-right';
      body.classList.add(cls);
      body.addEventListener('animationend', () => body.classList.remove(cls), { once: true });
    }

    const config = this.opts.getConfig();
    const info = this.opts.getInfo();
    const androidAppsReady = this.isAndroidAppsReady();
    const proReady = this.isProReady();
    const widgets = getVisibleWidgets(config);
    const webWidgets = widgets.filter((w) => w.type !== 'cast' && w.type !== 'media');

    if (this.stageTab === 'apps_music') {
      const wrap = document.createElement('div');
      wrap.className = 'stage-featured-wrap';

      if (androidAppsReady) {
        const list = sortAndFilterPhoneApps(this.phoneApps, this.phoneFilter, this.phoneQuery, this.pinnedPkgs);
        const appHead = document.createElement('div');
        appHead.className = 'stage-sec-head';
        appHead.innerHTML = `<span class="jy-inline-label">${jyIcon('phone', 16)}<span>车机 / HD 原生应用</span></span>`;
        wrap.appendChild(appHead);

        if (!this.phoneAppsLoaded) {
          const loading = document.createElement('div');
          loading.className = 'stage-empty';
          loading.textContent = '正在扫描车机版与 HD 应用...';
          wrap.appendChild(loading);
        } else if (list.length > 0) {
          const matrix = document.createElement('div');
          matrix.className = 'cos-app-matrix compact';
          for (const app of list) {
            matrix.appendChild(this.buildPhoneAppTile(app));
          }
          wrap.appendChild(matrix);
        } else {
          const empty = document.createElement('div');
          empty.className = 'stage-empty-guide';
          empty.innerHTML = `
            <div class="guide-title">${jyIcon('car', 18)}<span>暂未检测到已安装的车机版 / HD 应用</span></div>
            <div class="guide-chips">
              <span>${jyIcon('soda', 15)}汽水音乐车载版</span>
              <span>${jyIcon('compass', 15)}高德地图车机版</span>
              <span>${jyIcon('musicWave', 15)}QQ音乐车机/HD</span>
              <span>${jyIcon('film', 15)}哔哩哔哩 HD</span>
            </div>
          `;
          wrap.appendChild(empty);
        }
      }

      const musicHead = document.createElement('div');
      musicHead.className = 'stage-sec-head';
      musicHead.innerHTML = `<span class="jy-inline-label">${jyIcon('music', 16)}<span>网页版音乐与无损电台</span></span>`;
      wrap.appendChild(musicHead);

      if (!androidAppsReady || !this.findSodaCarApp()) {
        wrap.appendChild(this.buildSodaHeroCard(androidAppsReady, proReady));
      }

      const grid = document.createElement('div');
      grid.className = 'cos-web-cards-grid';
      for (const m of MUSIC_WEB_APPS.filter((x) => !x.isSoda)) {
        grid.appendChild(this.buildMusicWebCard(m));
      }
      grid.appendChild(
        this.buildNativeWebCard({
          icon: 'disc',
          color: '#7c3aed',
          tag: '本地无损',
          title: '本地无损音乐台',
          subtitle: 'FLAC / MP3 大封面连播',
          onClick: () => this.opts.navigate('/media?filter=audio')
        })
      );
      wrap.appendChild(grid);
      body.appendChild(wrap);
      if (animate) applyStaggerReveal(body, '.cos-web-card, .portal-app-tile');
      return;
    }

    if (this.stageTab === 'web') {
      const grid = document.createElement('div');
      grid.className = 'cos-web-cards-grid';
      grid.appendChild(
        this.buildNativeWebCard({
          icon: 'film',
          color: '#10b981',
          tag: '60fps 硬解',
          title: '本地车机影院',
          subtitle: 'MP4/MKV 断点续播 · 倍速',
          onClick: () => this.opts.navigate('/media?filter=video')
        })
      );
      grid.appendChild(
        this.buildNativeWebCard({
          icon: 'disc',
          color: '#0284c7',
          tag: '无损音乐',
          title: '本地无损音乐',
          subtitle: 'FLAC / MP3 大封面连播',
          onClick: () => this.opts.navigate('/media?filter=audio')
        })
      );
      for (const w of webWidgets) {
        grid.appendChild(this.buildWidgetWebCard(w, info));
      }
      body.appendChild(grid);
      if (animate) applyStaggerReveal(body, '.cos-web-card');
      return;
    }

    // ===== 默认「精选」：去广告横幅，直达常用原生车机应用 + 音乐 + 本地影院与站点 =====
    const wrap = document.createElement('div');
    wrap.className = 'stage-featured-wrap';

    if (androidAppsReady) {
      const carHdApps = sortAndFilterPhoneApps(this.phoneApps, 'car', '', this.pinnedPkgs);
      if (carHdApps.length > 0) {
        const secHeader = document.createElement('div');
        secHeader.className = 'stage-sec-head';
        secHeader.innerHTML = `
          <span class="jy-inline-label">${jyIcon('phone', 16)}<span>车机 / HD 原生直达</span></span>
          <button class="pillar-ghost-btn" id="portalSeeAllPhoneBtn">全部 (${carHdApps.length}) →</button>
        `;
        secHeader.querySelector('#portalSeeAllPhoneBtn')?.addEventListener('click', () => {
          const dir = resolveTabSwapDirection(STAGE_TAB_ORDER, this.stageTab, 'apps_music');
          this.stageTab = 'apps_music';
          this.syncStageTabButtons();
          this.renderStageBodyOnly(dir);
        });
        wrap.appendChild(secHeader);

        const phoneGrid = document.createElement('div');
        phoneGrid.className = 'cos-app-matrix compact';
        for (const app of carHdApps.slice(0, 10)) {
          phoneGrid.appendChild(this.buildPhoneAppTile(app));
        }
        wrap.appendChild(phoneGrid);
      }
    }

    const webHead = document.createElement('div');
    webHead.className = 'stage-sec-head';
    webHead.innerHTML = `
      <span class="jy-inline-label">${jyIcon('music', 16)}<span>常用音乐与影院</span></span>
      <button class="pillar-ghost-btn" id="portalSeeMusicHubBtn">更多 →</button>
    `;
    webHead.querySelector('#portalSeeMusicHubBtn')?.addEventListener('click', () => {
      const dir = resolveTabSwapDirection(STAGE_TAB_ORDER, this.stageTab, 'apps_music');
      this.stageTab = 'apps_music';
      this.syncStageTabButtons();
      this.renderStageBodyOnly(dir);
    });
    wrap.appendChild(webHead);

    const webGrid = document.createElement('div');
    webGrid.className = 'cos-web-cards-grid';
    webGrid.appendChild(this.buildMusicWebCard(MUSIC_WEB_APPS[1])); // 网易云音乐网页版
    webGrid.appendChild(this.buildMusicWebCard(MUSIC_WEB_APPS[2])); // QQ音乐网页版
    webGrid.appendChild(this.buildMusicWebCard(MUSIC_WEB_APPS[3])); // Apple Music 网页版
    webGrid.appendChild(
      this.buildNativeWebCard({
        icon: 'film',
        color: '#10b981',
        tag: '60fps 影院',
        title: '本地车机影院',
        subtitle: 'MP4/MKV 原画断点续播',
        onClick: () => this.opts.navigate('/media?filter=video')
      })
    );
    for (const w of webWidgets) {
      webGrid.appendChild(this.buildWidgetWebCard(w, info));
    }
    wrap.appendChild(webGrid);
    body.appendChild(wrap);
    if (animate) applyStaggerReveal(body, '.cos-web-card, .portal-app-tile');
  }

  private findSodaCarApp(): LaunchableApp | undefined {
    return this.phoneApps.find(
      (a) => a.packageName === 'com.luna.music.car' || (a.carEdition && a.label.includes('汽水'))
    );
  }

  private buildSodaHeroCard(androidAppsReady: boolean, proReady: boolean): HTMLElement {
    const sodaApp = androidAppsReady ? this.findSodaCarApp() : undefined;
    const card = document.createElement('div');
    card.className = 'cos-soda-hero';
    card.innerHTML = `
      <div class="soda-left">
        <div class="soda-icon jy-tinted-box" style="${buildIconSquircleStyle('#10b981')}">${jyIcon('soda', 26)}</div>
        <div class="soda-copy">
          <div class="soda-title-row">
            <strong>汽水音乐 · 车机专属入口</strong>
            <span class="soda-pill">${sodaApp ? (proReady ? '已检测到车载版 · 副屏秒开' : '已检测到车载版 · 点击打开') : '车载版优先 / 官网引导'}</span>
          </div>
          <div class="soda-sub">${
            sodaApp
              ? proReady
                ? '点击立即无感拉起原生横屏「汽水音乐车载版」，主屏左侧同步歌名与切歌控制'
                : '免 Shizuku 可直接拉起手机上的「汽水音乐车载版」，配合主屏镜像与无障碍即可大屏操控'
              : '汽水音乐官方网页端暂未开放在线播放，点此查看官方「车载版 APK」直达或切换网易云/QQ音乐网页版'
          }</div>
        </div>
      </div>
      <div class="soda-actions">
        <button class="soda-cta-btn" id="portalSodaLaunchBtn">${sodaApp ? '立即打开车载版 →' : '车机使用方案 →'}</button>
      </div>
    `;
    card.addEventListener('click', () => {
      if (sodaApp) {
        void this.quickLaunchPhoneApp(sodaApp);
      } else {
        this.openSodaGuideModal();
      }
    });
    return card;
  }

  private openExternalMusicTab(url: string): void {
    // 独立复用标签页打开，保留座舱主页标签在后台不丢失，随时一键切回
    const win = window.open(url, 'jycast_music_window');
    if (!win) {
      window.location.href = url;
    }
  }

  private buildMusicWebCard(m: MusicWebApp): HTMLElement {
    const isRunningBg = keepAliveWebApps.has(m.id);
    return this.buildNativeWebCard({
      icon: m.icon,
      color: m.color,
      tag: isRunningBg ? '后台播歌中' : m.embeddable ? '沉浸嵌入' : m.tag,
      tagLive: isRunningBg,
      title: m.title,
      subtitle: isRunningBg ? '点击秒回播放器（后台音频不中断）' : m.subtitle,
      onClick: () => {
        if (m.embeddable) {
          this.openEmbeddedWebShell(m.id, m.title, m.url);
        } else {
          this.openExternalMusicTab(m.url);
        }
      }
    });
  }

  private openSodaGuideModal(): void {
    document.getElementById('portalSodaModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'portalSodaModal';
    overlay.className = 'cos-modal-backdrop';
    overlay.innerHTML = `
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title jy-inline-label">${jyIcon('soda', 20)}<span>汽水音乐车机端使用方案</span></div>
            <div class="cos-modal-sub">经 2032×960 实测：抖音汽水音乐官网目前仅为客户端下载页，暂未提供网页在线播放器</div>
          </div>
          <button class="cast-pop-close" id="sodaCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>推荐方案 1（最佳原生横屏体验）：</strong>在手机安装官方<strong>「汽水音乐车载版」</strong>（包名 <code>com.luna.music.car</code>，官网直接提供「车载版」下载），开启 JY Cast 高级模式后，主屏点击即可后台自动拉起原生横屏界面，且左侧音乐卡实时同步歌名与切歌！</p>
          <p><strong>推荐方案 2（免安装零投屏听歌）：</strong>可直接使用已实测可用的<strong>网易云音乐网页版</strong>（带底部完整播控条）、<strong>QQ音乐网页版</strong>或内置<strong>本地无损音乐台</strong>。</p>
        </div>
        <div class="cos-modal-actions" style="gap:10px;flex-wrap:wrap;">
          <button class="btn" id="sodaGoNeteaseBtn">打开网易云网页版</button>
          <button class="btn" id="sodaGoOfficialBtn">访问汽水音乐官网 ↗</button>
          <button class="cos-primary-btn" id="sodaOkBtn" style="height:44px;padding:0 22px;font-size:14px;">知道了</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const close = () => closeOverlayAnimated(overlay);
    overlay.querySelector('#sodaCloseBtn')?.addEventListener('click', close);
    overlay.querySelector('#sodaOkBtn')?.addEventListener('click', close);
    overlay.querySelector('#sodaGoNeteaseBtn')?.addEventListener('click', () => {
      close();
      this.openEmbeddedWebShell('netease_web', '网易云音乐网页版', 'https://music.163.com/');
    });
    overlay.querySelector('#sodaGoOfficialBtn')?.addEventListener('click', () => {
      close();
      this.openExternalMusicTab('https://music.douyin.com/qishui');
    });
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  private buildPhoneAppTile(app: LaunchableApp): HTMLElement {
    const pinned = this.pinnedPkgs.has(app.packageName);
    const tile = document.createElement('div');
    tile.className = 'portal-app-tile';
    tile.setAttribute('role', 'button');
    tile.tabIndex = 0;

    const star = document.createElement('button');
    star.className = `portal-app-pin${pinned ? ' pinned' : ''}`;
    star.title = pinned ? '取消置顶' : '置顶到座舱首页';
    star.innerHTML = jyIcon(pinned ? 'starFilled' : 'star', 14);
    star.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (this.pinnedPkgs.has(app.packageName)) this.pinnedPkgs.delete(app.packageName);
      else this.pinnedPkgs.add(app.packageName);
      savePinnedApps(this.pinnedPkgs);
      this.renderStageBodyOnly();
    });

    const badge = document.createElement('span');
    badge.className = 'portal-app-badge';
    badge.style.background = app.color || '#6B21D9';
    const fallbackText = Array.from(app.label)[0] || 'A';
    const img = document.createElement('img');
    img.className = 'portal-app-icon';
    img.alt = '';
    img.loading = 'lazy';
    img.src = appendPinQuery(`/api/apps/icon?pkg=${encodeURIComponent(app.packageName)}`);
    img.addEventListener('error', () => {
      img.remove();
      badge.textContent = fallbackText;
    });
    badge.appendChild(img);

    const lbl = document.createElement('span');
    lbl.className = 'portal-app-label';
    lbl.textContent = app.label;

    const tag = document.createElement('span');
    tag.className = 'portal-app-tag car-ed';
    tag.textContent = app.categoryLabel || '车机/HD';

    tile.append(star, badge, lbl, tag);
    tile.addEventListener('click', () => void this.quickLaunchPhoneApp(app));
    return tile;
  }

  private buildNativeWebCard(opts: {
    icon: JiyueIconName;
    color: string;
    tag: string;
    tagLive?: boolean;
    title: string;
    subtitle: string;
    onClick: () => void;
  }): HTMLElement {
    const card = document.createElement('div');
    card.className = 'cos-web-card';
    card.innerHTML = `
      <div class="card-head">
        <div class="card-icon-squircle sm jy-tinted-box" style="${buildIconSquircleStyle(opts.color)}">${jyIcon(opts.icon, 23)}</div>
        <span class="card-tag ${opts.tagLive ? 'live' : ''}">${escapeHtml(opts.tag)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="web-card-title">${escapeHtml(opts.title)}</div>
          <div class="web-card-sub">${escapeHtml(opts.subtitle)}</div>
        </div>
        <span class="mini-arrow">${ARROW_SVG}</span>
      </div>
    `;
    card.addEventListener('click', opts.onClick);
    return card;
  }

  private buildWidgetWebCard(w: PortalWidget, info: HostInfo | null): HTMLElement {
    const isCustom = w.type === 'custom';
    const tag = isCustom ? (info?.customSiteConfigured ? '已挂载站点' : '本地 HTML') : 'Web 应用';
    return this.buildNativeWebCard({
      icon: isCustom ? 'code' : 'globe',
      color: w.color || '#6b21d9',
      tag,
      tagLive: isCustom && Boolean(info?.customSiteConfigured),
      title: w.title,
      subtitle: w.subtitle || w.url || '在手机 JY Cast 中可自定义',
      onClick: () => {
        if (isCustom) {
          if (!info?.customSiteConfigured) {
            this.showToast('请在手机 JY Cast「座舱 → 自定义网站与静态站点」中导入本地 HTML / ZIP 站点');
            return;
          }
          const entry = this.opts.getConfig().customSiteEntry || 'index.html';
          this.openEmbeddedWebShell(`custom_${w.id}`, w.title, appendPinQuery(`/custom/${encodeURI(entry)}`));
        } else if (w.url) {
          this.openExternalMusicTab(w.url);
        }
      }
    });
  }

  private destroyKeepAliveWebApp(key: string): void {
    const item = keepAliveWebApps.get(key);
    if (!item) return;
    if (item.pillDimTimer !== null) window.clearTimeout(item.pillDimTimer);
    item.offFs();
    item.overlay.remove();
    keepAliveWebApps.delete(key);
  }

  private openEmbeddedWebShell(key: string, title: string, url: string): void {
    // 隐藏其他已打开的壳，确保前台只呈现当前应用
    for (const [k, existing] of keepAliveWebApps.entries()) {
      if (k !== key) existing.overlay.style.display = 'none';
    }

    const cached = keepAliveWebApps.get(key);
    if (cached && cached.url === url && document.body.contains(cached.overlay)) {
      cached.overlay.style.display = 'block';
      cached.overlay.classList.remove('cos-modal-closing');
      const pill = cached.overlay.querySelector('.web-app-pill') as HTMLElement | null;
      if (pill) {
        if (cached.pillDimTimer !== null) window.clearTimeout(cached.pillDimTimer);
        pill.classList.remove('dim');
        cached.pillDimTimer = window.setTimeout(() => {
          pill.classList.add('dim');
        }, 3200);
      }
      return;
    }
    if (cached) {
      this.destroyKeepAliveWebApp(key);
    }

    const overlay = document.createElement('div');
    overlay.className = 'cos-web-shell-overlay frameless';
    overlay.dataset.shellKey = key;
    overlay.innerHTML = `
      <div class="web-shell-fallback-hint">
        <strong>${escapeHtml(title)} · 沉浸播放中</strong>
        <span>如页面空白或受站点策略限制，请点左上角 ↗ 独立全屏打开</span>
      </div>
      <iframe class="web-shell-frame" src="${escapeHtml(url)}" allow="autoplay; fullscreen; encrypted-media"></iframe>
      <div class="web-app-pill" id="webAppPill_${escapeHtml(key)}">
        <button class="web-pill-btn primary" data-shell-act="minimize" title="返回座舱（保持后台播歌）">${jyIcon('portal', 15)}<span>座舱</span></button>
        <button class="web-pill-btn" data-shell-act="fs" title="全屏显示">${jyIcon('fullscreen', 15)}</button>
        <a class="web-pill-btn" href="${escapeHtml(url)}" target="jycast_music_window" title="独立标签页打开">${jyIcon('arrowUpRight', 15)}</a>
        <button class="web-pill-btn danger" data-shell-act="close" title="关闭应用并停止播放">✕</button>
      </div>
    `;
    document.body.appendChild(overlay);

    const pillEl = overlay.querySelector('.web-app-pill') as HTMLElement;
    const fsBtn = overlay.querySelector('[data-shell-act="fs"]') as HTMLButtonElement | null;
    const syncShellFs = () => {
      if (fsBtn) {
        fsBtn.innerHTML = isFullscreenActive() ? jyIcon('exitFullscreen', 15) : jyIcon('fullscreen', 15);
      }
    };
    const offFs = onFullscreenChange(syncShellFs);
    syncShellFs();

    const record: KeptAliveWebApp = { key, title, url, overlay, offFs, pillDimTimer: null };
    const schedulePillDim = () => {
      if (record.pillDimTimer !== null) window.clearTimeout(record.pillDimTimer);
      pillEl.classList.remove('dim');
      record.pillDimTimer = window.setTimeout(() => {
        pillEl.classList.add('dim');
      }, 3200);
    };
    pillEl.addEventListener('pointerdown', schedulePillDim);
    pillEl.addEventListener('pointerenter', schedulePillDim);
    schedulePillDim();

    keepAliveWebApps.set(key, record);

    fsBtn?.addEventListener('click', () => {
      void toggleBrowserFullscreen(document.documentElement).then(syncShellFs);
    });
    overlay.querySelector('[data-shell-act="minimize"]')?.addEventListener('click', () => {
      overlay.style.display = 'none';
      this.render();
      this.showToast(`${title} 已切入后台播放，点顶栏胶囊随时秒回`);
    });
    overlay.querySelector('[data-shell-act="close"]')?.addEventListener('click', () => {
      this.destroyKeepAliveWebApp(key);
      this.render();
    });
  }

  private async quickLaunchPhoneApp(app: LaunchableApp): Promise<void> {
    const proReady = this.isProReady();
    const closeOverlay = this.showLaunchingOverlay(
      `正在打开 ${app.label}...`,
      proReady ? '后台自动开启横屏虚拟副屏并直达应用' : '正在拉起手机端的原生横屏车机版应用'
    );
    try {
      const res = await authFetch('/api/apps/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageName: app.packageName,
          activityName: app.activityName,
          mode: 'fullscreen'
        })
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        casting?: boolean;
        needMirrorStart?: boolean;
        balReady?: boolean;
        error?: string;
      };
      closeOverlay();
      if (res.ok && data.ok) {
        if (data.casting) {
          this.opts.navigate('/cast');
        } else if (data.needMirrorStart) {
          const permHint = data.balReady === false ? '（如手机未弹出，请在手机 JY Cast 开启「悬浮窗/后台拉起」权限）' : '';
          this.showToast(`已在手机拉起 ${app.label}：在手机点一次「主屏镜像」即可在车机大屏观看与操控${permHint}`);
        } else {
          this.opts.navigate('/cast');
        }
      } else {
        this.showToast(data.error || `启动 ${app.label} 失败`);
      }
    } catch {
      closeOverlay();
      this.showToast(`启动 ${app.label} 失败，请检查局域网连接`);
    }
  }

  private async triggerNativeNavigation(destination: string): Promise<void> {
    const proReady = this.isProReady();
    const closeOverlay = this.showLaunchingOverlay(
      `正在规划前往「${destination}」...`,
      proReady ? '自动拉起手机高德 / 百度原生横屏导航' : '正在拉起手机高德 / 百度导航算路'
    );
    try {
      const res = await authFetch('/api/apps/navigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination, provider: this.navShortcuts.provider })
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        casting?: boolean;
        needMirrorStart?: boolean;
        balReady?: boolean;
        error?: string;
        provider?: string;
      };
      closeOverlay();
      if (res.ok && data.ok) {
        if (data.casting) {
          this.opts.navigate('/cast');
        } else if (data.needMirrorStart) {
          this.showToast(`已在手机开启 ${data.provider || '地图'} 导航：在手机点一次「主屏镜像」即可投到大屏`);
        } else {
          this.opts.navigate('/cast');
        }
      } else {
        this.showToast(data.error || '拉起原生导航失败');
      }
    } catch {
      closeOverlay();
      this.showToast('拉起原生导航失败，请检查连接');
    }
  }

  private showLaunchingOverlay(title: string, sub: string): () => void {
    document.getElementById('portalLaunchingOverlay')?.remove();
    const el = document.createElement('div');
    el.id = 'portalLaunchingOverlay';
    el.className = 'cos-modal-backdrop';
    el.innerHTML = `
      <div class="cos-modal-card cos-launching-card">
        <div class="launching-lottie-orb" id="portalLaunchingLottie"></div>
        <div class="cos-modal-title">${escapeHtml(title)}</div>
        <div class="cos-modal-sub">${escapeHtml(sub)}</div>
      </div>
    `;
    document.body.appendChild(el);
    const handle = mountLottieMicro(el.querySelector<HTMLElement>('#portalLaunchingLottie'), 'stage_sparkle', { active: true });
    return () => {
      handle.destroy();
      el.remove();
    };
  }

  private openNavSettingsModal(): void {
    document.getElementById('portalNavModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'portalNavModal';
    overlay.className = 'cos-modal-backdrop';
    overlay.innerHTML = `
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title jy-inline-label">${jyIcon('compass', 20)}<span>设置常用导航地址</span></div>
            <div class="cos-modal-sub">保存在本车机浏览器本地，点击「回家 / 去公司」直达高德或百度原生导航</div>
          </div>
          <button class="cast-pop-close" id="navModalCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="nav-modal-form">
          <label class="nav-field">
            <span class="jy-inline-label">${jyIcon('home', 16)}<span>家的地址</span></span>
            <input class="nav-search-input" id="navHomeInput" type="text" value="${escapeHtml(this.navShortcuts.home)}" placeholder="例如：XX小区东门" />
          </label>
          <label class="nav-field">
            <span class="jy-inline-label">${jyIcon('building', 16)}<span>公司地址</span></span>
            <input class="nav-search-input" id="navWorkInput" type="text" value="${escapeHtml(this.navShortcuts.work)}" placeholder="例如：XX科技园 A 座" />
          </label>
          <div class="nav-field">
            <span class="jy-inline-label">${jyIcon('compass', 16)}<span>优先导航引擎</span></span>
            <div class="stage-mode-group" id="navProviderGroup">
              <button class="stage-mode-btn ${this.navShortcuts.provider === 'auto' ? 'active' : ''}" data-nav-prov="auto">自动（高德优先）</button>
              <button class="stage-mode-btn ${this.navShortcuts.provider === 'amap' ? 'active' : ''}" data-nav-prov="amap">高德地图</button>
              <button class="stage-mode-btn ${this.navShortcuts.provider === 'baidu' ? 'active' : ''}" data-nav-prov="baidu">百度地图</button>
            </div>
          </div>
        </div>
        <div class="cos-modal-actions">
          <button class="btn" id="navCancelBtn">取消</button>
          <button class="cos-primary-btn" id="navSaveBtn" style="height:44px;padding:0 24px;font-size:14px;">保存地址</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    let chosenProvider = this.navShortcuts.provider;
    overlay.querySelectorAll<HTMLButtonElement>('[data-nav-prov]').forEach((b) => {
      b.addEventListener('click', () => {
        chosenProvider = (b.dataset.navProv as NavShortcuts['provider']) || 'auto';
        overlay.querySelectorAll<HTMLButtonElement>('[data-nav-prov]').forEach((x) =>
          x.classList.toggle('active', x.dataset.navProv === chosenProvider)
        );
      });
    });

    const close = () => closeOverlayAnimated(overlay);
    overlay.querySelector('#navModalCloseBtn')?.addEventListener('click', close);
    overlay.querySelector('#navCancelBtn')?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
    overlay.querySelector('#navSaveBtn')?.addEventListener('click', () => {
      const home = (overlay.querySelector('#navHomeInput') as HTMLInputElement).value.trim();
      const work = (overlay.querySelector('#navWorkInput') as HTMLInputElement).value.trim();
      this.navShortcuts = { home, work, provider: chosenProvider };
      saveNavShortcuts(this.navShortcuts);
      close();
      this.render();
      this.showToast('常用导航地址已保存');
    });
  }

  private openWallpaperModal(info: HostInfo | null): void {
    document.getElementById('portalWallpaperModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'portalWallpaperModal';
    overlay.className = 'cos-modal-backdrop';

    const renderModalInner = () => {
      const cfg = this.opts.getConfig();
      const latestInfo = this.opts.getInfo() || info;
      const album = getWallpaperAlbum();
      const hasCustom = Boolean(album.length > 0 || latestInfo?.wallpaperConfigured || cfg.wallpaper === 'custom');
      const autoRotate = getWallpaperAutoRotate();
      const liveMotion = getWallpaperLiveMotion();
      const activeId = cfg.activeWallpaperId || album[0]?.id || '';
      const isLightTheme = getActiveWebTheme() === 'light';

      const presetCardsHtml = WALLPAPER_PRESETS.map(
        (p) => `
          <button class="wp-preset-card ${cfg.wallpaper === p.id ? 'active' : ''}" data-wp-id="${p.id}">
            <span class="wp-thumb" style="background:${isLightTheme ? p.lightPreviewCss : p.previewCss};">
              <span class="wp-ltpo-tag">${escapeHtml(p.ltpoBadge)}</span>
            </span>
            <span class="wp-preset-name">${escapeHtml(p.name)}</span>
            <span class="wp-preset-desc">${escapeHtml(p.desc)}</span>
          </button>
        `
      ).join('');

      const iaOpts = interactiveWallpaperManager.getOptions();
      const activeOv = cfg.interactiveOverlay;
      const interactiveCardsHtml =
        `<button class="wp-preset-card wp-ia-card ${activeOv === 'none' ? 'active' : ''}" data-ov-id="none">
            <span class="wp-thumb" style="background:linear-gradient(135deg,rgba(30,41,59,0.72),rgba(15,23,42,0.88));">
              <span class="wp-ltpo-tag">纯净底图</span>
            </span>
            <span class="wp-preset-name">关闭叠加</span>
            <span class="wp-preset-desc">仅显示所选照片/视频或光场底图</span>
          </button>` +
        INTERACTIVE_OVERLAY_PRESETS.map(
          (p) => `
          <button class="wp-preset-card wp-ia-card ${activeOv === p.id ? 'active' : ''}" data-ov-id="${p.id}">
            <span class="wp-thumb" style="background:${isLightTheme ? p.lightPreviewCss : p.previewCss};">
              <span class="wp-ltpo-tag wp-ia-badge">${escapeHtml(p.badge)}</span>
            </span>
            <span class="wp-preset-name">${escapeHtml(p.name)}</span>
            <span class="wp-preset-desc">${escapeHtml(p.desc)}</span>
          </button>
        `
        ).join('');

      let interactiveControlsHtml = '';
      if (activeOv === 'weather') {
        interactiveControlsHtml = `
          <div class="wp-ia-subbar">
            <span class="wp-ctrl-label">${jyIcon('sparkle', 15)}<span>叠加天气特效（细雨擦雾直接覆在底图上，手指一划透出壁纸）</span></span>
            <div class="wp-dim-pills">
              ${WEATHER_MODE_OPTIONS.map(
                (w) => `<button class="wp-pill-btn ${iaOpts.weatherMode === w.id ? 'active' : ''}" data-ia-weather="${w.id}">${escapeHtml(w.label)}</button>`
              ).join('')}
              ${iaOpts.weatherMode === 'rain' ? `<button class="wp-pill-btn" id="iaResetFogBtn">重新起雾</button>` : ''}
            </div>
          </div>
        `;
      } else if (activeOv === 'music') {
        interactiveControlsHtml = `
          <div class="wp-ia-subbar wp-ia-subbar-col">
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">${jyIcon('music', 15)}<span>RGB 音乐律动样式（直接叠加在壁纸与息屏相框之上）</span></span>
              <div class="wp-dim-pills">
                ${MUSIC_STYLE_OPTIONS.map(
                  (s) => `<button class="wp-pill-btn ${iaOpts.musicStyle === s.id ? 'active' : ''}" data-ia-music-style="${s.id}" title="${escapeHtml(s.desc)}">${escapeHtml(s.label)}</button>`
                ).join('')}
              </div>
            </div>
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">${jyIcon('sparkle', 15)}<span>氛围灯配色与亮度</span></span>
              <div class="wp-dim-pills">
                ${MUSIC_PALETTE_OPTIONS.map(
                  (p) => `<button class="wp-pill-btn ${iaOpts.musicPalette === p.id ? 'active' : ''}" data-ia-music-pal="${p.id}">${escapeHtml(p.label)}</button>`
                ).join('')}
                <button class="wp-pill-btn ${iaOpts.musicIntensity <= 0.65 ? 'active' : ''}" data-ia-music-int="0.58">柔和</button>
                <button class="wp-pill-btn ${iaOpts.musicIntensity > 0.65 && iaOpts.musicIntensity < 0.92 ? 'active' : ''}" data-ia-music-int="0.85">标准</button>
                <button class="wp-pill-btn ${iaOpts.musicIntensity >= 0.92 ? 'active' : ''}" data-ia-music-int="1.0">炫彩</button>
              </div>
            </div>
          </div>
        `;
      } else if (activeOv === 'car') {
        const glbHint = latestInfo?.customCarModelConfigured
          ? `已导入自定义模型：${latestInfo.customCarModelName || 'car_model.glb'}（支持 Draco / Meshopt 压缩）`
          : '支持手机导入自定义极越 .glb（原生离线 Draco / Meshopt 秒解码）';
        interactiveControlsHtml = `
          <div class="wp-ia-subbar wp-ia-subbar-col">
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">${jyIcon('sparkle', 15)}<span>极越 PBR 3D 车型（${escapeHtml(glbHint)}）</span></span>
              <div class="wp-dim-pills">
                ${CAR_MODEL_OPTIONS.map(
                  (m) => `<button class="wp-pill-btn ${iaOpts.carModel === m.id ? 'active' : ''}" data-ia-car-model="${m.id}">${escapeHtml(m.label)}</button>`
                ).join('')}
                <button class="wp-pill-btn ${iaOpts.carBackdrop === 'transparent' ? 'active' : ''}" data-ia-car-bg="transparent">透明叠壁纸</button>
                <button class="wp-pill-btn ${iaOpts.carBackdrop === 'studio' ? 'active' : ''}" data-ia-car-bg="studio">暗黑影棚底</button>
              </div>
            </div>
            <div class="wp-ia-subrow">
              <span class="wp-ctrl-label">影棚光感与原厂车漆</span>
              <div class="wp-dim-pills">
                ${CAR_STUDIO_LIGHTING_OPTIONS.map(
                  (l) => `<button class="wp-pill-btn ${iaOpts.carStudioLighting === l.id ? 'active' : ''}" data-ia-car-light="${l.id}">${escapeHtml(l.label)}</button>`
                ).join('')}
                ${CAR_COLOR_OPTIONS.map(
                  (c) => `<button class="wp-pill-btn ${iaOpts.carColor === c.id ? 'active' : ''}" data-ia-car-color="${c.id}">${escapeHtml(c.label)}</button>`
                ).join('')}
                <button class="wp-pill-btn ${iaOpts.carLights ? 'active' : ''}" id="iaCarLightToggle">车灯：${iaOpts.carLights ? '开' : '关'}</button>
                <button class="wp-pill-btn ${iaOpts.carAiPulse ? 'active' : ''}" id="iaCarAiToggle">AI灯语：${iaOpts.carAiPulse ? '开' : '关'}</button>
                <button class="wp-pill-btn ${iaOpts.carSpoilerUp ? 'active' : ''}" id="iaCarSpoilerToggle">尾翼：${iaOpts.carSpoilerUp ? '升' : '降'}</button>
                <button class="wp-pill-btn ${iaOpts.carWindTunnel ? 'active' : ''}" id="iaCarWindToggle">风洞：${iaOpts.carWindTunnel ? '开' : '关'}</button>
              </div>
            </div>
          </div>
        `;
      } else if (activeOv === 'html') {
        const htmlStatus = latestInfo?.interactiveHtmlConfigured
          ? `已加载手机自定义包：${latestInfo.interactiveHtmlName || 'index.html'}`
          : '当前运行内置 HTML 透明叠加示范 · 可在手机 JY Cast「座舱 → 壁纸与特效」导入本地 .html / .zip 壁纸包';
        interactiveControlsHtml = `
          <div class="wp-ia-subbar">
            <span class="wp-ctrl-label">${jyIcon('code', 15)}<span>${escapeHtml(htmlStatus)}</span></span>
          </div>
        `;
      }

      const albumSectionHtml = album.length > 0
        ? `
          <div class="wp-album-sec">
            <div class="wp-album-head">
              <span class="wp-ctrl-label">${jyIcon('camera', 15)}<span>我的相册与动态壁纸（${album.length} 个 · WebP 高清缩略图秒加载 · 支持静态 / 动态 WebP / GIF / MP4）</span></span>
            </div>
            <div class="wp-album-grid">
              ${album
                .map((item, idx) => {
                  const isActive = cfg.wallpaper === 'custom' && (activeId === item.id || (!activeId && idx === 0));
                  const isVid = isVideoWallpaperItem(item);
                  const isAnimWebp = isAnimatedWebpWallpaperItem(item);
                  const isGif = isGifWallpaperItem(item);
                  const thumbUrl = buildWallpaperPhotoUrl(item.id, cfg.wallpaperVersion || item.addedAt, true);
                  const mediaTag = isVid
                    ? '<span class="wp-album-media-tag">视频</span>'
                    : isAnimWebp
                      ? '<span class="wp-album-media-tag">动图</span>'
                      : isGif
                        ? '<span class="wp-album-media-tag">GIF</span>'
                        : '';
                  return `
                    <button class="wp-album-tile ${isActive ? 'active' : ''}" data-album-id="${escapeHtml(item.id)}">
                      <span class="wp-album-img wp-img-skeleton">
                        <img class="wp-album-img-el" src="${escapeHtml(thumbUrl)}" alt="壁纸 #${idx + 1}" loading="lazy" decoding="async" />
                      </span>
                      ${mediaTag}
                      <span class="wp-album-idx">#${idx + 1}</span>
                    </button>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
        : `
          <div class="wp-album-empty">
            <span class="wp-empty-ico">${jyIcon('camera', 26)}</span>
            <div class="wp-album-empty-copy">
              <strong>支持手机相册多选导入照片、MP4 视频与 GIF 动态壁纸（最多 30 个）</strong>
              <span>在手机 JY Cast「座舱 → 壁纸与特效」点击「添加照片 / 视频壁纸」，导入后实时同步到车机桌面与息屏相框。</span>
            </div>
          </div>
        `;

      const pfPrefs = this.photoFrame.getPrefs();
      const activeThemeNow = getActiveWebTheme();
      const themePillsHtml = WEB_THEMES.map(
        (t) => `<button class="wp-pill-btn ${activeThemeNow === t.id ? 'active' : ''}" data-wp-theme="${t.id}" title="${escapeHtml(t.shortDesc)}">${escapeHtml(t.label)}</button>`
      ).join('');
      const layoutPillsHtml = PHOTO_FRAME_LAYOUTS.map(
        (l) => `<button class="wp-pill-btn ${pfPrefs.layout === l.id ? 'active' : ''}" data-pf-layout="${l.id}">${escapeHtml(l.label)}</button>`
      ).join('');
      const intervalPillsHtml = PHOTO_FRAME_INTERVALS.map(
        (iv) => `<button class="wp-pill-btn ${pfPrefs.intervalSec === iv.sec ? 'active' : ''}" data-pf-int="${iv.sec}">${escapeHtml(iv.label)}</button>`
      ).join('');
      const idlePillsHtml = PHOTO_FRAME_IDLE_OPTIONS.map(
        (opt) => `<button class="wp-pill-btn ${pfPrefs.idleAutoEnterMin === opt.min ? 'active' : ''}" data-pf-idle="${opt.min}">${escapeHtml(opt.label)}</button>`
      ).join('');

      const curTab = this.wpModalTab;
      const baseTabHtml = `
          <div class="wp-theme-bar">
            <span class="wp-ctrl-label">${jyIcon('sparkle', 15)}<span>座舱主题</span></span>
            <div class="wp-dim-pills">${themePillsHtml}</div>
          </div>

          <div class="wp-section-head">
            <span class="wp-ctrl-label">${jyIcon('wallpaper', 15)}<span>光场壁纸预设</span></span>
          </div>
          <div class="wp-preset-grid wp-preset-grid-6">
            ${presetCardsHtml}
          </div>

          ${albumSectionHtml}

          <div class="wp-controls-bar">
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">背景压暗蒙层</span>
              <div class="wp-dim-pills">
                <button class="wp-pill-btn ${cfg.wallpaperDim <= 35 ? 'active' : ''}" data-wp-dim="30">清透 30%</button>
                <button class="wp-pill-btn ${cfg.wallpaperDim > 35 && cfg.wallpaperDim < 58 ? 'active' : ''}" data-wp-dim="45">适中 45%</button>
                <button class="wp-pill-btn ${cfg.wallpaperDim >= 58 ? 'active' : ''}" data-wp-dim="65">深邃 65%</button>
              </div>
            </div>

            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">动态与轮播</span>
              <div class="wp-dim-pills">
                <button class="wp-pill-btn ${liveMotion ? 'active' : ''}" id="wpLiveMotionBtn">
                  ${jyIcon('sparkle', 15)}<span>预设流光：${liveMotion ? '开' : '关'}</span>
                </button>
                <button class="wp-pill-btn ${autoRotate ? 'active' : ''}" id="wpAutoRotateBtn">
                  ${jyIcon('refresh', 15)}<span>5 分钟轮播：${autoRotate ? '开' : '关'}</span>
                </button>
              </div>
            </div>
          </div>
      `;

      const effectsTabHtml = `
          <div class="wp-section-head">
            <span class="wp-ctrl-label">${jyIcon('sparkle', 15)}<span>可叠加交互特效（独立叠在照片 / 视频 / 光场底图之上）</span></span>
          </div>
          <div class="wp-preset-grid wp-preset-grid-6">
            ${interactiveCardsHtml}
          </div>
          ${interactiveControlsHtml || `
            <div class="wp-ia-subbar">
              <span class="wp-ctrl-label">${jyIcon('sparkle', 15)}<span>选择上方任意特效后，此处将展示对应的 RGB 样式、天气模式或 3D 极越车模控制项。</span></span>
            </div>
          `}
      `;

      const frameTabHtml = `
          <div class="wp-controls-bar wp-pf-settings-bar">
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">息屏相框版式</span>
              <div class="wp-dim-pills">${layoutPillsHtml}</div>
            </div>
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">相框切图间隔</span>
              <div class="wp-dim-pills">${intervalPillsHtml}</div>
            </div>
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">待机无操作自动进入相框</span>
              <div class="wp-dim-pills">${idlePillsHtml}</div>
            </div>
            <div class="wp-ctrl-group">
              <span class="wp-ctrl-label">LTPO OLED 防烧屏保护</span>
              <div class="wp-dim-pills">
                <button class="wp-pill-btn ${cfg.wallpaperBurnInGuard ? 'active' : ''}" id="wpGuardToggleBtn">
                  ${jyIcon('shield', 15)}<span>像素微移防烧屏：${cfg.wallpaperBurnInGuard ? '已开启' : '已关闭'}</span>
                </button>
              </div>
            </div>
          </div>
      `;

      overlay.innerHTML = `
        <div class="cos-modal-card wp-modal-card">
          <div class="cos-modal-head">
            <div>
              <div class="cos-modal-title jy-inline-label">${jyIcon('wallpaper', 22)}<span>外观、壁纸与息屏相框</span></div>
            </div>
            <button class="cast-pop-close" id="wpCloseBtn" aria-label="关闭">✕</button>
          </div>

          <div class="wp-modal-tabs" role="tablist">
            <button class="wp-modal-tab ${curTab === 'base' ? 'active' : ''}" data-wp-modal-tab="base" role="tab">${jyIcon('wallpaper', 16)}<span>底图与相册</span></button>
            <button class="wp-modal-tab ${curTab === 'effects' ? 'active' : ''}" data-wp-modal-tab="effects" role="tab">${jyIcon('sparkle', 16)}<span>交互特效${activeOv !== 'none' ? ' · 开' : ''}</span></button>
            <button class="wp-modal-tab ${curTab === 'frame' ? 'active' : ''}" data-wp-modal-tab="frame" role="tab">${jyIcon('clock', 16)}<span>息屏相框</span></button>
          </div>

          <div class="wp-modal-tab-body">
            ${curTab === 'base' ? baseTabHtml : curTab === 'effects' ? effectsTabHtml : frameTabHtml}
          </div>

          <div class="cos-modal-actions wp-modal-foot">
            <button class="cos-primary-btn wp-clock-launch-primary" id="wpClockLaunchBtn">${jyIcon(isInteractiveOverlayActive(cfg.interactiveOverlay) ? 'sparkle' : 'clock', 18)}<span>${isInteractiveOverlayActive(cfg.interactiveOverlay) ? '立即进入全屏互动相框' : '立即进入息屏相框'}</span></button>
            <button class="btn" id="wpOkBtn" style="height:48px;padding:0 24px;font-size:15px;">完成</button>
          </div>
        </div>
      `;

      const close = () => closeOverlayAnimated(overlay);
      overlay.querySelector('#wpCloseBtn')?.addEventListener('click', close);
      overlay.querySelector('#wpOkBtn')?.addEventListener('click', close);

      overlay.querySelectorAll<HTMLButtonElement>('[data-wp-modal-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = btn.dataset.wpModalTab as WallpaperModalTab | undefined;
          if (!next || next === this.wpModalTab) return;
          this.wpModalTab = next;
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-wp-theme]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const nextTheme = btn.dataset.wpTheme as WebTheme | undefined;
          if (!nextTheme) return;
          if (this.opts.onSelectTheme) {
            this.opts.onSelectTheme(nextTheme);
          } else {
            applyWebTheme(nextTheme, true);
          }
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ov-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ovId = btn.dataset.ovId as PortalConfig['interactiveOverlay'] | undefined;
          if (!ovId) return;
          this.opts.onUpdateWallpaper?.({ interactiveOverlay: ovId });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-wp-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.wpId as PortalConfig['wallpaper'] | undefined;
          if (!id) return;
          this.opts.onUpdateWallpaper?.({ wallpaper: id });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-weather]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.dataset.iaWeather as 'auto' | 'clear' | 'rain' | 'aurora' | 'snow' | undefined;
          if (!mode) return;
          interactiveWallpaperManager.updateOptions({ weatherMode: mode });
          renderModalInner();
        });
      });

      overlay.querySelector('#iaResetFogBtn')?.addEventListener('click', () => {
        interactiveWallpaperManager.resetWeatherFog();
        this.showToast('玻璃水雾已重新凝结，划屏可再次擦雾');
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-music-style]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const st = btn.dataset.iaMusicStyle as 'rgb_border' | 'rgb_led_bar' | 'side_pillars' | 'vinyl_halo' | 'silk_wave' | undefined;
          if (!st) return;
          interactiveWallpaperManager.updateOptions({ musicStyle: st });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-music-pal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pal = btn.dataset.iaMusicPal as 'rainbow_rgb' | 'cover_sync' | 'ice_cyan' | 'jiyue_purple' | 'sunset_gold' | undefined;
          if (!pal) return;
          interactiveWallpaperManager.updateOptions({ musicPalette: pal });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-music-int]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const v = Number(btn.dataset.iaMusicInt || 0.85);
          interactiveWallpaperManager.updateOptions({ musicIntensity: v });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-car-model]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const m = btn.dataset.iaCarModel as 'jiyue_07' | 'jiyue_01' | 'custom_glb' | undefined;
          if (!m) return;
          if (m === 'custom_glb' && !this.opts.getInfo()?.customCarModelConfigured) {
            this.showToast('请在手机 JY Cast「座舱 → 壁纸与特效」导入自定义极越 .glb 车模文件');
          }
          interactiveWallpaperManager.updateOptions({ carModel: m });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-car-bg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const bg = btn.dataset.iaCarBg === 'studio' ? 'studio' : 'transparent';
          interactiveWallpaperManager.updateOptions({ carBackdrop: bg });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-car-light]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const l = btn.dataset.iaCarLight as 'cyber_night' | 'glacier_day' | 'sunset_gold' | undefined;
          if (!l) return;
          interactiveWallpaperManager.updateOptions({ carStudioLighting: l });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLImageElement>('.wp-album-img-el').forEach((img) => {
        if (img.complete && img.naturalWidth > 0) {
          img.classList.add('is-loaded');
          img.parentElement?.classList.remove('wp-img-skeleton');
        } else {
          img.addEventListener('load', () => {
            img.classList.add('is-loaded');
            img.parentElement?.classList.remove('wp-img-skeleton');
          }, { once: true });
        }
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-ia-car-color]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const color = btn.dataset.iaCarColor as 'purple' | 'white' | 'orange' | 'obsidian' | 'ice' | undefined;
          if (!color) return;
          interactiveWallpaperManager.updateOptions({ carColor: color });
          renderModalInner();
        });
      });

      overlay.querySelector('#iaCarLightToggle')?.addEventListener('click', () => {
        const cur = interactiveWallpaperManager.getOptions();
        interactiveWallpaperManager.updateOptions({ carLights: !cur.carLights });
        renderModalInner();
      });

      overlay.querySelector('#iaCarAiToggle')?.addEventListener('click', () => {
        const cur = interactiveWallpaperManager.getOptions();
        interactiveWallpaperManager.updateOptions({ carAiPulse: !cur.carAiPulse });
        renderModalInner();
      });

      overlay.querySelector('#iaCarSpoilerToggle')?.addEventListener('click', () => {
        const cur = interactiveWallpaperManager.getOptions();
        interactiveWallpaperManager.updateOptions({ carSpoilerUp: !cur.carSpoilerUp });
        renderModalInner();
      });

      overlay.querySelector('#iaCarWindToggle')?.addEventListener('click', () => {
        const cur = interactiveWallpaperManager.getOptions();
        interactiveWallpaperManager.updateOptions({ carWindTunnel: !cur.carWindTunnel });
        renderModalInner();
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-album-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const photoId = btn.dataset.albumId;
          if (!photoId) return;
          this.opts.onUpdateWallpaper?.({ wallpaper: 'custom', activeWallpaperId: photoId });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-wp-dim]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const dim = Number(btn.dataset.wpDim || 45);
          this.opts.onUpdateWallpaper?.({ wallpaperDim: dim });
          renderModalInner();
        });
      });

      overlay.querySelector('#wpGuardToggleBtn')?.addEventListener('click', () => {
        const next = !this.opts.getConfig().wallpaperBurnInGuard;
        this.opts.onUpdateWallpaper?.({ wallpaperBurnInGuard: next });
        this.showToast(next ? '已开启 LTPO 防烧屏保护（每分钟微移 + 峰值降亮）' : '已关闭壁纸防烧屏保护');
        renderModalInner();
      });

      overlay.querySelector('#wpLiveMotionBtn')?.addEventListener('click', () => {
        const next = !getWallpaperLiveMotion();
        setWallpaperLiveMotion(next);
        this.showToast(next ? '已开启内置壁纸柔和动态流光（GPU 合成）' : '已切换为静谧 LTPO 1Hz 省电态');
        renderModalInner();
      });

      overlay.querySelector('#wpAutoRotateBtn')?.addEventListener('click', () => {
        const next = !getWallpaperAutoRotate();
        setWallpaperAutoRotate(next);
        this.showToast(
          next
            ? album.length >= 2
              ? '已开启每 5 分钟相册图集防烧屏轮播'
              : '已开启每 5 分钟防烧屏壁纸自动轮播'
            : '已关闭壁纸自动轮播'
        );
        renderModalInner();
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-pf-layout]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const layout = btn.dataset.pfLayout as PhotoFrameLayout | undefined;
          if (!layout) return;
          this.photoFrame.updatePrefs({ layout });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-pf-int]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const sec = Number(btn.dataset.pfInt || 30) as PhotoFrameIntervalSec;
          this.photoFrame.updatePrefs({ intervalSec: sec });
          renderModalInner();
        });
      });

      overlay.querySelectorAll<HTMLButtonElement>('[data-pf-idle]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const min = Number(btn.dataset.pfIdle || 0) as PhotoFrameIdleMin;
          this.photoFrame.updatePrefs({ idleAutoEnterMin: min });
          this.resetIdlePhotoFrameTimer();
          this.showToast(min > 0 ? `已开启：桌面无操作 ${min} 分钟后自动进入息屏相框` : '已关闭自动进入息屏相框');
          renderModalInner();
        });
      });

      overlay.querySelector('#wpClockLaunchBtn')?.addEventListener('click', () => {
        close();
        this.openWallpaperClockScreen();
      });
    };

    renderModalInner();
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeOverlayAnimated(overlay);
    });
    document.body.appendChild(overlay);

    // 异步刷新手机最新相册图集列表
    void authFetch('/api/wallpapers')
      .then((res) => (res.ok ? (res.json() as Promise<WallpaperAlbumItem[]>) : null))
      .then((items) => {
        if (items && document.body.contains(overlay)) {
          setWallpaperAlbum(items);
          renderModalInner();
        }
      })
      .catch(() => {});
  }

  private closeWallpaperClockScreen(animated = false): void {
    this.photoFrame.close(animated);
  }

  private openWallpaperClockScreen(): void {
    this.photoFrame.open();
  }

  private openAboutModal(info: HostInfo | null): void {
    document.getElementById('carcastAboutModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'carcastAboutModal';
    overlay.className = 'cos-modal-backdrop';
    const secStatus = info?.pinRequired ? '已开启 6 位局域网访问安全码' : '局域网直连（可在手机端开启安全码）';
    overlay.innerHTML = `
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${escapeHtml(info?.version || WEB_APP_VERSION)}</div>
            <div class="cos-modal-sub">车机互联座舱 · 纯局域网直连，不上传云端</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${escapeHtml(secStatus)}</p>
          <p><strong>使用提示：</strong>日常影音、音乐与快捷导航可直接在座舱主屏使用；投屏页的悬浮条支持自由拖动并自动吸附屏幕四边。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及开源许可。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const close = () => closeOverlayAnimated(overlay);
    overlay.querySelector('#aboutCloseBtn')?.addEventListener('click', close);
    overlay.querySelector('#aboutOkBtn')?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  private showToast(msg: string): void {
    const el = document.getElementById('portalToast');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.style.display = 'none';
    }, 2400);
  }

  /**
   * 零闪烁局部增量刷新（避免 WS status 推送全量重建 DOM 导致动效打断与滚动重置）
   */
  patchStatus(): void {
    const androidAppsReady = this.isAndroidAppsReady();
    const proReady = this.isProReady();
    const isLiveNow = Boolean(this.opts.getInfo()?.casting);
    if (
      this.renderedAndroidReady !== androidAppsReady ||
      this.renderedProReady !== proReady ||
      this.renderedCasting !== isLiveNow ||
      !document.getElementById('dockStatusDot')
    ) {
      this.render();
      return;
    }

    this.ensureProDataIfReady();
    const info = this.opts.getInfo();
    const wsOk = this.opts.isWsConnected();
    const isLive = Boolean(info?.casting);
    const dotClass = !wsOk ? 'dot' : isLive ? 'dot live' : 'dot on';

    const dockDot = document.getElementById('dockStatusDot');
    const dockTxt = document.getElementById('dockStatusTxt');
    const dockCastBtn = document.getElementById('dockCastBtn');
    if (dockDot) dockDot.className = dotClass;
    if (dockTxt) dockTxt.textContent = isLive ? 'LIVE' : wsOk ? '在线' : '离线';
    if (dockCastBtn) dockCastBtn.classList.toggle('live-ring', isLive);

    const fluidPill = document.getElementById('fluidCloudPill');
    const fluidDot = document.getElementById('fluidStatusDot');
    const fluidHost = document.getElementById('fluidHostTxt');
    const fluidCta = document.getElementById('fluidCtaTxt');
    if (fluidPill) fluidPill.classList.toggle('live', isLive);
    if (fluidDot) fluidDot.className = dotClass;
    if (fluidHost) {
      fluidHost.textContent = info
        ? `${info.deviceName} · ${isLive ? (info.sourceName || '投屏运行中') : proReady ? '原生导航与直达就绪' : '座舱互联已就绪'}`
        : wsOk
          ? '设备已连接'
          : '正在连接手机...';
    }
    if (fluidCta) fluidCta.textContent = isLive ? '切入投屏 →' : '实时投屏 →';

    const castCard = document.getElementById('portalCastMiniCard');
    const castTitle = document.getElementById('portalCastMiniTitle');
    const castSub = document.getElementById('portalCastMiniSub');
    const castBtn = document.getElementById('portalEnterCastBtn');
    if (castCard) castCard.classList.toggle('live', isLive);
    if (castTitle) castTitle.textContent = isLive ? `LIVE · ${info?.sourceName || '投屏运行中'}` : '实时投屏（增强功能）';
    if (castSub) castSub.textContent = isLive ? '点击立即切入 60fps 投屏画面' : '按需观看手机屏幕并触摸反控';
    if (castBtn) castBtn.textContent = isLive ? '观看 →' : '进入 →';

    if (proReady && typeof info?.virtualDpi === 'number' && info.virtualDpi > 0) {
      document.querySelectorAll<HTMLButtonElement>('[data-portal-dpi]').forEach((b) =>
        b.classList.toggle('active', Number(b.dataset.portalDpi) === info.virtualDpi)
      );
    }
  }

  private updateLiveBadgesOnly(): void {
    this.patchStatus();
  }

  private updateClock(): void {
    const nowStr = formatNow();
    if (nowStr === this.lastClockStr) return;
    this.lastClockStr = nowStr;
    const dockEl = document.getElementById('dockClock');
    if (dockEl && dockEl.textContent !== nowStr) dockEl.textContent = nowStr;
    const heroEl = document.getElementById('heroFluxClock');
    if (heroEl && heroEl.textContent !== nowStr) heroEl.textContent = nowStr;
  }

  destroy(): void {
    if (this.clockTimer !== null) window.clearInterval(this.clockTimer);
    if (this.nowPlayingTimer !== null) window.clearInterval(this.nowPlayingTimer);
    if (this.vinylProgressTickTimer !== null) window.clearInterval(this.vinylProgressTickTimer);
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    if (this.idleFrameTimer !== null) window.clearTimeout(this.idleFrameTimer);
    window.removeEventListener('pointerdown', this.onUserActivityBound);
    window.removeEventListener('keydown', this.onUserActivityBound);
    window.removeEventListener('resize', this.onResizeSliderBound);
    this.fluidLottie?.destroy();
    this.fluidLottie = null;
    this.vinylWaveLottie?.destroy();
    this.vinylWaveLottie = null;
    this.closeWallpaperClockScreen(false);
    this.unsubFs?.();
    // 故意保留 keepAliveWebApps 后台运行，离开座舱也不中断背景音乐
    document.getElementById('portalLaunchingOverlay')?.remove();
    document.getElementById('portalNavModal')?.remove();
    document.getElementById('portalWallpaperModal')?.remove();
  }
}

function formatNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDateShortCN(): string {
  const d = new Date();
  const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${weeks[d.getDay()]}`;
}

function formatDateLongCN(): string {
  const d = new Date();
  const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${weeks[d.getDay()]}`;
}

function truncate(s: string, max: number): string {
  const chars = Array.from(s);
  return chars.length > max ? chars.slice(0, max).join('') + '…' : s;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}
