import type { HostInfo, PortalConfig, PortalWidget } from '../types';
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

export class PortalView {
  private clockTimer: number | null = null;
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

    document.body.classList.toggle('amoled', config.theme === 'amoled');

    const root = this.opts.container;
    root.innerHTML = '';

    const shell = document.createElement('div');
    shell.className = 'ios-shell';

    // ===== 左侧 iOS 27 悬浮液态玻璃 Dock =====
    const dock = document.createElement('aside');
    dock.className = 'ios-dock';
    const dotClass = !wsOk ? 'dot' : info?.casting ? 'dot live' : 'dot on';
    dock.innerHTML = `
      <div class="dock-clock-wrap">
        ${config.showClock ? `<div class="dock-clock" id="portalClock">${formatNow()}</div>` : ''}
        <div class="dock-pulse"><span class="${dotClass}"></span><span>${info?.casting ? 'LIVE' : wsOk ? '在线' : '离线'}</span></div>
      </div>
      <div class="dock-nav">
        <button class="dock-icon-btn active" id="dockHomeBtn" title="座舱主页">
          <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>
          <span class="dock-icon-label">主页</span>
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
      <div class="brand-mark-sm" style="width:36px;height:36px;border-radius:12px;">${BRAND_WING_SVG}</div>
    `;
    shell.appendChild(dock);

    // ===== 右侧 iOS 27 主区域 =====
    const main = document.createElement('main');
    main.className = 'ios-main';

    if (config.showStatusBar) {
      const topRow = document.createElement('div');
      topRow.className = 'dynamic-pill-row';
      const hostLabel = info
        ? `${info.deviceName} · ${info.casting ? (info.sourceName || '投屏直播中') : 'CarCast 智联已就绪'}`
        : wsOk
          ? 'CarCast 宿主机已连接'
          : '正在搜索宿主机...';

      topRow.innerHTML = `
        <div class="dynamic-pill">
          <span class="brand-mark-sm">${BRAND_WING_SVG}</span>
          <span class="${dotClass}"></span>
          <span>${escapeHtml(hostLabel)}</span>
        </div>
        <div class="pill-date" id="portalDate">${formatDateCN()}</div>
      `;
      main.appendChild(topRow);
    }

    const grid = document.createElement('div');
    grid.className = 'bento-grid';
    for (const w of widgets) {
      grid.appendChild(this.buildCard(w, info));
    }
    main.appendChild(grid);
    shell.appendChild(main);
    root.appendChild(shell);

    dock.querySelector('#dockCastBtn')?.addEventListener('click', () => this.opts.navigate('/cast'));
    dock.querySelector('#dockMediaBtn')?.addEventListener('click', () => this.opts.navigate('/media'));
    dock.querySelector('#dockFsBtn')?.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
  }

  private buildCard(widget: PortalWidget, info: HostInfo | null): HTMLElement {
    const card = document.createElement('div');
    const isCast = widget.type === 'cast';
    card.className = 'glass-card' + (isCast ? ' hero-cast' : '');

    let tagText = '快捷应用';
    let tagLive = false;
    let iconSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;

    if (isCast) {
      tagText = info?.casting ? '● LIVE 投屏中' : '等待开启投屏';
      tagLive = Boolean(info?.casting);
      iconSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6"/><path d="M2 12a9 9 0 0 1 8 8"/><path d="M2 16a5 5 0 0 1 4 4"/></svg>`;
    } else if (widget.type === 'media') {
      tagText = '60fps 硬解';
      iconSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10 9 16 12 10 15 10 9"/></svg>`;
    } else if (widget.type === 'custom') {
      tagText = info?.customSiteConfigured ? '已挂载站点' : '未配置目录';
      tagLive = Boolean(info?.customSiteConfigured);
      iconSvg = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`;
    }

    const iconBg = isCast
      ? 'background: linear-gradient(145deg, #8b46f7, #6b21d9); border-color: rgba(255,255,255,0.45);'
      : widget.color
        ? `background: linear-gradient(145deg, ${escapeHtml(widget.color)}cc, ${escapeHtml(widget.color)}66);`
        : '';

    card.innerHTML = `
      <div class="card-head">
        <div class="card-icon-squircle" style="${iconBg}">${iconSvg}</div>
        <span class="card-tag ${tagLive ? 'live' : ''}">${escapeHtml(tagText)}</span>
      </div>
      <div class="card-body">
        <div class="card-title">${escapeHtml(widget.title)}</div>
        <div class="card-sub">${escapeHtml(widget.subtitle || widget.url || '')}</div>
      </div>
      ${isCast ? `<div class="hero-watermark">${BRAND_WING_SVG}</div>` : ''}
    `;

    card.onclick = () => {
      if (isCast) {
        this.opts.navigate('/cast');
      } else if (widget.type === 'media') {
        this.opts.navigate('/media');
      } else if (widget.type === 'custom') {
        const entry = this.opts.getConfig().customSiteEntry || 'index.html';
        window.location.href = `/custom/${encodeURI(entry)}`;
      } else if (widget.url) {
        window.location.href = widget.url;
      }
    };

    return card;
  }

  private updateClock(): void {
    const el = document.getElementById('portalClock');
    if (el) el.textContent = formatNow();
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

function formatDateCN(): string {
  const d = new Date();
  const weeks = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${weeks[d.getDay()]}`;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}
