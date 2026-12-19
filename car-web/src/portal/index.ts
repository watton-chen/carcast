import type { HostInfo, LaunchableApp, NowPlayingInfo, PortalConfig, PortalWidget } from '../types';
import { appendPinQuery, authFetch, WEB_APP_VERSION } from '../utils/auth';
import { getVisibleWidgets } from '../utils/config';
import type { CarCastWsClient } from '../utils/wsClient';
import {
  loadLaunchMode,
  loadNavShortcuts,
  loadPinnedApps,
  saveLaunchMode,
  saveNavShortcuts,
  savePinnedApps,
  sortAndFilterPhoneApps,
  type LaunchMode,
  type NavShortcuts,
  type PhoneAppFilter
} from './carApps';

export interface PortalViewOptions {
  container: HTMLElement;
  ws: CarCastWsClient;
  getConfig: () => PortalConfig;
  getInfo: () => HostInfo | null;
  isWsConnected: () => boolean;
  navigate: (path: string) => void;
}

type StageTab = 'featured' | 'phone' | 'web';

const BRAND_WING_SVG = `<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`;

const ARROW_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>`;

export class PortalView {
  private readonly opts: PortalViewOptions;
  private clockTimer: number | null = null;
  private nowPlayingTimer: number | null = null;
  private toastTimer: number | null = null;

  private localTheme: 'dark' | 'light' | 'amoled' | null = null;
  private stageTab: StageTab = 'featured';
  private phoneFilter: PhoneAppFilter = 'car';
  private phoneQuery = '';
  private pinnedPkgs: Set<string> = loadPinnedApps();
  private launchMode: LaunchMode = loadLaunchMode();
  private navShortcuts: NavShortcuts = loadNavShortcuts();

  private phoneApps: LaunchableApp[] = [];
  private phoneAppsLoaded = false;
  private phoneAppsLoading = false;
  private nowPlaying: NowPlayingInfo | null = null;

  constructor(opts: PortalViewOptions) {
    this.opts = opts;
    this.render();
    this.clockTimer = window.setInterval(() => this.updateClock(), 1000);
    this.ensureProDataIfReady();
    this.nowPlayingTimer = window.setInterval(() => void this.pollNowPlaying(), 4500);
  }

  private isProReady(): boolean {
    const info = this.opts.getInfo();
    return Boolean(info?.advancedEnabled && info?.shizukuReady);
  }

  private ensureProDataIfReady(): void {
    if (!this.isProReady()) return;
    if (!this.phoneAppsLoaded && !this.phoneAppsLoading) {
      void this.fetchPhoneApps();
    }
    void this.pollNowPlaying();
  }

  private async fetchPhoneApps(): Promise<void> {
    this.phoneAppsLoading = true;
    try {
      const res = await authFetch('/api/shizuku/apps');
      if (res.ok) {
        this.phoneApps = (await res.json()) as LaunchableApp[];
        this.phoneAppsLoaded = true;
        this.renderStageBodyOnly();
      }
    } catch { /* ignore */ }
    finally {
      this.phoneAppsLoading = false;
    }
  }

  private async pollNowPlaying(): Promise<void> {
    if (!this.isProReady()) return;
    try {
      const res = await authFetch('/api/shizuku/now-playing');
      if (!res.ok) return;
      this.nowPlaying = (await res.json()) as NowPlayingInfo;
      this.updateNowPlayingDom();
    } catch { /* ignore */ }
  }

  private updateNowPlayingDom(): void {
    const titleEl = document.getElementById('portalNpTitle');
    const artistEl = document.getElementById('portalNpArtist');
    const stateEl = document.getElementById('portalNpState');
    const playBtn = document.getElementById('portalNpPlayBtn');
    if (!titleEl || !artistEl || !stateEl || !playBtn) return;

    if (this.nowPlaying?.active && this.nowPlaying.title) {
      titleEl.textContent = this.nowPlaying.title;
      artistEl.textContent = this.nowPlaying.artist || '手机正在播放媒体';
      stateEl.textContent = this.nowPlaying.playing ? '播放中' : '已暂停';
      stateEl.classList.toggle('live', this.nowPlaying.playing);
      playBtn.textContent = this.nowPlaying.playing ? '⏸' : '▶️';
    } else {
      titleEl.textContent = '手机媒体待机中';
      artistEl.textContent = '点下方按钮直接控手机音乐，无需投屏';
      stateEl.textContent = '待机';
      stateEl.classList.remove('live');
      playBtn.textContent = '⏯';
    }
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
    const proReady = this.isProReady();
    if (!proReady && this.stageTab === 'phone') {
      this.stageTab = 'featured';
    }
    this.ensureProDataIfReady();

    const activeTheme = this.localTheme ?? config.theme;
    document.body.classList.toggle('amoled', activeTheme === 'amoled');
    document.body.classList.toggle('light', activeTheme === 'light');

    const root = this.opts.container;
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'cos-shell';

    // ===== 1. 左侧常驻悬浮 Dock（桌面为主，投屏退居增强入口） =====
    const dock = document.createElement('aside');
    dock.className = 'cos-dock';
    const dotClass = !wsOk ? 'dot' : info?.casting ? 'dot live' : 'dot on';
    dock.innerHTML = `
      <div class="dock-clock-wrap">
        ${config.showClock ? `<div class="dock-clock" id="dockClock">${formatNow()}</div>` : ''}
        <div class="dock-pulse"><span class="${dotClass}" id="dockStatusDot"></span><span id="dockStatusTxt">${info?.casting ? 'LIVE' : wsOk ? '在线' : '离线'}</span></div>
      </div>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
          <span class="dock-icon-label">桌面</span>
        </button>
        <button class="dock-icon-btn" id="dockMediaBtn" title="本地影院与音乐">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span class="dock-icon-label">影音</span>
        </button>
        <button class="dock-icon-btn ${info?.casting ? 'live-ring' : ''}" id="dockCastBtn" title="实时投屏（增强功能）">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 1 8 8"/><path d="M2 16a5 5 0 0 1 4 4"/><line x1="2" y1="20" x2="2.01" y2="20"/></svg>
          <span class="dock-icon-label">投屏</span>
        </button>
        <button class="dock-icon-btn" id="dockFsBtn" title="全屏显示">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
          <span class="dock-icon-label">全屏</span>
        </button>
      </div>
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 JY Cast · 帮助与合规">${BRAND_WING_SVG}</button>
    `;
    shell.appendChild(dock);

    // ===== 2. 主工作区 =====
    const main = document.createElement('main');
    main.className = 'cos-main';

    // 2.1 顶部流体云状态栏
    if (config.showStatusBar) {
      const topBar = document.createElement('div');
      topBar.className = 'cos-topbar';
      const hostLabel = info
        ? `${info.deviceName} · ${info.casting ? (info.sourceName || '投屏运行中') : proReady ? '原生车机直达已就绪' : 'JY Cast 座舱在线'}`
        : wsOk
          ? 'JY Cast 宿主机已连接'
          : '正在搜索宿主机...';
      const lanHost = info?.ips?.[0] ? `${info.ips[0]}:${info.port}` : window.location.host;
      const themeLabel = activeTheme === 'light' ? '☀️ 凝光浅色' : activeTheme === 'amoled' ? '🌑 纯黑 AMOLED' : '🌙 光场深色';
      topBar.innerHTML = `
        <div class="cos-fluid-cloud ${info?.casting ? 'live' : ''}" id="fluidCloudPill">
          <span class="fluid-mark">${BRAND_WING_SVG}</span>
          <div class="fluid-text-group">
            <span class="${dotClass}"></span>
            <span>${escapeHtml(hostLabel)}</span>
          </div>
          <span class="fluid-cta">${info?.casting ? '切入投屏 →' : '实时投屏 →'}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${escapeHtml(lanHost)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${themeLabel}</button>
          <div class="cos-chip" id="topDateChip">${formatDateShortCN()}</div>
        </div>
      `;
      main.appendChild(topBar);
    }

    // 2.2 Web-First 双区主框架：左原生控制柱（36%）+ 右车机应用主舞台（64%）
    const cockpit = document.createElement('div');
    cockpit.className = 'cos-cockpit-grid cos-cockpit-webfirst';

    cockpit.appendChild(this.buildLeftPillar(config, info, proReady));
    cockpit.appendChild(this.buildAppStage(config, info, proReady));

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
    dock.querySelector('#dockCastBtn')?.addEventListener('click', () => this.opts.navigate('/cast'));
    dock.querySelector('#dockMediaBtn')?.addEventListener('click', () => this.opts.navigate('/media'));
    dock.querySelector('#dockFsBtn')?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    dock.querySelector('#dockAboutBtn')?.addEventListener('click', () => this.openAboutModal(info));
    main.querySelector('#fluidCloudPill')?.addEventListener('click', () => this.opts.navigate('/cast'));
    main.querySelector('#themeToggleBtn')?.addEventListener('click', () => {
      const order: Array<'dark' | 'light' | 'amoled'> = ['dark', 'light', 'amoled'];
      const next = order[(order.indexOf(activeTheme) + 1) % order.length];
      this.localTheme = next;
      this.render();
    });

    this.renderStageBodyOnly();
    this.updateNowPlayingDom();
  }

  private buildLeftPillar(config: PortalConfig, info: HostInfo | null, proReady: boolean): HTMLElement {
    const col = document.createElement('section');
    col.className = 'cos-left-pillar';

    // 1) Flux 紧凑大时钟 + 宿主信息卡
    const clockCard = document.createElement('div');
    clockCard.className = 'cos-flux-card';
    const hostSub = info
      ? `${info.deviceName} · ${proReady ? 'Shizuku 免投屏直达就绪' : '60fps 纯局域网座舱'}`
      : '请保持车机与宿主机处于同一局域网';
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

    if (proReady) {
      // 2) 高级模式：🧭 一键直达原生导航（高德 / 百度 DeepLink，后台自动开横屏副屏）
      const navCard = document.createElement('div');
      navCard.className = 'cos-nav-card';
      const homeLabel = this.navShortcuts.home ? truncate(this.navShortcuts.home, 10) : '点此设置家的地址';
      const workLabel = this.navShortcuts.work ? truncate(this.navShortcuts.work, 10) : '点此设置公司地址';
      navCard.innerHTML = `
        <div class="pillar-card-head">
          <span class="pillar-card-title">🧭 原生车机导航</span>
          <button class="pillar-ghost-btn" id="portalNavSettingsBtn">⚙ 地址</button>
        </div>
        <div class="nav-quick-grid">
          <button class="nav-shortcut-btn" id="portalNavHomeBtn">
            <span class="nav-ico">🏠</span>
            <span class="nav-meta"><strong>导航回家</strong><small>${escapeHtml(homeLabel)}</small></span>
          </button>
          <button class="nav-shortcut-btn" id="portalNavWorkBtn">
            <span class="nav-ico">🏢</span>
            <span class="nav-meta"><strong>去公司</strong><small>${escapeHtml(workLabel)}</small></span>
          </button>
        </div>
        <div class="nav-search-row">
          <input class="nav-search-input" id="portalNavInput" type="text" placeholder="输入目的地，直接拉起高德/百度横屏导航..." autocomplete="off" />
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

      // 3) 高级模式：🎵 正在播放原生音乐卡（不开投屏直接控手机切歌/音量）
      const npCard = document.createElement('div');
      npCard.className = 'cos-now-card';
      npCard.innerHTML = `
        <div class="pillar-card-head">
          <span class="pillar-card-title">🎵 正在播放（直控手机）</span>
          <span class="card-tag" id="portalNpState">待机</span>
        </div>
        <div class="np-info">
          <div class="np-title" id="portalNpTitle">手机媒体待机中</div>
          <div class="np-artist" id="portalNpArtist">点下方按钮直接控手机音乐，无需投屏</div>
        </div>
        <div class="np-controls">
          <button class="np-btn" data-np-key="VOL_DOWN" title="音量减">🔉</button>
          <button class="np-btn" data-np-key="MEDIA_PREV" title="上一首">⏮</button>
          <button class="np-btn primary" id="portalNpPlayBtn" data-np-key="MEDIA_PLAY_PAUSE" title="播放/暂停">⏯</button>
          <button class="np-btn" data-np-key="MEDIA_NEXT" title="下一首">⏭</button>
          <button class="np-btn" data-np-key="VOL_UP" title="音量加">🔊</button>
        </div>
      `;
      col.appendChild(npCard);

      npCard.querySelectorAll<HTMLButtonElement>('[data-np-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.dataset.npKey;
          if (!code) return;
          this.opts.ws.sendJson({ type: 'control', payload: { t: 'key', code } });
          window.setTimeout(() => void this.pollNowPlaying(), 600);
        });
      });
    } else {
      // 标准模式 / macOS：突出原生 60fps 本地影院与无损音乐台（无需投屏！）
      const cinemaCard = document.createElement('div');
      cinemaCard.className = 'cos-media-hero cos-media-pillar';
      cinemaCard.innerHTML = `
        <div class="card-head">
          <div class="card-icon-squircle" style="background:linear-gradient(145deg,#10b981cc,#05966988);border-color:rgba(167,243,208,0.42);">🎬</div>
          <span class="card-tag">60fps 硬件直解</span>
        </div>
        <div class="media-hero-mid">
          <div class="card-title">本地车机影院 & 音乐台</div>
          <div class="card-sub">HTTP 206 范围流 · 断点续播 · 倍速切换 · 大封面无损连播</div>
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

    // 4) 底部：实时投屏（退居增强功能胶囊）
    const isLive = Boolean(info?.casting);
    const castMini = document.createElement('div');
    castMini.className = `cos-cast-mini-card${isLive ? ' live' : ''}`;
    castMini.innerHTML = `
      <div class="cast-mini-left" id="portalEnterCastArea">
        <span class="cast-mini-ico">📡</span>
        <div class="cast-mini-text">
          <div class="cast-mini-title">${isLive ? `LIVE · ${escapeHtml(info?.sourceName || '投屏运行中')}` : '实时投屏（增强功能）'}</div>
          <div class="cast-mini-sub">${isLive ? '点击立即切入 60fps 投屏画面' : '按需观看手机 / Mac 屏幕并触摸反控'}</div>
        </div>
      </div>
      <div class="cast-mini-actions">
        ${isLive && info?.virtualMode && proReady ? `<button class="cast-mini-stop" id="portalStopVirtualBtn" title="关闭后台虚拟副屏省电">⏹</button>` : ''}
        <button class="cast-mini-go" id="portalEnterCastBtn">${isLive ? '观看' : '进入'} →</button>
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

    return col;
  }

  private buildAppStage(config: PortalConfig, info: HostInfo | null, proReady: boolean): HTMLElement {
    const stage = document.createElement('section');
    stage.className = 'cos-app-stage';

    const dpiVal = info?.virtualDpi || 200;
    stage.innerHTML = `
      <div class="stage-head">
        <div class="stage-tabs" id="portalStageTabs">
          <button class="stage-tab ${this.stageTab === 'featured' ? 'active' : ''}" data-stage-tab="featured">★ 座舱应用中心</button>
          ${proReady ? `<button class="stage-tab ${this.stageTab === 'phone' ? 'active' : ''}" data-stage-tab="phone">📱 手机横屏直达</button>` : ''}
          <button class="stage-tab ${this.stageTab === 'web' ? 'active' : ''}" data-stage-tab="web">🌐 本地与 Web</button>
        </div>
        <div class="stage-head-right" id="portalStageControls">
          ${proReady ? `
            <div class="stage-mode-group" title="手机原生 App 启动模式">
              <button class="stage-mode-btn ${this.launchMode === 'auto' ? 'active' : ''}" data-portal-mode="auto">智能适配</button>
              <button class="stage-mode-btn ${this.launchMode === 'fullscreen' ? 'active' : ''}" data-portal-mode="fullscreen">强制横屏</button>
              <button class="stage-mode-btn ${this.launchMode === 'freeform' ? 'active' : ''}" data-portal-mode="freeform">自由浮窗</button>
            </div>
          ` : `
            <span class="stage-tip-badge">2032×960 原生横屏适配</span>
          `}
        </div>
      </div>

      ${proReady ? `
        <div class="stage-phone-bar" id="portalPhoneBar" style="display:${this.stageTab === 'phone' ? 'flex' : 'none'};">
          <div class="stage-sub-pills">
            <button class="stage-sub-pill ${this.phoneFilter === 'car' ? 'active' : ''}" data-phone-filter="car">🚗 横屏优选</button>
            <button class="stage-sub-pill ${this.phoneFilter === 'nav' ? 'active' : ''}" data-phone-filter="nav">🧭 导航</button>
            <button class="stage-sub-pill ${this.phoneFilter === 'music' ? 'active' : ''}" data-phone-filter="music">🎵 音乐</button>
            <button class="stage-sub-pill ${this.phoneFilter === 'video' ? 'active' : ''}" data-phone-filter="video">🎬 影音</button>
            <button class="stage-sub-pill ${this.phoneFilter === 'all' ? 'active' : ''}" data-phone-filter="all">全部</button>
          </div>
          <div class="stage-phone-right">
            <input class="stage-search-input" id="portalAppSearch" type="search" value="${escapeHtml(this.phoneQuery)}" placeholder="搜索手机 App（★ 可置顶）..." autocomplete="off" />
            <div class="stage-dpi-pills" title="虚拟副屏布局密度">
              <button class="stage-dpi-btn ${dpiVal === 180 ? 'active' : ''}" data-portal-dpi="180">平板180</button>
              <button class="stage-dpi-btn ${dpiVal === 200 ? 'active' : ''}" data-portal-dpi="200">推荐200</button>
              <button class="stage-dpi-btn ${dpiVal === 240 ? 'active' : ''}" data-portal-dpi="240">大字240</button>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="stage-body" id="portalStageBody"></div>
    `;

    // 绑定 Tab 切换
    stage.querySelectorAll<HTMLButtonElement>('[data-stage-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.stageTab as StageTab | undefined;
        if (!t) return;
        this.stageTab = t;
        stage.querySelectorAll<HTMLButtonElement>('[data-stage-tab]').forEach((b) =>
          b.classList.toggle('active', b.dataset.stageTab === this.stageTab)
        );
        const bar = document.getElementById('portalPhoneBar');
        if (bar) bar.style.display = this.stageTab === 'phone' ? 'flex' : 'none';
        this.renderStageBodyOnly();
      });
    });

    stage.querySelectorAll<HTMLButtonElement>('[data-portal-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.portalMode as LaunchMode | undefined;
        if (!m) return;
        this.launchMode = m;
        saveLaunchMode(m);
        stage.querySelectorAll<HTMLButtonElement>('[data-portal-mode]').forEach((b) =>
          b.classList.toggle('active', b.dataset.portalMode === m)
        );
        this.renderStageBodyOnly();
        const tip =
          m === 'auto'
            ? '智能适配：车机/横屏 App 铺满，竖屏 App 自由浮窗'
            : m === 'fullscreen'
              ? '强制横屏：全部强制铺满车机宽屏'
              : '自由浮窗：全部以独立浮窗打开，可与导航同屏';
        this.showToast(tip);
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

  private renderStageBodyOnly(): void {
    const body = document.getElementById('portalStageBody');
    if (!body) return;
    body.innerHTML = '';

    const config = this.opts.getConfig();
    const info = this.opts.getInfo();
    const proReady = this.isProReady();
    const widgets = getVisibleWidgets(config);
    const webWidgets = widgets.filter((w) => w.type !== 'cast' && w.type !== 'media');

    if (this.stageTab === 'phone' && proReady) {
      if (!this.phoneAppsLoaded) {
        body.innerHTML = `<div class="stage-empty">正在读取手机上的车机版与横屏应用...</div>`;
        return;
      }
      const list = sortAndFilterPhoneApps(this.phoneApps, this.phoneFilter, this.phoneQuery, this.pinnedPkgs);
      if (list.length === 0) {
        body.innerHTML = `<div class="stage-empty">未找到匹配应用，可切换「全部」或调整关键词</div>`;
        return;
      }
      const grid = document.createElement('div');
      grid.className = 'cos-app-matrix';
      for (const app of list) {
        grid.appendChild(this.buildPhoneAppTile(app));
      }
      body.appendChild(grid);
      return;
    }

    if (this.stageTab === 'web') {
      const grid = document.createElement('div');
      grid.className = 'cos-web-cards-grid';
      grid.appendChild(
        this.buildNativeWebCard({
          icon: '🎬',
          color: '#10b981',
          tag: '60fps 硬解',
          title: '本地车机影院',
          subtitle: 'MP4 / MKV 断点续播 · 倍速 · 零投屏原生流畅',
          onClick: () => this.opts.navigate('/media?filter=video')
        })
      );
      grid.appendChild(
        this.buildNativeWebCard({
          icon: '🎵',
          color: '#0284c7',
          tag: '无损音乐台',
          title: '本地无损音乐',
          subtitle: 'FLAC / MP3 大封面连播 · 上下切歌盲操',
          onClick: () => this.opts.navigate('/media?filter=audio')
        })
      );
      for (const w of webWidgets) {
        grid.appendChild(this.buildWidgetWebCard(w, info));
      }
      body.appendChild(grid);
      return;
    }

    // ===== 默认「★ 座舱应用中心」：原生本地影音 + 手机车机/横屏直达 + 快捷 Web 应用 =====
    const wrap = document.createElement('div');
    wrap.className = 'stage-featured-wrap';

    // 区块 1：手机横屏直达（高级模式 Shizuku 就绪时优先置顶展示，免投屏一键秒开！）
    if (proReady) {
      const secHeader = document.createElement('div');
      secHeader.className = 'stage-sec-head';
      secHeader.innerHTML = `
        <span>📱 手机原生横屏直达 <small>（点图标后台自动拉起，无需手动开投屏）</small></span>
        <button class="pillar-ghost-btn" id="portalSeeAllPhoneBtn">全部应用 →</button>
      `;
      secHeader.querySelector('#portalSeeAllPhoneBtn')?.addEventListener('click', () => {
        this.stageTab = 'phone';
        this.render();
      });
      wrap.appendChild(secHeader);

      if (!this.phoneAppsLoaded) {
        const loading = document.createElement('div');
        loading.className = 'stage-inline-hint';
        loading.textContent = '正在扫描手机上的车机版 / 横屏优选 App...';
        wrap.appendChild(loading);
      } else {
        const topPhone = sortAndFilterPhoneApps(this.phoneApps, 'car', '', this.pinnedPkgs).slice(0, 10);
        const phoneGrid = document.createElement('div');
        phoneGrid.className = 'cos-app-matrix compact';
        for (const app of topPhone) {
          phoneGrid.appendChild(this.buildPhoneAppTile(app));
        }
        wrap.appendChild(phoneGrid);
      }
    }

    // 区块 2：零投屏原生座舱应用（本地影院 / 无损音乐 / 自定义 HTML / 快捷 Web 应用）
    const webHead = document.createElement('div');
    webHead.className = 'stage-sec-head';
    webHead.innerHTML = `<span>🌐 原生座舱与 Web 应用 <small>（零投屏，浏览器原生 60fps 运行）</small></span>`;
    wrap.appendChild(webHead);

    const webGrid = document.createElement('div');
    webGrid.className = 'cos-web-cards-grid';
    webGrid.appendChild(
      this.buildNativeWebCard({
        icon: '🎬',
        color: '#10b981',
        tag: '60fps 影院',
        title: '本地车机影院',
        subtitle: '断点续播 · 倍速 · MP4/MKV 硬件直解',
        onClick: () => this.opts.navigate('/media?filter=video')
      })
    );
    webGrid.appendChild(
      this.buildNativeWebCard({
        icon: '🎵',
        color: '#0284c7',
        tag: '无损音乐',
        title: '本地音乐台',
        subtitle: '大封面连播 · FLAC / MP3 零延迟直放',
        onClick: () => this.opts.navigate('/media?filter=audio')
      })
    );
    for (const w of webWidgets) {
      webGrid.appendChild(this.buildWidgetWebCard(w, info));
    }
    wrap.appendChild(webGrid);
    body.appendChild(wrap);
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
    star.textContent = pinned ? '★' : '☆';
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
    img.src = appendPinQuery(`/api/shizuku/icon?pkg=${encodeURIComponent(app.packageName)}`);
    img.addEventListener('error', () => {
      img.remove();
      badge.textContent = fallbackText;
    });
    badge.appendChild(img);

    const lbl = document.createElement('span');
    lbl.className = 'portal-app-label';
    lbl.textContent = app.label;

    const willFreeform = this.launchMode === 'freeform' || (this.launchMode === 'auto' && Boolean(app.portraitLocked));
    const tag = document.createElement('span');
    tag.className = `portal-app-tag${app.carEdition ? ' car-ed' : willFreeform ? ' freeform' : ''}`;
    tag.textContent = app.carEdition
      ? '车机/HD'
      : willFreeform
        ? (app.portraitLocked ? '竖屏·浮窗' : '浮窗')
        : (app.categoryLabel || '横屏');

    tile.append(star, badge, lbl, tag);
    tile.addEventListener('click', () => void this.quickLaunchPhoneApp(app));
    return tile;
  }

  private buildNativeWebCard(opts: {
    icon: string;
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
        <div class="card-icon-squircle sm" style="background:linear-gradient(145deg,${escapeHtml(opts.color)}dd,${escapeHtml(opts.color)}66);border-color:rgba(255,255,255,0.28);">${opts.icon}</div>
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
      icon: isCustom ? '🧩' : '🌐',
      color: w.color || '#6b21d9',
      tag,
      tagLive: isCustom && Boolean(info?.customSiteConfigured),
      title: w.title,
      subtitle: w.subtitle || w.url || '在手机/Mac App 中可自定义',
      onClick: () => {
        if (isCustom) {
          if (!info?.customSiteConfigured) {
            this.showToast('请在手机或 Mac 的 JY Cast「页面」中导入本地 HTML / ZIP 站点');
            return;
          }
          const entry = this.opts.getConfig().customSiteEntry || 'index.html';
          this.openEmbeddedWebShell(w.title, appendPinQuery(`/custom/${encodeURI(entry)}`));
        } else if (w.url) {
          window.location.href = w.url;
        }
      }
    });
  }

  private openEmbeddedWebShell(title: string, url: string): void {
    document.getElementById('portalWebShell')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'portalWebShell';
    overlay.className = 'cos-web-shell-overlay';
    overlay.innerHTML = `
      <div class="web-shell-bar">
        <button class="web-shell-back" id="webShellBackBtn">← 返回座舱</button>
        <span class="web-shell-title">${escapeHtml(title)}</span>
        <a class="web-shell-ext" href="${escapeHtml(url)}">独立打开 ↗</a>
      </div>
      <iframe class="web-shell-frame" src="${escapeHtml(url)}" allow="autoplay; fullscreen"></iframe>
    `;
    document.body.appendChild(overlay);
    overlay.querySelector('#webShellBackBtn')?.addEventListener('click', () => overlay.remove());
  }

  private async quickLaunchPhoneApp(app: LaunchableApp): Promise<void> {
    const closeOverlay = this.showLaunchingOverlay(`正在无感拉起 ${app.label}...`, '后台自动开启横屏虚拟副屏并直达应用');
    try {
      const res = await authFetch('/api/shizuku/quick-launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageName: app.packageName,
          activityName: app.activityName,
          mode: this.launchMode,
          portraitLocked: Boolean(app.portraitLocked)
        })
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      closeOverlay();
      if (res.ok && data.ok) {
        this.opts.navigate('/cast');
      } else {
        this.showToast(data.error || `启动 ${app.label} 失败`);
      }
    } catch {
      closeOverlay();
      this.showToast(`启动 ${app.label} 失败，请检查局域网连接`);
    }
  }

  private async triggerNativeNavigation(destination: string): Promise<void> {
    const closeOverlay = this.showLaunchingOverlay(`正在规划前往「${destination}」...`, '自动拉起手机高德 / 百度原生横屏导航');
    try {
      const res = await authFetch('/api/shizuku/navigate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ destination, provider: this.navShortcuts.provider })
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; provider?: string };
      closeOverlay();
      if (res.ok && data.ok) {
        this.opts.navigate('/cast');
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
        <div class="launching-spinner"></div>
        <div class="cos-modal-title">${escapeHtml(title)}</div>
        <div class="cos-modal-sub">${escapeHtml(sub)}</div>
      </div>
    `;
    document.body.appendChild(el);
    return () => el.remove();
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
            <div class="cos-modal-title">🧭 设置常用导航地址</div>
            <div class="cos-modal-sub">保存在本车机浏览器本地，点击「回家 / 去公司」直达高德或百度原生导航</div>
          </div>
          <button class="cast-pop-close" id="navModalCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="nav-modal-form">
          <label class="nav-field">
            <span>🏠 家的地址</span>
            <input class="nav-search-input" id="navHomeInput" type="text" value="${escapeHtml(this.navShortcuts.home)}" placeholder="例如：XX小区东门" />
          </label>
          <label class="nav-field">
            <span>🏢 公司地址</span>
            <input class="nav-search-input" id="navWorkInput" type="text" value="${escapeHtml(this.navShortcuts.work)}" placeholder="例如：XX科技园 A 座" />
          </label>
          <div class="nav-field">
            <span>🗺️ 优先导航引擎</span>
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

    const close = () => overlay.remove();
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

  private openAboutModal(info: HostInfo | null): void {
    document.getElementById('carcastAboutModal')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'carcastAboutModal';
    overlay.className = 'cos-modal-backdrop';
    const secStatus = info?.pinRequired ? '🔒 已开启 6 位局域网访问安全码' : '局域网直连（可在手机/Mac 端开启安全码）';
    overlay.innerHTML = `
      <div class="cos-modal-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title">JY Cast · v${escapeHtml(info?.version || WEB_APP_VERSION)}</div>
            <div class="cos-modal-sub">原生车机级 Web 座舱 · 纯局域网零云端上传</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${escapeHtml(secStatus)}</p>
          <p><strong>座舱理念：</strong>日常高频影音、音乐与快捷导航直接在 Web 主屏完成；投屏与 Shizuku 虚拟副屏作为底层增强按需无感唤起。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及开源许可。</p>
        </div>
        <div class="cos-modal-actions">
          <button class="cos-primary-btn" id="aboutOkBtn" style="height:44px;padding:0 24px;font-size:14px;">关闭</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const close = () => overlay.remove();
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
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.style.display = 'none';
    }, 2400);
  }

  private updateLiveBadgesOnly(): void {
    const info = this.opts.getInfo();
    const wsOk = this.opts.isWsConnected();
    const dot = document.getElementById('dockStatusDot');
    const txt = document.getElementById('dockStatusTxt');
    if (dot) dot.className = !wsOk ? 'dot' : info?.casting ? 'dot live' : 'dot on';
    if (txt) txt.textContent = info?.casting ? 'LIVE' : wsOk ? '在线' : '离线';
  }

  private updateClock(): void {
    const nowStr = formatNow();
    const dockEl = document.getElementById('dockClock');
    if (dockEl) dockEl.textContent = nowStr;
    const heroEl = document.getElementById('heroFluxClock');
    if (heroEl) heroEl.textContent = nowStr;
  }

  destroy(): void {
    if (this.clockTimer !== null) window.clearInterval(this.clockTimer);
    if (this.nowPlayingTimer !== null) window.clearInterval(this.nowPlayingTimer);
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    document.getElementById('portalWebShell')?.remove();
    document.getElementById('portalLaunchingOverlay')?.remove();
    document.getElementById('portalNavModal')?.remove();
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
