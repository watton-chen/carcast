import { cockpitStore } from '../store/cockpitStore';
import type { HostInfo, LaunchableApp, NowPlayingInfo, PortalConfig, PortalWidget } from '../types';
import { appendPinQuery, authFetch, WEB_APP_VERSION } from '../utils/auth';
import { carAudioBridge } from '../utils/carAudioBridge';
import { getVisibleWidgets } from '../utils/config';
import { bindDockDragSnap, getDockPositionLabel } from '../utils/dockPosition';
import { enterBrowserFullscreen, isFullscreenActive, onFullscreenChange, toggleBrowserFullscreen } from '../utils/fullscreen';
import { buildIconSquircleStyle, jyIcon, type JiyueIconName } from '../utils/icons';
import { closeOverlayAnimated, resolveTabSwapDirection } from '../utils/motion';
import {
  applyWebTheme,
  cycleWebTheme,
  getActiveWebTheme,
  getWebThemeLabel,
  loadPixel3dMood,
  togglePixel3dMood,
  type WebTheme
} from '../utils/theme';
import {
  loadPhotoFramePrefs,
  PhotoFrameController,
  type PhotoFrameMediaKey
} from '../utils/photoFrame';
import {
  INTERACTIVE_OVERLAY_PRESETS,
  isInteractiveOverlayActive
} from '../utils/interactiveWallpaper';
import { mountLottieMicro, type LottieMicroHandle } from '../utils/lottieMicro';
import { setModalOpenState, showGlobalToast } from '../utils/toast';
import { notifyInteractiveNowPlaying } from '../utils/wallpaper';
import type { CarCastWsClient } from '../utils/wsClient';
import {
  loadPinnedApps,
  loadNavShortcuts,
  loadRecentNavDests,
  OPTIONAL_PLUGIN_TEMPLATES,
  pushRecentNavDest,
  saveNavShortcuts,
  savePinnedApps,
  sortAndFilterPhoneApps,
  type NavShortcuts,
  type PhoneAppFilter
} from './carApps';
import { WallpaperDockController } from './wallpaperDock';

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
  onUpdateWidgets?: (widgets: PortalWidget[]) => void;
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

// 后台保活扩展应用池（切回座舱后不销毁 iframe，继续后台运行，再次进入 0ms 秒开）
const keepAliveWebApps = new Map<string, KeptAliveWebApp>();

type StageTab = 'featured' | 'apps' | 'plugins';
const STAGE_TAB_ORDER: readonly StageTab[] = ['featured', 'apps', 'plugins'];

const BRAND_WING_SVG = `<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`;

export class PortalView {
  private readonly opts: PortalViewOptions;
  private isActive = true;
  private clockTimer: number | null = null;
  private lastClockStr = '';
  private nowPlayingTimer: number | null = null;
  private toastTimer: number | null = null;
  private idleFrameTimer: number | null = null;
  private unsubFs: (() => void) | null = null;
  private unsubDockDrag: (() => void) | null = null;
  private unsubStore: (() => void)[] = [];
  private readonly photoFrame: PhotoFrameController;
  private readonly wallpaperDock: WallpaperDockController;
  private readonly onUserActivityBound = () => this.resetIdlePhotoFrameTimer();

