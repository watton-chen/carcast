import type { HostInfo, PortalConfig, PortalWidget } from '../types';
import { getVisibleWidgets } from '../utils/config';

export interface PortalViewOptions {
  container: HTMLElement;
  getConfig: () => PortalConfig;
  getInfo: () => HostInfo | null;
  isWsConnected: () => boolean;
  navigate: (path: string) => void;
}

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
    shell.className = 'portal-shell';

    if (config.showStatusBar) {
      const topbar = document.createElement('div');
      topbar.className = 'topbar';

      const brandWrap = document.createElement('div');
      brandWrap.className = 'brand-wrap';

      const title = document.createElement('div');
      title.className = 'brand-title';
      title.textContent = 'CarCast';
      brandWrap.appendChild(title);

      const statusPill = document.createElement('div');
      statusPill.className = 'pill';
      const dotClass = !wsOk ? 'dot' : info?.casting ? 'dot live' : 'dot on';
      const hostLabel = info
        ? `${info.deviceName} (${info.platform.toUpperCase()}) · ${info.casting ? '投屏进行中' : '服务在线'}`
        : wsOk
          ? '已连接宿主'
          : '正在重连宿主...';
      statusPill.innerHTML = `<span class="${dotClass}"></span><span>${escapeHtml(hostLabel)}</span>`;
      brandWrap.appendChild(statusPill);

      topbar.appendChild(brandWrap);

      const rightWrap = document.createElement('div');
      rightWrap.className = 'brand-wrap';

      const fsBtn = document.createElement('button');
      fsBtn.className = 'btn';
      fsBtn.textContent = '⛶ 全屏';
      fsBtn.onclick = () => {
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen?.().catch(() => {});
        } else {
          document.exitFullscreen?.().catch(() => {});
        }
      };
      rightWrap.appendChild(fsBtn);

      if (config.showClock) {
        const clock = document.createElement('div');
        clock.id = 'portalClock';
        clock.className = 'clock-box';
        clock.textContent = formatNow();
        rightWrap.appendChild(clock);
      }

      topbar.appendChild(rightWrap);
      shell.appendChild(topbar);
    }

    const grid = document.createElement('div');
    grid.className = 'widget-grid';
    for (const w of widgets) {
      grid.appendChild(this.buildCard(w, info));
    }

    shell.appendChild(grid);
    root.appendChild(shell);
  }

  private buildCard(widget: PortalWidget, info: HostInfo | null): HTMLElement {
    const card = document.createElement('div');
    card.className = 'widget-card';
    card.style.borderLeftColor = widget.color || '#38bdf8';

    let tagText = '快捷入口';
    let tagLive = false;
    if (widget.type === 'cast') {
      tagText = info?.casting ? 'LIVE 投屏中' : '等待推流';
      tagLive = Boolean(info?.casting);
    } else if (widget.type === 'media') {
      tagText = '60fps 硬解';
    } else if (widget.type === 'custom') {
      tagText = info?.customSiteConfigured ? '已挂载' : '未配置目录';
      tagLive = Boolean(info?.customSiteConfigured);
    }

    card.innerHTML = `
      <div class="widget-head">
        <div class="widget-title">${escapeHtml(widget.title)}</div>
        <span class="widget-tag ${tagLive ? 'live' : ''}">${escapeHtml(tagText)}</span>
      </div>
      <div class="widget-sub">${escapeHtml(widget.subtitle || widget.url || '')}</div>
    `;

    card.onclick = () => {
      if (widget.type === 'cast') {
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

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}
