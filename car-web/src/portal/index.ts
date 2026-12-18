import type { HostInfo, PortalConfig, PortalWidget } from '../types';
import { WEB_APP_VERSION } from '../utils/auth';
import { getVisibleWidgets } from '../utils/config';

export interface PortalViewOptions {
  container: HTMLElement;
  getConfig: () => PortalConfig;
  getInfo: () => HostInfo | null;
  isWsConnected: () => boolean;
  navigate: (path: string) => void;
}

const BRAND_WING_SVG = `<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/>
  <path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/>
  <path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/>
  <circle cx="512" cy="456" r="28" fill="#FFFFFF"/>
</svg>`;

const ARROW_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>`;

export class PortalView {
  private clockTimer: number | null = null;
  private localTheme: 'dark' | 'light' | 'amoled' | null = null;
  private readonly opts: PortalViewOptions;

  constructor(opts: PortalViewOptions) {
    this.opts = opts;
    this.render();
    this.clockTimer = window.setInterval(() => this.updateClock(), 1000);
  }

  render(): void {
    const config = this.opts.getConfig();
    const info = this.opts.getInfo();
    const wsOk = this.opts.isWsConnected();
    const widgets = getVisibleWidgets(config);
    const activeTheme = this.localTheme ?? config.theme;

    document.body.classList.toggle('amoled', activeTheme === 'amoled');
    document.body.classList.toggle('light', activeTheme === 'light');

    const root = this.opts.container;
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'cos-shell';

    // ===== 1. 左侧 ColorOS 17 悬浮凝光 Dock =====
    const dock = document.createElement('aside');
    dock.className = 'cos-dock';
    const dotClass = !wsOk ? 'dot' : info?.casting ? 'dot live' : 'dot on';
    dock.innerHTML = `
      <div class="dock-clock-wrap">
        ${config.showClock ? `<div class="dock-clock" id="dockClock">${formatNow()}</div>` : ''}
        <div class="dock-pulse"><span class="${dotClass}"></span><span>${info?.casting ? 'LIVE' : wsOk ? '在线' : '离线'}</span></div>
      </div>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
          <span class="dock-icon-label">桌面</span>
        </button>
        <button class="dock-icon-btn" id="dockCastBtn" title="实时投屏">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 1 8 8"/><path d="M2 16a5 5 0 0 1 4 4"/><line x1="2" y1="20" x2="2.01" y2="20"/></svg>
          <span class="dock-icon-label">投屏</span>
        </button>
        <button class="dock-icon-btn" id="dockMediaBtn" title="本地影音">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>
          <span class="dock-icon-label">影音</span>
        </button>
        <button class="dock-icon-btn" id="dockFsBtn" title="全屏显示">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
          <span class="dock-icon-label">全屏</span>
        </button>
      </div>
      <button class="dock-brand-badge" id="dockAboutBtn" title="关于 CarCast · 帮助与合规">${BRAND_WING_SVG}</button>
    `;
    shell.appendChild(dock);

    // ===== 2. 右侧 ColorOS 17 主工作区 =====
    const main = document.createElement('main');
    main.className = 'cos-main';

    // 2.1 顶部流体云状态栏
    if (config.showStatusBar) {
      const topBar = document.createElement('div');
      topBar.className = 'cos-topbar';
      const hostLabel = info
        ? `${info.deviceName} · ${info.casting ? (info.sourceName || '正在实时投屏') : 'CarCast 智联已就绪'}`
        : wsOk
          ? 'CarCast 宿主机已连接'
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
          <span class="fluid-cta">${info?.casting ? '立即观看 →' : '打开投屏 →'}</span>
        </div>
        <div class="cos-top-right">
          <div class="cos-chip"><span>${escapeHtml(lanHost)}</span></div>
          <button class="cos-chip cos-chip-btn" id="themeToggleBtn">${themeLabel}</button>
          <div class="cos-chip" id="topDateChip">${formatDateShortCN()}</div>
        </div>
      `;
      main.appendChild(topBar);
    }

    // 2.2 核心三区满格座舱网格（左主舞台 + 右上影音 + 右下快捷应用）
    const castWidget = widgets.find((w) => w.type === 'cast') || {
      id: 'cast',
      type: 'cast' as const,
      title: '实时投屏',
      subtitle: '低延迟硬解音画同步 · 独立副屏 / 主屏镜像 · 触摸反控',
      enabled: true,
      order: 0
    };
    const mediaWidget = widgets.find((w) => w.type === 'media');
    const secondaryWidgets = widgets.filter((w) => w.type !== 'cast' && w.type !== 'media');

    const cockpit = document.createElement('div');
    cockpit.className = 'cos-cockpit-grid';

    // 左主舞台
    cockpit.appendChild(this.buildHeroStage(castWidget, info, config.showClock));

    // 右功能舱
    const rightStack = document.createElement('div');
    rightStack.className = 'cos-right-stack';

    if (mediaWidget) {
      rightStack.appendChild(this.buildMediaHeroCard(mediaWidget));
    } else if (secondaryWidgets.length > 0) {
      // 如果用户隐藏了影音卡片，把第一张次级卡片提升到右上大卡位，避免留空
      const promoted = secondaryWidgets.shift()!;
      rightStack.appendChild(this.buildMiniCard(promoted, info));
    }

    const miniGrid = document.createElement('div');
    miniGrid.className = 'cos-mini-grid';
    const count = secondaryWidgets.length;
    const layoutAttr = count <= 1 ? '1' : count === 2 ? '2' : count <= 4 ? '4' : 'many';
    miniGrid.setAttribute('data-layout', layoutAttr);

    if (secondaryWidgets.length === 0) {
      const emptyCard = document.createElement('div');
      emptyCard.className = 'cos-mini-card';
      emptyCard.innerHTML = `
        <div class="card-head">
          <div class="card-icon-squircle">✨</div>
          <span class="card-tag">自定义扩展</span>
        </div>
        <div class="mini-card-foot">
          <div>
            <div class="card-title">自定义快捷卡片</div>
            <div class="card-sub">可在手机 CarCast App「页面」中随时添加快捷网址或 HTML 站点</div>
          </div>
        </div>
      `;
      miniGrid.appendChild(emptyCard);
    } else {
      for (const w of secondaryWidgets) {
        miniGrid.appendChild(this.buildMiniCard(w, info));
      }
    }

    rightStack.appendChild(miniGrid);
    cockpit.appendChild(rightStack);
    main.appendChild(cockpit);
    shell.appendChild(main);
    root.appendChild(shell);

    // 事件绑定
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
  }

  private buildHeroStage(widget: PortalWidget, info: HostInfo | null, showClock: boolean): HTMLElement {
    const isLive = Boolean(info?.casting);
    const stage = document.createElement('section');
    stage.className = 'cos-hero-stage' + (isLive ? ' live' : '');

    const statusText = isLive
      ? `LIVE 投屏中 · ${info?.sourceName || '实时画面'}`
      : '待机就绪 · 60fps H.264 硬件管线';
    const hostLine = info
      ? `${info.deviceName} · ${info.controlEnabled ? '触摸反控已就绪' : '反控待授权'}`
      : '请保持车机与手机处于同一热点或局域网';

    stage.innerHTML = `
      <div class="hero-top-row">
        <span class="cos-badge ${isLive ? 'live' : ''}">
          <span class="dot ${isLive ? 'live' : 'on'}"></span>
          <span>${escapeHtml(statusText)}</span>
        </span>
        <div class="hero-specs">
          <span class="spec-pill">H.264 硬解</span>
          <span class="spec-pill">零缓冲反控</span>
        </div>
      </div>

      <div class="hero-center">
        <div class="hero-flux-clock-wrap">
          ${showClock ? `<div class="hero-flux-time" id="heroFluxClock">${formatNow()}</div>` : ''}
          <div class="hero-flux-date" id="heroFluxDate">${formatDateLongCN()}</div>
          <div class="hero-flux-host">${escapeHtml(hostLine)}</div>
        </div>
        <div class="hero-orb">
          <div class="hero-orb-ring r1"></div>
          <div class="hero-orb-ring r2"></div>
          <div class="hero-orb-core">${BRAND_WING_SVG}</div>
        </div>
      </div>

      <div class="hero-bottom-bar">
        <div>
          <div class="hero-title">${escapeHtml(widget.title)}</div>
          <div class="hero-sub">${escapeHtml(widget.subtitle || '低延迟音画同步 · 独立副屏 / 主屏镜像 · 触摸精准反控')}</div>
        </div>
        <button class="cos-primary-btn" id="heroEnterCastBtn">
          <span>${isLive ? '进入直播画面' : '进入实时投屏'}</span>
          <span>→</span>
        </button>
      </div>
    `;

    stage.onclick = () => this.opts.navigate('/cast');
    return stage;
  }

  private buildMediaHeroCard(widget: PortalWidget): HTMLElement {
    const card = document.createElement('section');
    card.className = 'cos-media-hero';
    const mediaSvg = `<svg width="25" height="25" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15 10 9"/></svg>`;

    card.innerHTML = `
      <div class="card-head">
        <div class="card-icon-squircle" style="background:linear-gradient(145deg,#10b981cc,#05966988);border-color:rgba(167,243,208,0.42);">
          ${mediaSvg}
        </div>
        <span class="card-tag">60fps 硬件直解</span>
      </div>

      <div class="media-hero-mid">
        <div class="card-title">${escapeHtml(widget.title)}</div>
        <div class="card-sub">${escapeHtml(widget.subtitle || 'HTTP 206 范围流 · 手机与 Mac 本地高清影片、无损音乐秒开播放')}</div>
      </div>

      <div class="media-hero-foot">
        <div class="hero-specs">
          <span class="spec-pill">MP4 / MKV</span>
          <span class="spec-pill">无损音乐</span>
        </div>
        <span class="cos-soft-btn">打开影音库 →</span>
      </div>
    `;

    card.onclick = () => this.opts.navigate('/media');
    return card;
  }

  private buildMiniCard(widget: PortalWidget, info: HostInfo | null): HTMLElement {
    const card = document.createElement('div');
    card.className = 'cos-mini-card';

    let tagText = '快捷应用';
    let tagLive = false;
    let iconSvg = `<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;

    if (widget.type === 'custom') {
      tagText = info?.customSiteConfigured ? '已挂载站点' : '本地 HTML';
      tagLive = Boolean(info?.customSiteConfigured);
      iconSvg = `<svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`;
    }

    const accent = widget.color || '#6b21d9';
    const iconBg = `background:linear-gradient(145deg,${escapeHtml(accent)}d8,${escapeHtml(accent)}68);border-color:rgba(255,255,255,0.28);`;

    card.innerHTML = `
      <div class="card-head">
        <div class="card-icon-squircle" style="${iconBg}">${iconSvg}</div>
        <span class="card-tag ${tagLive ? 'live' : ''}">${escapeHtml(tagText)}</span>
      </div>
      <div class="mini-card-foot">
        <div style="min-width:0;">
          <div class="card-title">${escapeHtml(widget.title)}</div>
          <div class="card-sub">${escapeHtml(widget.subtitle || widget.url || '')}</div>
        </div>
        <span class="mini-arrow">${ARROW_SVG}</span>
      </div>
    `;

    card.onclick = () => {
      if (widget.type === 'custom') {
        const entry = this.opts.getConfig().customSiteEntry || 'index.html';
        window.location.href = `/custom/${encodeURI(entry)}`;
      } else if (widget.url) {
        window.location.href = widget.url;
      }
    };
    return card;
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
            <div class="cos-modal-title">CarCast 智联座舱 · v${escapeHtml(info?.version || WEB_APP_VERSION)}</div>
            <div class="cos-modal-sub">ColorOS 17 光场座舱 · 纯局域网零云端上传</div>
          </div>
          <button class="cast-pop-close" id="aboutCloseBtn" aria-label="关闭">✕</button>
        </div>
        <div class="cos-modal-body">
          <p><strong>连接安全：</strong>${escapeHtml(secStatus)}</p>
          <p><strong>操控技巧：</strong>投屏页的紫色悬浮球支持<strong>全屏自由拖动并自动吸附四边</strong>；点击画面反控时面板自动收起不挡屏。</p>
          <p><strong>行车安全须知：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控或观看视频，请仅在安全驻车或由副驾/后排操作。</p>
          <p><strong>隐私与开源声明：</strong>本软件零云端服务器、零第三方统计 SDK，遵循《隐私政策》《用户服务协议》及 WebRTC / Vite / Ktor / Shizuku 开源许可。</p>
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

  private updateClock(): void {
    const nowStr = formatNow();
    const dockEl = document.getElementById('dockClock');
    if (dockEl) dockEl.textContent = nowStr;
    const heroEl = document.getElementById('heroFluxClock');
    if (heroEl) heroEl.textContent = nowStr;
  }

  destroy(): void {
    if (this.clockTimer !== null) {
      window.clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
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

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}