  private stageTab: StageTab = 'featured';
  private phoneFilter: PhoneAppFilter = 'car';
  private phoneQuery = '';
  private managingPlugins = false;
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
  private renderedCarLinkReady: boolean | null = null;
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
    this.wallpaperDock = new WallpaperDockController({
      photoFrame: this.photoFrame,
      onSelectTheme: this.opts.onSelectTheme,
      onUpdateWallpaper: this.opts.onUpdateWallpaper,
      onResetIdleTimer: () => this.resetIdlePhotoFrameTimer(),
      onOpenPhotoFrame: () => this.openWallpaperClockScreen(),
      showToast: (m) => this.showToast(m)
    });
    this.render();
    this.startTimers();
    this.ensureProDataIfReady();
    this.unsubFs = onFullscreenChange(() => this.syncDockFullscreenBtn());
    window.addEventListener('pointerdown', this.onUserActivityBound, { passive: true });
    window.addEventListener('keydown', this.onUserActivityBound, { passive: true });
    window.addEventListener('resize', this.onResizeSliderBound, { passive: true });
    this.bindStoreSubscriptions();
    this.resetIdlePhotoFrameTimer();
  }

  /**
   * 路由常驻保活生命周期：离开 /portal 时暂停定时器与动效、收起浮层；切回时 0ms 原地恢复
   */
  setActive(active: boolean): void {
    if (this.isActive === active) return;
    this.isActive = active;
    if (active) {
      this.startTimers();
      this.updateClock();
      this.patchStatus();
      this.patchThemeChip();
      this.patchWallpaperChip();
      this.patchAudioRouteButtons();
      this.patchBgAppChip();
      this.ensureProDataIfReady();
      this.resetIdlePhotoFrameTimer();
      window.requestAnimationFrame(() => this.updateStageTabSlider(false));
    } else {
      this.stopTimers();
      this.wallpaperDock.closeAll(false);
      this.closeWallpaperClockScreen(false);
      this.fluidLottie?.setActive(false);
      this.vinylWaveLottie?.setActive(false);
    }
  }

  private startTimers(): void {
    if (this.clockTimer === null) {
      this.clockTimer = window.setInterval(() => this.updateClock(), 1000);
    }
    if (this.nowPlayingTimer === null) {
      this.nowPlayingTimer = window.setInterval(() => void this.pollNowPlaying(), 4000);
    }
    if (this.vinylProgressTickTimer === null) {
      this.vinylProgressTickTimer = window.setInterval(() => this.tickVinylProgress(), 1000);
    }
  }

  private stopTimers(): void {
    if (this.clockTimer !== null) {
      window.clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
    if (this.nowPlayingTimer !== null) {
      window.clearInterval(this.nowPlayingTimer);
      this.nowPlayingTimer = null;
    }
    if (this.vinylProgressTickTimer !== null) {
      window.clearInterval(this.vinylProgressTickTimer);
      this.vinylProgressTickTimer = null;
    }
    if (this.idleFrameTimer !== null) {
      window.clearTimeout(this.idleFrameTimer);
      this.idleFrameTimer = null;
    }
  }

  private bindStoreSubscriptions(): void {
    this.unsubStore.forEach((fn) => fn());
    this.unsubStore = [
      cockpitStore.subscribe('theme', () => this.patchThemeChip()),
      cockpitStore.subscribe('wallpaper', () => this.patchWallpaperChip()),
      cockpitStore.subscribe('status', () => this.patchStatus()),
      cockpitStore.subscribe('audio', () => this.patchAudioRouteButtons()),
      cockpitStore.subscribe('widgets', () => {
        if (this.isActive) this.renderStageBodyOnly();
      })
    ];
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
    if (!this.isActive || idleMin <= 0 || this.photoFrame.isOpen()) return;
    this.idleFrameTimer = window.setTimeout(() => {
      if (!this.isActive || this.photoFrame.isOpen() || this.wallpaperDock.isOpen()) return;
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

  private isCarLinkSupported(): boolean {
    const info = this.opts.getInfo();
    return Boolean(info && (info.supportsCarLink || info.platform === 'android' || info.platform === 'mock'));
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
      artistEl.textContent = '轻点播放或由手机切歌';
      artistEl.style.display = 'block';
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
    const carLinkReady = this.isCarLinkSupported();
    this.renderedAndroidReady = androidAppsReady;
    this.renderedProReady = proReady;
    this.renderedCarLinkReady = carLinkReady;
    if (!androidAppsReady && this.stageTab === 'apps') {
      this.stageTab = 'featured';
    }
    this.ensureProDataIfReady();

    const activeTheme = getActiveWebTheme();
    applyWebTheme(activeTheme, false);

    const root = this.opts.container;
    this.unsubDockDrag?.();
    this.unsubDockDrag = null;
    this.fluidLottie?.destroy();
    this.fluidLottie = null;
    this.vinylWaveLottie?.destroy();
    this.vinylWaveLottie = null;
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'cos-shell';

    // ===== 1. ROBO OS 2.0 可自定义位置悬浮全局 Dock（默认底部居中，支持拖拽磁吸或设置切至左/右侧） =====
    const dock = document.createElement('aside');
    dock.className = `cos-dock${carLinkReady ? ' has-carlink' : ''}`;
    dock.setAttribute('aria-label', '全局悬浮导航栏（可拖动停靠底部/左侧/右侧）');
    const isAnyLive = Boolean(info?.carLinkActive || info?.casting);
    const dotClass = !wsOk ? 'dot' : isAnyLive ? 'dot live' : 'dot on';
    dock.innerHTML = `
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 JY Cast · 连接地址与帮助">${BRAND_WING_SVG}</button>
      <span class="dock-sep" aria-hidden="true"></span>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          ${jyIcon('portal', 21, 'dock-icon-svg')}
          <span class="dock-icon-label">桌面</span>
        </button>
        ${carLinkReady ? `
          <button class="dock-icon-btn dock-carlink-btn ${info?.carLinkActive ? 'live-ring' : ''}" id="dockCarLinkBtn" title="原厂手车互联">
            ${jyIcon('car', 21, 'dock-icon-svg')}
            <span class="dock-icon-label">互联</span>
          </button>
        ` : ''}
        <button class="dock-icon-btn ${info?.casting ? 'live-ring' : ''}" id="dockCastBtn" title="实时投屏">
          ${jyIcon('cast', 21, 'dock-icon-svg')}
          <span class="dock-icon-label">投屏</span>
        </button>
        <button class="dock-icon-btn" id="dockMediaBtn" title="本地影院与无损音乐">
          ${jyIcon('media', 21, 'dock-icon-svg')}
          <span class="dock-icon-label">影音</span>
        </button>
        <button class="dock-icon-btn" id="dockFsBtn" title="全屏显示">
          ${jyIcon('fullscreen', 21, 'dock-icon-svg')}
          <span class="dock-icon-label">全屏</span>
        </button>
      </div>
      <span class="dock-sep" aria-hidden="true"></span>
      <div class="dock-clock-wrap">
        <div class="dock-pulse"><span class="${dotClass}" id="dockStatusDot"></span><span id="dockStatusTxt">${info?.carLinkActive ? '互联' : info?.casting ? 'LIVE' : wsOk ? '在线' : '离线'}</span></div>
      </div>
    `;
    shell.appendChild(dock);
    this.unsubDockDrag = bindDockDragSnap(dock, (pos) => {
      this.showToast(`悬浮栏已停靠至${getDockPositionLabel(pos)}`);
    });

    // ===== 2. 主工作区 =====
    const main = document.createElement('main');
    main.className = 'cos-main';

    // 2.1 极简顶栏：连接状态 + 壁纸/相框/主题 3 个大触控按钮
    if (config.showStatusBar) {
      const topBar = document.createElement('div');
      topBar.className = 'cos-topbar';
      const statusSuffix = info?.carLinkActive ? '互联中' : info?.casting ? '投屏中' : '已连接';
      const hostLabel = info
        ? `${info.deviceName} · ${statusSuffix}`
        : wsOk
          ? '已连接'
          : '等待连接';
      const themeIcon =
        activeTheme === 'pixel3d'
          ? jyIcon('portal', 16)
          : activeTheme === 'frost'
            ? jyIcon('sparkle', 16)
            : activeTheme === 'light'
              ? jyIcon('sun', 16)
              : activeTheme === 'amoled'
                ? jyIcon('amoled', 16)
                : jyIcon('moon', 16);
      const themeText = getWebThemeLabel(activeTheme);
      const pxMood = loadPixel3dMood();
      const wpText = isInteractiveOverlayActive(config.interactiveOverlay)
        ? `壁纸 · ${INTERACTIVE_OVERLAY_PRESETS.find((p) => p.id === config.interactiveOverlay)?.shortName || '特效'}`
        : '壁纸';
      topBar.innerHTML = `
        <div class="cos-fluid-cloud ${isAnyLive ? 'live' : ''}" id="fluidCloudPill" title="${info?.carLinkActive ? '点击进入手车互联' : info?.casting ? '点击切入实时投屏' : '点击查看设备连接信息'}">
          <span class="fluid-mark">${BRAND_WING_SVG}</span>
          <div class="fluid-text-group">
            <span class="fluid-lottie-slot" id="fluidLottieSlot" aria-hidden="true"></span>
            <span class="${dotClass}" id="fluidStatusDot" style="display:none;"></span>
            <span id="fluidHostTxt">${escapeHtml(hostLabel)}</span>
          </div>
          <span class="fluid-cta" id="fluidCtaTxt" style="display:${isAnyLive ? 'inline-flex' : 'none'};">${info?.carLinkActive ? '互联 →' : 'LIVE →'}</span>
        </div>
        <div class="cos-top-right">
          <div id="bgAppChipSlot" style="display:contents;"></div>
          <button class="cos-chip cos-chip-btn ${config.wallpaper !== 'none' || config.interactiveOverlay !== 'none' ? 'active-chip' : ''}" id="wallpaperBtn">${jyIcon('wallpaper', 16)}<span id="wallpaperBtnTxt">${escapeHtml(wpText)}</span></button>
          <button class="cos-chip cos-chip-btn cos-pf-launch-chip" id="photoFrameBtn" title="一键进入息屏电子相框">${px3dPopHtml('clock', 'px3d-pop-chip')}${jyIcon('clock', 16)}<span>息屏相框</span></button>
          <button class="cos-chip cos-chip-btn px3d-mood-chip" id="pixel3dMoodBtn" style="display:${activeTheme === 'pixel3d' ? 'inline-flex' : 'none'};" title="切换奇境像素白昼 / 午夜梦境"><span id="pixel3dMoodIco">${jyIcon(pxMood === 'day' ? 'sun' : 'moon', 15)}</span><span id="pixel3dMoodTxt">${pxMood === 'day' ? '昼境' : '夜境'}</span></button>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn"><span id="themeToggleIco">${themeIcon}</span><span id="themeToggleTxt">${themeText}</span></button>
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
    dock.querySelector('#dockCarLinkBtn')?.addEventListener('click', () => this.opts.navigate('/carlink'));
    dock.querySelector('#dockCastBtn')?.addEventListener('click', () => this.opts.navigate('/cast'));
    dock.querySelector('#dockMediaBtn')?.addEventListener('click', () => this.opts.navigate('/media'));
    dock.querySelector('#dockFsBtn')?.addEventListener('click', () => {
      void toggleBrowserFullscreen(document.documentElement).then(() => this.syncDockFullscreenBtn());
    });
    this.syncDockFullscreenBtn();
    dock.querySelector('#dockAboutBtn')?.addEventListener('click', () => this.openAboutModal(info));
    main.querySelector('#fluidCloudPill')?.addEventListener('click', () => {
      const latestInfo = this.opts.getInfo();
      if (latestInfo?.carLinkActive) {
        this.opts.navigate('/carlink');
      } else if (latestInfo?.casting) {
        this.opts.navigate('/cast');
      } else {
        this.openAboutModal(latestInfo);
      }
    });
    main.querySelector('#wallpaperBtn')?.addEventListener('click', () => this.wallpaperDock.toggleStrip());
    main.querySelector('#photoFrameBtn')?.addEventListener('click', () => this.openWallpaperClockScreen());
    main.querySelector('#pixel3dMoodBtn')?.addEventListener('click', () => {
      const nextMood = togglePixel3dMood();
      this.patchThemeChip();
      showGlobalToast(nextMood === 'day' ? '已切至白昼梦境 · Magritte' : '已切至午夜梦境 · Dalí', 'info', 1800);
    });
    main.querySelector('#themeToggleBtn')?.addEventListener('click', () => {
      const next = cycleWebTheme(getActiveWebTheme());
      if (this.opts.onSelectTheme) {
        this.opts.onSelectTheme(next);
      } else {
        applyWebTheme(next, true);
        this.patchThemeChip();
      }
    });

    this.patchBgAppChip();
    this.patchAudioRouteButtons();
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

    // 1) 极简大时钟卡（去重复设备名小字与装饰旋转光球，保持呼吸感）
    const clockCard = document.createElement('div');
    clockCard.className = 'cos-flux-card';
    clockCard.innerHTML = `
      <div class="flux-row">
        <div class="flux-left">
          ${config.showClock ? `<div class="flux-time" id="heroFluxClock">${formatClockHtml(formatNow())}</div>` : ''}
          <div class="flux-date" id="heroFluxDate">${formatDateLongCN()}</div>
        </div>
      </div>
    `;
    col.appendChild(clockCard);

    if (androidAppsReady) {
      // 2) Android 端：快捷导航（回家 / 去公司 + 目的地搜索）
      const navCard = document.createElement('div');
      navCard.className = 'cos-nav-card';
      const homeLabel = this.navShortcuts.home ? truncate(this.navShortcuts.home, 10) : '未设置';
      const workLabel = this.navShortcuts.work ? truncate(this.navShortcuts.work, 10) : '未设置';
      navCard.innerHTML = `
        ${px3dPopHtml('compass', 'px3d-pop-nav')}
        <div class="pillar-card-head">
          <span class="pillar-card-title">${jyIcon('compass', 17)}<span>快捷导航</span></span>
          <button class="pillar-ghost-btn" id="portalNavSettingsBtn">${jyIcon('tune', 15)}<span>设置</span></button>
        </div>
        <div class="nav-quick-grid">
          <button class="nav-shortcut-btn" id="portalNavHomeBtn">
            <span class="nav-ico">${jyIcon('home', 24)}</span>
            <span class="nav-meta"><strong>回家</strong><small>${escapeHtml(homeLabel)}</small></span>
          </button>
          <button class="nav-shortcut-btn" id="portalNavWorkBtn">
            <span class="nav-ico">${jyIcon('building', 24)}</span>
            <span class="nav-meta"><strong>去公司</strong><small>${escapeHtml(workLabel)}</small></span>
          </button>
        </div>
        <div class="nav-search-row">
          <input class="nav-search-input" id="portalNavInput" type="text" placeholder="搜索目的地..." autocomplete="off" />
          <button class="nav-go-btn" id="portalNavGoBtn">出发</button>
        </div>
        <div class="nav-recent-row" id="portalNavRecentRow" style="display:none;"></div>
      `;
      col.appendChild(navCard);

      const recentRow = navCard.querySelector('#portalNavRecentRow') as HTMLElement | null;
      const renderRecentNav = () => {
        if (!recentRow) return;
        const recents = loadRecentNavDests();
        if (recents.length === 0) {
          recentRow.style.display = 'none';
          recentRow.innerHTML = '';
          return;
        }
        recentRow.style.display = 'flex';
        recentRow.innerHTML = '';
        for (const item of recents) {
          const pill = document.createElement('button');
          pill.className = 'nav-recent-chip';
          pill.type = 'button';
          pill.textContent = truncate(item, 9);
          pill.title = `一键导航：${item}`;
          pill.addEventListener('click', () => {
            void this.triggerNativeNavigation(item);
          });
          recentRow.appendChild(pill);
        }
      };
      renderRecentNav();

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
          this.showToast('请输入目的地');
          return;
        }
        void this.triggerNativeNavigation(dest);
      };
      navCard.querySelector('#portalNavGoBtn')?.addEventListener('click', () => {
        submitNav();
        renderRecentNav();
      });
      navInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          submitNav();
          renderRecentNav();
        }
      });
    }

    // 3) 统一高保真「黑胶唱臂」音乐卡片（Android 与 iOS 均展示，消除重复影院白卡）
    const npCard = document.createElement('div');
    npCard.id = 'portalVinylCard';
    npCard.className = 'cos-now-card vinyl-card';
    npCard.dataset.vinylState = 'idle';
    npCard.dataset.hasCover = '0';
    npCard.innerHTML = `
        ${px3dPopHtml('vinyl', 'px3d-pop-vinyl')}
        <div class="vinyl-deck" aria-hidden="true">
          <svg class="vinyl-progress-svg" viewBox="0 0 136 136">
            <defs>
              <linearGradient id="vinylProgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#8e63fa"/>
                <stop offset="56%" stop-color="#7d4cf6"/>
                <stop offset="100%" stop-color="#19d3a2"/>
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
          <div class="vinyl-idle-waves" aria-hidden="true">
            <span></span><span></span><span></span>
          </div>
          <div class="vinyl-meta-row">
            <div class="vinyl-text-stack">
              <div class="vinyl-title-line">
                <span class="vinyl-wave-lottie" id="portalNpWaveLottie" aria-hidden="true"></span>
                <div class="vinyl-title" id="portalNpTitle">未在播放</div>
              </div>
              <div class="vinyl-artist" id="portalNpArtist">轻点播放或由手机切歌</div>
            </div>
            <div class="vinyl-vol-mini">
              <button class="vinyl-audio-route-btn" id="portalVinylAudioBtn" title="切换车机出声 / 蓝牙">${jyIcon('volMute', 14)}<span>手机·蓝牙</span></button>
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
        const quickLabel: Partial<Record<PhotoFrameMediaKey, string>> = {
          MEDIA_PREV: '上一首',
          MEDIA_NEXT: '下一首',
          VOL_UP: '音量已调高',
          VOL_DOWN: '音量已调低'
        };
        const tip = quickLabel[code];
        if (tip) showGlobalToast(tip, 'info', 1400);
      });
    });
    npCard.querySelector('#portalVinylAudioBtn')?.addEventListener('click', () => {
      void this.handleQuickAudioRouteToggle();
    });

    // 4) 常驻挂载但按需显隐的「正在投屏」控制条
    const isLive = Boolean(info?.casting);
    const castMini = document.createElement('div');
    castMini.id = 'portalCastMiniCard';
    castMini.className = `cos-cast-mini-card${isLive ? ' live' : ''}`;
    castMini.style.display = isLive ? 'flex' : 'none';
    castMini.innerHTML = `
      ${px3dPopHtml('cast', 'px3d-pop-cast')}
      <div class="cast-mini-left" id="portalEnterCastArea">
        <span class="cast-mini-ico jy-tinted-box" style="${buildIconSquircleStyle('#6b21d9')}">${jyIcon('cast', 22)}</span>
        <div class="cast-mini-text">
          <div class="cast-mini-title" id="portalCastMiniTitle">${escapeHtml(info?.sourceName || '正在投屏')}</div>
          <div class="cast-mini-sub" id="portalCastMiniSub">点击返回投屏画面</div>
        </div>
      </div>
      <div class="cast-mini-actions">
        <button class="cast-mini-audio" id="portalCastAudioBtn" title="切换车机出声 / 蓝牙">${jyIcon('volMute', 15)}</button>
        <button class="cast-mini-stop" id="portalStopVirtualBtn" style="display:${info?.virtualMode && proReady ? 'inline-flex' : 'none'};" title="关闭副屏">${jyIcon('stop', 16)}</button>
        <button class="cast-mini-go" id="portalEnterCastBtn">查看</button>
      </div>
    `;
    col.appendChild(castMini);

    castMini.querySelector('#portalEnterCastArea')?.addEventListener('click', () => this.opts.navigate('/cast'));
    castMini.querySelector('#portalEnterCastBtn')?.addEventListener('click', () => this.opts.navigate('/cast'));
    castMini.querySelector('#portalCastAudioBtn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      void this.handleQuickAudioRouteToggle();
    });
    castMini.querySelector('#portalStopVirtualBtn')?.addEventListener('click', async (ev) => {
      ev.stopPropagation();
      try {
        await authFetch('/api/shizuku/stop-virtual', { method: 'POST' });
        this.showToast('已关闭后台虚拟副屏，手机更省电');
      } catch {
        this.showToast('关闭副屏失败');
      }
    });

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
          <button class="stage-tab ${this.stageTab === 'featured' ? 'active' : ''}" data-stage-tab="featured">${jyIcon('sparkle', 16)}<span>常用</span></button>
          ${androidAppsReady ? `<button class="stage-tab ${this.stageTab === 'apps' ? 'active' : ''}" data-stage-tab="apps">${jyIcon('phone', 16)}<span>应用</span></button>` : ''}
          <button class="stage-tab ${this.stageTab === 'plugins' ? 'active' : ''}" data-stage-tab="plugins">${jyIcon('puzzle', 16)}<span>扩展</span></button>
        </div>
        <div class="stage-head-right" id="portalStageControls" style="display:${proReady && this.stageTab === 'apps' ? 'flex' : 'none'};">
          ${proReady ? `
            <div class="stage-dpi-pills" title="副屏画面大小">
              <button class="stage-dpi-btn ${dpiVal === 180 ? 'active' : ''}" data-portal-dpi="180">紧凑</button>
              <button class="stage-dpi-btn ${dpiVal === 200 ? 'active' : ''}" data-portal-dpi="200">标准</button>
              <button class="stage-dpi-btn ${dpiVal === 240 ? 'active' : ''}" data-portal-dpi="240">大字</button>
            </div>
          ` : ''}
        </div>
      </div>

      ${androidAppsReady ? `
        <div class="stage-phone-bar" id="portalPhoneBar" style="display:${this.stageTab === 'apps' ? 'flex' : 'none'};">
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
    if (bar) bar.style.display = this.stageTab === 'apps' ? 'flex' : 'none';
    const stageCtrl = document.getElementById('portalStageControls');
    if (stageCtrl) stageCtrl.style.display = this.isProReady() && this.stageTab === 'apps' ? 'flex' : 'none';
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
    const carLinkReady = this.isCarLinkSupported();
    const widgets = getVisibleWidgets(config);
    // 仅展示用户自主安装/添加的第三方扩展或已导入内容的自定义站点（默认零预装第三方站点）
    const installedExtensions = widgets.filter((w) => {
      if (w.type === 'cast' || w.type === 'media') return false;
      if (w.type === 'custom') return Boolean(info?.customSiteConfigured);
      return true;
    });

    if (this.stageTab === 'apps' && androidAppsReady) {
      const wrap = document.createElement('div');
      wrap.className = 'stage-featured-wrap';

      const list = sortAndFilterPhoneApps(this.phoneApps, this.phoneFilter, this.phoneQuery, this.pinnedPkgs);
      const appHead = document.createElement('div');
      appHead.className = 'stage-sec-head';
      appHead.innerHTML = `
        <span class="jy-inline-label">${jyIcon('phone', 16)}<span>手机已安装车机 / HD 应用</span></span>
        ${this.isProReady() ? `<button class="pillar-ghost-btn stage-split-btn" id="portalAppsSplitBtn" type="button">双窗分屏</button>` : ''}
      `;
      appHead.querySelector('#portalAppsSplitBtn')?.addEventListener('click', () => {
        this.opts.navigate('/cast?openDrawer=1');
      });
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
            <span>${jyIcon('compass', 15)}高德地图车机版</span>
            <span>${jyIcon('musicWave', 15)}音乐车载 / HD 版</span>
            <span>${jyIcon('film', 15)}视频 HD 版</span>
          </div>
        `;
        wrap.appendChild(empty);
      }

      body.appendChild(wrap);
      return;
    }

    if (this.stageTab === 'plugins') {
      const wrap = document.createElement('div');
      wrap.className = 'stage-featured-wrap';

      const extHead = document.createElement('div');
      extHead.className = 'stage-sec-head';
      extHead.innerHTML = `
        <span class="jy-inline-label">${jyIcon('puzzle', 16)}<span>已安装扩展与插件</span></span>
        <div class="stage-sec-actions">
          ${installedExtensions.length > 0 ? `<button class="pillar-ghost-btn ${this.managingPlugins ? 'active' : ''}" id="portalManageExtBtn">${this.managingPlugins ? '完成' : '管理'}</button>` : ''}
          <button class="pillar-primary-chip" id="portalAddExtBtn">${jyIcon('plus', 15)}<span>添加扩展</span></button>
        </div>
      `;
      extHead.querySelector('#portalManageExtBtn')?.addEventListener('click', () => {
        this.managingPlugins = !this.managingPlugins;
        this.renderStageBodyOnly();
      });
      extHead.querySelector('#portalAddExtBtn')?.addEventListener('click', () => this.openAddExtensionModal());
      wrap.appendChild(extHead);

      if (installedExtensions.length > 0) {
        const extGrid = document.createElement('div');
        extGrid.className = 'cos-web-cards-grid';
        for (const w of installedExtensions) {
          extGrid.appendChild(this.buildWidgetWebCard(w, info, this.managingPlugins));
        }
        wrap.appendChild(extGrid);
      } else {
        const emptyExt = document.createElement('div');
        emptyExt.className = 'stage-empty-guide ext-empty-guide';
        emptyExt.innerHTML = `
          <div class="guide-title">${jyIcon('puzzle', 18)}<span>尚未安装第三方扩展</span></div>
          <div class="ext-empty-sub">支持在此按需添加任意网页应用，或在手机端导入 <code>.jyplugin.json</code> / <code>.zip</code> / <code>.html</code> 插件包</div>
          <button class="cos-primary-btn ext-empty-cta" id="portalEmptyAddExtBtn">${jyIcon('plus', 16)}<span>添加扩展或网址</span></button>
        `;
        emptyExt.querySelector('#portalEmptyAddExtBtn')?.addEventListener('click', () => this.openAddExtensionModal());
        wrap.appendChild(emptyExt);
      }

      const nativeMediaHead = document.createElement('div');
      nativeMediaHead.className = 'stage-sec-head';
      nativeMediaHead.innerHTML = `<span class="jy-inline-label">${jyIcon('film', 16)}<span>本地原生影音</span></span>`;
      wrap.appendChild(nativeMediaHead);

      const mediaGrid = document.createElement('div');
      mediaGrid.className = 'cos-web-cards-grid';
      mediaGrid.appendChild(
        this.buildNativeWebCard({
          icon: 'film',
          color: '#10b981',
          title: '本地影院',
          subtitle: '手机视频 60fps 硬解直放',
          onClick: () => this.opts.navigate('/media?filter=video')
        })
      );
      mediaGrid.appendChild(
        this.buildNativeWebCard({
          icon: 'disc',
          color: '#0284c7',
          title: '本地无损音乐',
          subtitle: 'FLAC / MP3 大封面连播',
          onClick: () => this.opts.navigate('/media?filter=audio')
        })
      );
      wrap.appendChild(mediaGrid);
      body.appendChild(wrap);
      return;
    }

    // ===== 默认「常用」：100% 原生纯净层级 — 手车互联 Hero 置顶 → 手机原生车机应用 → 本地影音与已装扩展 =====
    const wrap = document.createElement('div');
    wrap.className = 'stage-featured-wrap';

    if (carLinkReady) {
      wrap.appendChild(this.buildCarLinkHeroCard(info));
    }

    if (androidAppsReady) {
      const carHdApps = sortAndFilterPhoneApps(this.phoneApps, 'car', '', this.pinnedPkgs);
      if (carHdApps.length > 0) {
        const secHeader = document.createElement('div');
        secHeader.className = 'stage-sec-head';
        secHeader.innerHTML = `
          <span class="jy-inline-label">${jyIcon('phone', 16)}<span>车机应用</span></span>
          <div class="stage-head-actions">
            ${this.isProReady() ? `<button class="pillar-ghost-btn stage-split-btn" id="portalFeaturedSplitBtn" type="button">双窗分屏</button>` : ''}
            <button class="pillar-ghost-btn" id="portalSeeAllPhoneBtn">全部 (${carHdApps.length})</button>
          </div>
        `;
        secHeader.querySelector('#portalFeaturedSplitBtn')?.addEventListener('click', () => {
          this.opts.navigate('/cast?openDrawer=1');
        });
        secHeader.querySelector('#portalSeeAllPhoneBtn')?.addEventListener('click', () => {
          const dir = resolveTabSwapDirection(STAGE_TAB_ORDER, this.stageTab, 'apps');
          this.stageTab = 'apps';
          this.syncStageTabButtons();
          this.renderStageBodyOnly(dir);
        });
        wrap.appendChild(secHeader);

        const phoneGrid = document.createElement('div');
        phoneGrid.className = 'cos-app-matrix compact';
        for (const app of carHdApps.slice(0, 8)) {
          phoneGrid.appendChild(this.buildPhoneAppTile(app));
        }
        wrap.appendChild(phoneGrid);
      }
    }

    const webHead = document.createElement('div');
    webHead.className = 'stage-sec-head';
    webHead.innerHTML = `
      <span class="jy-inline-label">${jyIcon('puzzle', 16)}<span>本地影音与扩展</span></span>
      <button class="pillar-ghost-btn" id="portalSeePluginsBtn">管理扩展</button>
    `;
    webHead.querySelector('#portalSeePluginsBtn')?.addEventListener('click', () => {
      const dir = resolveTabSwapDirection(STAGE_TAB_ORDER, this.stageTab, 'plugins');
      this.stageTab = 'plugins';
      this.syncStageTabButtons();
      this.renderStageBodyOnly(dir);
    });
    wrap.appendChild(webHead);

    const webGrid = document.createElement('div');
    webGrid.className = 'cos-web-cards-grid';
    webGrid.appendChild(
      this.buildNativeWebCard({
        icon: 'film',
        color: '#10b981',
        title: '本地影院',
        subtitle: '手机视频直接播放',
        onClick: () => this.opts.navigate('/media?filter=video')
      })
    );
    webGrid.appendChild(
      this.buildNativeWebCard({
        icon: 'disc',
        color: '#0284c7',
        title: '本地音乐',
        subtitle: '手机无损音频连播',
        onClick: () => this.opts.navigate('/media?filter=audio')
      })
    );
    for (const w of installedExtensions) {
      webGrid.appendChild(this.buildWidgetWebCard(w, info, false));
    }
    webGrid.appendChild(this.buildAddExtensionCard());
    wrap.appendChild(webGrid);
    body.appendChild(wrap);
  }

  private buildCarLinkHeroCard(info: HostInfo | null): HTMLElement {
    const active = Boolean(info?.carLinkActive);
    const sourceName = info?.carLinkSourceName || '原厂手车互联';
    const card = document.createElement('div');
    card.id = 'portalCarLinkHero';
    card.className = `cos-carlink-hero${active ? ' active' : ''}`;
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.innerHTML = `
      <span class="cl-hero-ribbon" aria-hidden="true"></span>
      ${px3dPopHtml('carlink', 'px3d-pop-hero')}
      <div class="cl-hero-left">
        <div class="cl-hero-icon">${jyIcon('car', 34)}</div>
        <div class="cl-hero-copy">
          <div class="cl-hero-title-row">
            <strong>原厂手车互联</strong>
            <span class="cl-hero-pill ${active ? 'live' : ''}" id="portalCarLinkHeroPill">${active ? '互联中' : escapeHtml(sourceName)}</span>
          </div>
          <div class="cl-hero-sub" id="portalCarLinkHeroSub">${
            active
              ? `${escapeHtml(sourceName)} 运行中，点击立即回到车联画面`
              : '直连手机原厂车联，全屏操控导航与车机应用'
          }</div>
        </div>
      </div>
      <button class="cl-hero-cta" id="portalCarLinkHeroBtn">${active ? '回到画面' : '进入互联'}</button>
    `;
    card.addEventListener('click', () => this.opts.navigate('/carlink'));
    return card;
  }

  private buildAddExtensionCard(): HTMLElement {
    const card = document.createElement('div');
    card.className = 'cos-web-card cos-add-ext-card';
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.innerHTML = `
      <div class="card-head">
        <div class="card-icon-squircle sm">${jyIcon('plus', 30)}</div>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="web-card-title">添加扩展</div>
          <div class="web-card-sub">自定义网址或导入插件</div>
        </div>
      </div>
    `;
    card.addEventListener('click', () => this.openAddExtensionModal());
    return card;
  }

  private openExternalWebTab(url: string): void {
    // 独立复用标签页打开，保留座舱主页标签在后台不丢失，随时一键切回
    const win = window.open(url, 'jycast_ext_window');
    if (!win) {
      window.location.href = url;
    }
  }

  private openAddExtensionModal(): void {
    document.getElementById('portalAddExtModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'portalAddExtModal';
    overlay.className = 'cos-modal-backdrop';
    let chosenMode: 'embed' | 'tab' = 'embed';
    let chosenIcon: JiyueIconName = 'globe';
    let chosenColor = '#6b21d9';

    overlay.innerHTML = `
      <div class="cos-modal-card cos-ext-modal">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title jy-inline-label">${jyIcon('puzzle', 20)}<span>添加座舱扩展</span></div>
            <div class="cos-modal-sub">按需添加常用网页或自建服务，随时可卸载</div>
          </div>
          <button class="cast-pop-close" id="extModalCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="nav-modal-form">
          <div class="nav-field">
            <span>快速填入（可选）</span>
            <div class="ext-tpl-row" id="extTplRow">
              ${OPTIONAL_PLUGIN_TEMPLATES.map(
                (t) => `<button class="ext-tpl-chip" type="button" data-tpl-id="${t.id}">${escapeHtml(t.title)}</button>`
              ).join('')}
            </div>
          </div>
          <label class="nav-field">
            <span>名称</span>
            <input class="nav-search-input" id="extTitleInput" type="text" placeholder="例如：家庭影院、音乐或自建服务" autocomplete="off" />
          </label>
          <label class="nav-field">
            <span>网址</span>
            <input class="nav-search-input" id="extUrlInput" type="url" placeholder="https:// 或 http://局域网地址" autocomplete="off" />
          </label>
          <div class="nav-field">
            <span>打开方式</span>
            <div class="stage-mode-group" id="extModeGroup">
              <button class="stage-mode-btn active" type="button" data-ext-mode="embed">座舱内嵌</button>
              <button class="stage-mode-btn" type="button" data-ext-mode="tab">独立标签页</button>
            </div>
          </div>
          <div class="ext-plugin-hint">导入离线 <code>.jyplugin.json</code> / <code>.zip</code> / <code>.html</code> 插件包，请在手机 JY Cast「座舱 → 扩展与插件」操作。</div>
        </div>
        <div class="cos-modal-actions">
          <button class="btn" id="extCancelBtn" type="button">取消</button>
          <button class="cos-primary-btn" id="extInstallBtn" type="button" style="height:44px;padding:0 24px;font-size:14px;">安装到座舱</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const titleInput = overlay.querySelector('#extTitleInput') as HTMLInputElement;
    const urlInput = overlay.querySelector('#extUrlInput') as HTMLInputElement;
    const syncModeBtns = () => {
      overlay.querySelectorAll<HTMLButtonElement>('[data-ext-mode]').forEach((b) =>
        b.classList.toggle('active', b.dataset.extMode === chosenMode)
      );
    };

    overlay.querySelectorAll<HTMLButtonElement>('[data-ext-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        chosenMode = b.dataset.extMode === 'tab' ? 'tab' : 'embed';
        syncModeBtns();
      });
    });

    overlay.querySelectorAll<HTMLButtonElement>('[data-tpl-id]').forEach((b) => {
      b.addEventListener('click', () => {
        const tpl = OPTIONAL_PLUGIN_TEMPLATES.find((t) => t.id === b.dataset.tplId);
        if (!tpl) return;
        titleInput.value = tpl.title;
        urlInput.value = tpl.url;
        chosenMode = tpl.openMode;
        chosenIcon = tpl.icon;
        chosenColor = tpl.color;
        syncModeBtns();
      });
    });

    const close = () => closeOverlayAnimated(overlay);
    overlay.querySelector('#extModalCloseBtn')?.addEventListener('click', close);
    overlay.querySelector('#extCancelBtn')?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });

    overlay.querySelector('#extInstallBtn')?.addEventListener('click', () => {
      const title = titleInput.value.trim();
      const rawUrl = urlInput.value.trim();
      if (!title) {
        this.showToast('请输入扩展名称');
        return;
      }
      if (!/^https?:\/\/.+/i.test(rawUrl)) {
        this.showToast('请输入有效的 http:// 或 https:// 网址');
        return;
      }
      const existing = this.opts.getConfig().widgets;
      const nextOrder = existing.reduce((m, w) => Math.max(m, w.order), -1) + 1;
      const newWidget: PortalWidget = {
        id: `ext_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        type: 'link',
        title,
        subtitle: rawUrl.replace(/^https?:\/\//i, '').replace(/\/$/, ''),
        url: rawUrl,
        color: chosenColor,
        enabled: true,
        order: nextOrder,
        openMode: chosenMode,
        icon: chosenIcon
      };
      this.opts.onUpdateWidgets?.([...existing, newWidget]);
      close();
      this.showToast(`已安装扩展：${title}`);
    });
  }

  private async uninstallExtension(w: PortalWidget): Promise<void> {
    if (w.type === 'plugin' && w.pluginId) {
      try {
        await authFetch(`/api/plugins/${encodeURIComponent(w.pluginId)}`, { method: 'DELETE' });
      } catch {
        // fallback to widget list removal below
      }
    }
    this.destroyKeepAliveWebApp(`ext_${w.id}`);
    this.patchBgAppChip();
    const next = this.opts.getConfig().widgets.filter((item) => item.id !== w.id);
    this.opts.onUpdateWidgets?.(next);
    this.showToast(`已卸载：${w.title}`);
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
    tag?: string;
    tagLive?: boolean;
    title: string;
    subtitle: string;
    onClick: () => void;
  }): HTMLElement {
    const card = document.createElement('div');
    card.className = 'cos-web-card';
    // 仅在真正有实时状态（如「播放中」）时展示状态徽章，彻底消除装饰角标与冗余箭头
    const liveBadge = opts.tagLive && opts.tag
      ? `<span class="card-tag live">${escapeHtml(opts.tag)}</span>`
      : '';
    const popKey = opts.icon === 'film' ? 'cinema' : opts.icon === 'disc' || opts.icon === 'music' ? 'hifi' : 'split';
    card.innerHTML = `
      ${px3dPopHtml(popKey, 'px3d-pop-card')}
      <div class="card-head">
        <div class="card-icon-squircle sm">${jyIcon(opts.icon, 30)}</div>
        ${liveBadge}
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="web-card-title">${escapeHtml(opts.title)}</div>
          <div class="web-card-sub">${escapeHtml(opts.subtitle)}</div>
        </div>
      </div>
    `;
    card.addEventListener('click', opts.onClick);
    return card;
  }

  private buildWidgetWebCard(w: PortalWidget, info: HostInfo | null, showRemove = false): HTMLElement {
    const isCustom = w.type === 'custom';
    const isPlugin = w.type === 'plugin';
    const shellKey = `ext_${w.id}`;
    const isRunningBg = keepAliveWebApps.has(shellKey);
    const resolvedIcon = resolveWidgetIcon(w.icon, isCustom ? 'code' : isPlugin ? 'puzzle' : 'globe');
    const card = this.buildNativeWebCard({
      icon: resolvedIcon,
      color: w.color || '#6b21d9',
      tag: isRunningBg ? '运行中' : '',
      tagLive: isRunningBg,
      title: w.title,
      subtitle: isRunningBg ? '点击回到应用' : w.subtitle || w.url || '自定义扩展',
      onClick: () => {
        if (isCustom) {
          if (!info?.customSiteConfigured) {
            this.showToast('请在手机 JY Cast「座舱 → 扩展与插件」导入站点');
            return;
          }
          const entry = this.opts.getConfig().customSiteEntry || 'index.html';
          this.openEmbeddedWebShell(shellKey, w.title, appendPinQuery(`/custom/${encodeURI(entry)}`));
          return;
        }
        if (isPlugin && w.pluginId) {
          const entry = w.url && !/^https?:\/\//i.test(w.url) ? w.url.replace(/^\/+/, '') : 'index.html';
          const pluginUrl = appendPinQuery(`/plugins/${encodeURIComponent(w.pluginId)}/${encodeURI(entry)}`);
          if (w.openMode === 'tab') {
            this.openExternalWebTab(pluginUrl);
          } else {
            this.openEmbeddedWebShell(shellKey, w.title, pluginUrl);
          }
          return;
        }
        if (w.url) {
          if (w.openMode === 'embed') {
            this.openEmbeddedWebShell(shellKey, w.title, w.url);
          } else {
            this.openExternalWebTab(w.url);
          }
        }
      }
    });
    if (showRemove && !isCustom) {
      const rmBtn = document.createElement('button');
      rmBtn.className = 'ext-card-remove';
      rmBtn.title = `卸载 ${w.title}`;
      rmBtn.innerHTML = `${jyIcon('trash', 14)}<span>卸载</span>`;
      rmBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        void this.uninstallExtension(w);
      });
      card.querySelector('.card-head')?.appendChild(rmBtn);
    }
    return card;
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
        <div class="jy-dock-drag-handle is-horizontal" data-drag-handle="1" title="按住拖动位置" aria-label="按住拖动控制栏">
          <span class="jy-drag-grip" aria-hidden="true"></span>
        </div>
        <button class="web-pill-btn primary" data-shell-act="minimize" title="返回座舱（保持后台播歌）">${jyIcon('portal', 16)}<span>座舱</span></button>
        <button class="web-pill-btn" data-shell-act="fs" title="全屏显示">${jyIcon('fullscreen', 16)}</button>
        <a class="web-pill-btn" href="${escapeHtml(url)}" target="jycast_music_window" title="独立标签页打开">${jyIcon('arrowUpRight', 16)}</a>
        <button class="web-pill-btn danger" data-shell-act="close" title="关闭应用并停止播放">✕</button>
      </div>
    `;
    document.body.appendChild(overlay);

    const pillEl = overlay.querySelector('.web-app-pill') as HTMLElement;
    const fsBtn = overlay.querySelector('[data-shell-act="fs"]') as HTMLButtonElement | null;
    const syncShellFs = () => {
      if (fsBtn) {
        fsBtn.innerHTML = isFullscreenActive() ? jyIcon('exitFullscreen', 16) : jyIcon('fullscreen', 16);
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

    // 内嵌插件/网页悬浮控制栏支持独立拖动区自由拖拽定位（60fps rAF + 自动避让底部白条）
    let pillPtrActive = false;
    let pillDragging = false;
    let pillSuppressClick = false;
    let pillPointerId = -1;
    let pillStartX = 0;
    let pillStartY = 0;
    let pillBaseLeft = 0;
    let pillBaseTop = 0;
    let pillW = 0;
    let pillH = 0;
    let pillDx = 0;
    let pillDy = 0;
    let pillRaf = 0;
    let pillOnHandle = false;

    pillEl.addEventListener('click', (ev) => {
      if (pillSuppressClick) {
        ev.preventDefault();
        ev.stopPropagation();
        pillSuppressClick = false;
      }
    }, true);

    pillEl.addEventListener('pointerdown', (ev) => {
      schedulePillDim();
      pillPtrActive = true;
      pillDragging = false;
      pillOnHandle = Boolean((ev.target as HTMLElement).closest('[data-drag-handle="1"]'));
      pillPointerId = ev.pointerId;
      const rect = pillEl.getBoundingClientRect();
      pillStartX = ev.clientX;
      pillStartY = ev.clientY;
      pillBaseLeft = rect.left;
      pillBaseTop = rect.top;
      pillW = pillEl.offsetWidth;
      pillH = pillEl.offsetHeight;
      pillDx = 0;
      pillDy = 0;
    });

    pillEl.addEventListener('pointermove', (ev) => {
      if (!pillPtrActive || ev.pointerId !== pillPointerId) return;
      const dx = ev.clientX - pillStartX;
      const dy = ev.clientY - pillStartY;
      if (!pillDragging) {
        if (Math.hypot(dx, dy) < (pillOnHandle ? 4 : 16)) return;
        pillDragging = true;
        pillSuppressClick = true;
        pillEl.classList.add('is-dragging');
        try { pillEl.setPointerCapture(ev.pointerId); } catch { /* ignore */ }
      }
      pillDx = dx;
      pillDy = dy;
      if (!pillRaf) {
        pillRaf = window.requestAnimationFrame(() => {
          pillRaf = 0;
          pillEl.style.transform = `translate3d(${pillDx}px, ${pillDy}px, 0)`;
        });
      }
    });

    const endPillDrag = (ev: PointerEvent) => {
      if (!pillPtrActive || ev.pointerId !== pillPointerId) return;
      pillPtrActive = false;
      if (pillRaf) {
        window.cancelAnimationFrame(pillRaf);
        pillRaf = 0;
      }
      if (!pillDragging) return;
      pillDragging = false;
      pillEl.classList.remove('is-dragging');
      try { pillEl.releasePointerCapture(ev.pointerId); } catch { /* ignore */ }
      const nextLeft = Math.max(12, Math.min(window.innerWidth - pillW - 12, pillBaseLeft + pillDx));
      const nextTop = Math.max(12, Math.min(window.innerHeight - pillH - 58, pillBaseTop + pillDy));
      pillEl.style.left = `${Math.round(nextLeft)}px`;
      pillEl.style.top = `${Math.round(nextTop)}px`;
      pillEl.style.right = 'auto';
      pillEl.style.bottom = 'auto';
      pillEl.style.transform = '';
      window.setTimeout(() => { pillSuppressClick = false; }, 120);
    };

    pillEl.addEventListener('pointerup', endPillDrag);
    pillEl.addEventListener('pointercancel', endPillDrag);
    pillEl.addEventListener('pointerenter', schedulePillDim);
    schedulePillDim();

    keepAliveWebApps.set(key, record);

    fsBtn?.addEventListener('click', () => {
      void toggleBrowserFullscreen(document.documentElement).then(syncShellFs);
    });
    overlay.querySelector('[data-shell-act="minimize"]')?.addEventListener('click', () => {
      overlay.style.display = 'none';
      this.patchBgAppChip();
      this.showToast(`${title} 已切入后台播放，点顶栏胶囊随时秒回`);
    });
    overlay.querySelector('[data-shell-act="close"]')?.addEventListener('click', () => {
      this.destroyKeepAliveWebApp(key);
      this.patchBgAppChip();
    });
  }

  private async quickLaunchPhoneApp(app: LaunchableApp): Promise<void> {
    // 趁点击手势未过期先进入全屏，拉起独立副屏/投屏后直接满屏展示
    void enterBrowserFullscreen(document.documentElement);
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
    pushRecentNavDest(destination);
    // 趁点击手势未过期先进入全屏，拉起导航投屏后直接满屏展示
    void enterBrowserFullscreen(document.documentElement);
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
    setModalOpenState(true);

    let chosenProvider = this.navShortcuts.provider;
    overlay.querySelectorAll<HTMLButtonElement>('[data-nav-prov]').forEach((b) => {
      b.addEventListener('click', () => {
        chosenProvider = (b.dataset.navProv as NavShortcuts['provider']) || 'auto';
        overlay.querySelectorAll<HTMLButtonElement>('[data-nav-prov]').forEach((x) =>
          x.classList.toggle('active', x.dataset.navProv === chosenProvider)
        );
      });
    });

    const close = () => {
      setModalOpenState(false);
      closeOverlayAnimated(overlay);
    };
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
      this.patchNavShortcutsDom();
      this.showToast('常用导航地址已保存');
    });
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
    const secStatus = info?.pinRequired ? '已开启 6 位访问安全码' : '本地直连';
    const fixedUrlLine = info?.fixedUrl
      ? `<p><strong>固定网址：</strong><code>${escapeHtml(info.fixedUrl)}</code>（务必带 http://，收藏后不再变）</p>`
      : '';
    const ipFallbackLine = info?.ips?.length
      ? `<p><strong>当前地址：</strong><code>http://${escapeHtml(info.ips[0])}:${info.port}</code></p>`
      : '';
    overlay.innerHTML = `
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${escapeHtml(info?.version || WEB_APP_VERSION)}</div>
            <div class="cos-modal-sub">全程本地直连，不上传云端</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          ${fixedUrlLine}
          ${ipFallbackLine}
          <p><strong>连接保护：</strong>${escapeHtml(secStatus)}</p>
          <p><strong>安全提示：</strong>行车期间请勿操作屏幕，请由副驾或驻车时使用。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    setModalOpenState(true);
    const close = () => {
      setModalOpenState(false);
      closeOverlayAnimated(overlay);
    };
    overlay.querySelector('#aboutCloseBtn')?.addEventListener('click', close);
    overlay.querySelector('#aboutOkBtn')?.addEventListener('click', close);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close();
    });
  }

  private showToast(msg: string): void {
    const isWarn = /失败|请输入|无效|请先|未检测/.test(msg);
    const isOk = /已保存|已安装|已关闭|已切换|已停靠|已进入|已退出/.test(msg);
    showGlobalToast(msg, isWarn ? 'warn' : isOk ? 'success' : 'info', 2300);
  }

  private async handleQuickAudioRouteToggle(): Promise<void> {
    const { route, blocked } = await carAudioBridge.toggleRoute();
    const info = this.opts.getInfo();
    if (route === 'car') {
      if (blocked) {
        this.showToast('已切到车机出声，请再轻点屏幕以解锁浏览器音频');
      } else if (info?.platform !== 'ios' && !this.isProReady() && info?.casting && !info?.virtualMode) {
        this.showToast('已切到车机出声（如手机同时发声，可开启副屏能力或改走蓝牙）');
      } else {
        this.showToast('已切换：车机出声');
      }
    } else {
      this.showToast('已切换：手机 / 车载蓝牙输出');
    }
  }

  private patchThemeChip(): void {
    const activeTheme = getActiveWebTheme();
    const ico = document.getElementById('themeToggleIco');
    const txt = document.getElementById('themeToggleTxt');
    if (ico) {
      ico.innerHTML =
        activeTheme === 'pixel3d'
          ? jyIcon('portal', 16)
          : activeTheme === 'frost'
            ? jyIcon('sparkle', 16)
            : activeTheme === 'light'
              ? jyIcon('sun', 16)
              : activeTheme === 'amoled'
                ? jyIcon('amoled', 16)
                : jyIcon('moon', 16);
    }
    if (txt) txt.textContent = getWebThemeLabel(activeTheme);
    const moodBtn = document.getElementById('pixel3dMoodBtn');
    if (moodBtn) {
      moodBtn.style.display = activeTheme === 'pixel3d' ? 'inline-flex' : 'none';
      const mood = loadPixel3dMood();
      const mIco = document.getElementById('pixel3dMoodIco');
      const mTxt = document.getElementById('pixel3dMoodTxt');
      if (mIco) mIco.innerHTML = jyIcon(mood === 'day' ? 'sun' : 'moon', 15);
      if (mTxt) mTxt.textContent = mood === 'day' ? '昼境' : '夜境';
    }
  }

  private patchWallpaperChip(): void {
    const cfg = this.opts.getConfig();
    const btn = document.getElementById('wallpaperBtn');
    const txt = document.getElementById('wallpaperBtnTxt');
    const wpText = isInteractiveOverlayActive(cfg.interactiveOverlay)
      ? `壁纸 · ${INTERACTIVE_OVERLAY_PRESETS.find((p) => p.id === cfg.interactiveOverlay)?.shortName || '特效'}`
      : '壁纸';
    if (btn) btn.classList.toggle('active-chip', cfg.wallpaper !== 'none' || cfg.interactiveOverlay !== 'none');
    if (txt) txt.textContent = wpText;
  }

  private patchAudioRouteButtons(): void {
    const route = carAudioBridge.getRoute();
    const isCar = route === 'car';
    const vinylBtn = document.getElementById('portalVinylAudioBtn');
    if (vinylBtn) {
      vinylBtn.classList.toggle('is-car', isCar);
      vinylBtn.innerHTML = `${jyIcon(isCar ? 'volUp' : 'volMute', 14)}<span>${isCar ? '车机声' : '手机·蓝牙'}</span>`;
    }
    const castBtn = document.getElementById('portalCastAudioBtn');
    if (castBtn) {
      castBtn.classList.toggle('is-car', isCar);
      castBtn.innerHTML = jyIcon(isCar ? 'volUp' : 'volMute', 15);
      castBtn.title = isCar ? '当前：车机出声（点击切回手机/蓝牙）' : '当前：手机/蓝牙（点击切到车机出声）';
    }
  }

  private patchBgAppChip(): void {
    const slot = document.getElementById('bgAppChipSlot');
    if (!slot) return;
    const runningBgApp = Array.from(keepAliveWebApps.values()).pop() || null;
    if (!runningBgApp) {
      slot.innerHTML = '';
      return;
    }
    slot.innerHTML = `
      <div class="cos-chip cos-bg-app-chip" id="bgAppChip">
        <button class="bg-app-resume" id="bgAppResumeBtn" title="回到后台运行中的应用">${jyIcon('music', 15)}<span>${escapeHtml(truncate(runningBgApp.title, 8))} · 后台</span></button>
        <button class="bg-app-stop" id="bgAppStopBtn" title="停止后台播放" aria-label="停止后台播放">✕</button>
      </div>
    `;
    slot.querySelector('#bgAppResumeBtn')?.addEventListener('click', () => {
      const latest = Array.from(keepAliveWebApps.values()).pop();
      if (latest) this.openEmbeddedWebShell(latest.key, latest.title, latest.url);
    });
    slot.querySelector('#bgAppStopBtn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const latest = Array.from(keepAliveWebApps.values()).pop();
      if (latest) {
        this.destroyKeepAliveWebApp(latest.key);
        this.patchBgAppChip();
        this.showToast(`已停止后台应用：${latest.title}`);
      }
    });
  }

  private patchNavShortcutsDom(): void {
    const homeSmall = document.querySelector('#portalNavHomeBtn small');
    if (homeSmall) homeSmall.textContent = this.navShortcuts.home ? truncate(this.navShortcuts.home, 10) : '点此设置家的地址';
    const workSmall = document.querySelector('#portalNavWorkBtn small');
    if (workSmall) workSmall.textContent = this.navShortcuts.work ? truncate(this.navShortcuts.work, 10) : '点此设置公司地址';
  }

  /**
   * 零闪烁局部增量刷新（避免 WS status 推送全量重建 DOM 导致动效打断与滚动重置）
   */
  patchStatus(): void {
    const androidAppsReady = this.isAndroidAppsReady();
    const proReady = this.isProReady();
    const carLinkReady = this.isCarLinkSupported();
    if (
      this.renderedAndroidReady !== androidAppsReady ||
      this.renderedProReady !== proReady ||
      this.renderedCarLinkReady !== carLinkReady ||
      !document.getElementById('dockStatusDot')
    ) {
      this.render();
      return;
    }

    this.ensureProDataIfReady();
    const info = this.opts.getInfo();
    const wsOk = this.opts.isWsConnected();
    const isLive = Boolean(info?.casting);
    const isCarLink = Boolean(info?.carLinkActive);
    const isAnyLive = isLive || isCarLink;
    const dotClass = !wsOk ? 'dot' : isAnyLive ? 'dot live' : 'dot on';

    const dockDot = document.getElementById('dockStatusDot');
    const dockTxt = document.getElementById('dockStatusTxt');
    const dockCastBtn = document.getElementById('dockCastBtn');
    const dockCarLinkBtn = document.getElementById('dockCarLinkBtn');
    if (dockDot) dockDot.className = dotClass;
    if (dockTxt) dockTxt.textContent = isCarLink ? '互联' : isLive ? 'LIVE' : wsOk ? '在线' : '离线';
    if (dockCastBtn) dockCastBtn.classList.toggle('live-ring', isLive);
    if (dockCarLinkBtn) dockCarLinkBtn.classList.toggle('live-ring', isCarLink);

    const fluidPill = document.getElementById('fluidCloudPill');
    const fluidDot = document.getElementById('fluidStatusDot');
    const fluidHost = document.getElementById('fluidHostTxt');
    const fluidCta = document.getElementById('fluidCtaTxt');
    if (fluidPill) fluidPill.classList.toggle('live', isAnyLive);
    if (fluidDot) fluidDot.className = dotClass;
    if (fluidHost) {
      const suffix = isCarLink ? '互联中' : isLive ? '投屏中' : '已连接';
      fluidHost.textContent = info
        ? `${info.deviceName} · ${suffix}`
        : wsOk
          ? '已连接'
          : '等待连接';
    }
    if (fluidCta) {
      fluidCta.style.display = isAnyLive ? 'inline-flex' : 'none';
      fluidCta.textContent = isCarLink ? '互联 →' : 'LIVE →';
    }

    const clHero = document.getElementById('portalCarLinkHero');
    const clPill = document.getElementById('portalCarLinkHeroPill');
    const clSub = document.getElementById('portalCarLinkHeroSub');
    const clBtn = document.getElementById('portalCarLinkHeroBtn');
    const clSource = info?.carLinkSourceName || '原厂手车互联';
    if (clHero) clHero.classList.toggle('active', isCarLink);
    if (clPill) {
      clPill.classList.toggle('live', isCarLink);
      clPill.textContent = isCarLink ? '互联中' : clSource;
    }
    if (clSub) {
      clSub.textContent = isCarLink
        ? `${clSource} 运行中，点击立即回到车联画面`
        : '直连手机原厂车联，全屏操控导航与车机应用';
    }
    if (clBtn) clBtn.textContent = isCarLink ? '回到画面' : '进入互联';

    const castCard = document.getElementById('portalCastMiniCard');
    const castTitle = document.getElementById('portalCastMiniTitle');
    const castStop = document.getElementById('portalStopVirtualBtn');
    if (castCard) {
      castCard.style.display = isLive ? 'flex' : 'none';
      castCard.classList.toggle('live', isLive);
    }
    if (castTitle && isLive) castTitle.textContent = `LIVE · ${info?.sourceName || '投屏运行中'}`;
    if (castStop) castStop.style.display = info?.virtualMode && proReady ? 'inline-flex' : 'none';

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
    if (heroEl && heroEl.textContent !== nowStr) heroEl.innerHTML = formatClockHtml(nowStr);
  }

  destroy(): void {
    this.stopTimers();
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.unsubStore.forEach((fn) => fn());
    this.unsubStore = [];
    window.removeEventListener('pointerdown', this.onUserActivityBound);
    window.removeEventListener('keydown', this.onUserActivityBound);
    window.removeEventListener('resize', this.onResizeSliderBound);
    this.fluidLottie?.destroy();
    this.fluidLottie = null;
    this.vinylWaveLottie?.destroy();
    this.vinylWaveLottie = null;
    this.wallpaperDock.closeAll(false);
    this.closeWallpaperClockScreen(false);
    this.unsubDockDrag?.();
    this.unsubDockDrag = null;
    this.unsubFs?.();
    // 故意保留 keepAliveWebApps 后台运行，离开座舱也不中断背景音乐
    document.getElementById('portalLaunchingOverlay')?.remove();
    document.getElementById('portalNavModal')?.remove();
    document.getElementById('portalAddExtModal')?.remove();
  }
}

const VALID_WIDGET_ICONS = new Set<JiyueIconName>([
  'globe', 'code', 'puzzle', 'film', 'disc', 'music', 'musicDouble', 'musicWave', 'radio', 'folder', 'compass', 'car', 'sparkle'
]);

function px3dPopHtml(iconId: 'carlink' | 'vinyl' | 'compass' | 'split' | 'cast' | 'cinema' | 'clock' | 'hifi', extraClass = ''): string {
  return `<span class="px3d-pop-wrap ${extraClass}" aria-hidden="true"><span class="px3d-pop-shadow"></span><img class="px3d-pop-img" src="/assets/pixel3d/icon-3d-${iconId}.webp" alt="" loading="lazy" decoding="async" /></span>`;
}

function resolveWidgetIcon(raw: string | undefined, fallback: JiyueIconName): JiyueIconName {
  if (raw && VALID_WIDGET_ICONS.has(raw as JiyueIconName)) {
    return raw as JiyueIconName;
  }
  return fallback;
}

function formatNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatClockHtml(timeStr: string): string {
  const [hh = '00', mm = '00'] = timeStr.split(':');
  return `<span class="flux-seg">${escapeHtml(hh)}</span><span class="flux-colon" aria-hidden="true">:</span><span class="flux-seg">${escapeHtml(mm)}</span>`;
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
