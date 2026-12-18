import type { MediaItem, MediaListResponse, MediaRoot } from '../types';
import { appendPinQuery, authFetch } from '../utils/auth';

export interface MediaViewOptions {
  container: HTMLElement;
  navigate: (path: string) => void;
}

export class MediaView {
  private readonly opts: MediaViewOptions;
  private roots: MediaRoot[] = [];
  private activeRootId = '';
  private currentPath = '';
  private items: MediaItem[] = [];
  private currentPlayingPath = '';
  private videoEl!: HTMLVideoElement;
  private nowTitleEl!: HTMLElement;

  constructor(opts: MediaViewOptions) {
    this.opts = opts;
    this.buildDom();
    this.loadRoots();
  }

  private buildDom(): void {
    this.opts.container.innerHTML = `
      <div class="cos-shell">
        <aside class="cos-dock">
          <div class="dock-clock-wrap">
            <div class="dock-clock" style="font-size:17px;">影音</div>
            <div class="dock-pulse"><span class="dot on"></span><span>60fps</span></div>
          </div>
          <div class="dock-nav">
            <button class="dock-icon-btn" id="mediaBackBtn" title="返回桌面">
              <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
              <span class="dock-icon-label">桌面</span>
            </button>
            <button class="dock-icon-btn" id="mediaUpBtn" title="上级目录">
              <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"/></svg>
              <span class="dock-icon-label">上级</span>
            </button>
            <button class="dock-icon-btn active" id="mediaFsBtn" title="全屏播放">
              <svg class="dock-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>
              <span class="dock-icon-label">全屏</span>
            </button>
          </div>
          <div style="font-size:10px;color:rgba(255,255,255,0.45);letter-spacing:0.6px;">H.264</div>
        </aside>
        <main class="cos-main">
          <div class="cos-topbar">
            <div class="cos-fluid-cloud" style="cursor:default;">
              <div class="fluid-text-group" style="padding-left:6px;">
                <span class="dot on"></span>
                <span>本地影音库 · HTTP 206 硬件直解</span>
              </div>
            </div>
            <div class="cos-top-right">
              <div class="cos-chip">60fps 原画直出</div>
            </div>
          </div>
          <div class="media-body">
            <div class="media-sidebar">
              <div class="media-roots" id="mediaRoots"></div>
              <div class="media-list" id="mediaList"></div>
            </div>
            <div class="media-player-pane">
              <video id="mediaPlayer" controls playsinline></video>
              <div class="media-now-bar">
                <span id="mediaNowTitle">请选择左侧视频或音乐文件</span>
                <div class="cast-hud-group">
                  <button class="btn" id="mediaPrevBtn">⏮ 上一首</button>
                  <button class="btn primary" id="mediaNextBtn">⏭ 下一首</button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    `;

    this.videoEl = document.getElementById('mediaPlayer') as HTMLVideoElement;
    this.nowTitleEl = document.getElementById('mediaNowTitle') as HTMLElement;

    document.getElementById('mediaBackBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    document.getElementById('mediaUpBtn')?.addEventListener('click', () => this.goUp());
    document.getElementById('mediaFsBtn')?.addEventListener('click', () => {
      this.videoEl.requestFullscreen?.().catch(() => {});
    });
    document.getElementById('mediaPrevBtn')?.addEventListener('click', () => this.playRelative(-1));
    document.getElementById('mediaNextBtn')?.addEventListener('click', () => this.playRelative(1));

    this.videoEl.addEventListener('ended', () => this.playRelative(1));

    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('previoustrack', () => this.playRelative(-1));
      navigator.mediaSession.setActionHandler('nexttrack', () => this.playRelative(1));
      navigator.mediaSession.setActionHandler('play', () => this.videoEl.play().catch(() => {}));
      navigator.mediaSession.setActionHandler('pause', () => this.videoEl.pause());
    }
  }

  private async loadRoots(): Promise<void> {
    try {
      const res = await authFetch('/api/media/roots');
      this.roots = (await res.json()) as MediaRoot[];
      this.renderRoots();
      if (this.roots.length > 0) {
        this.activeRootId = this.roots[0].id;
        this.currentPath = '';
        await this.loadList();
      } else {
        document.getElementById('mediaList')!.innerHTML =
          '<div class="media-item">尚未在手机/Mac App 中添加本地影音文件夹</div>';
      }
    } catch {
      document.getElementById('mediaList')!.innerHTML =
        '<div class="media-item">加载目录失败，请确认宿主服务在线</div>';
    }
  }

  private renderRoots(): void {
    const el = document.getElementById('mediaRoots')!;
    el.innerHTML = '';
    for (const r of this.roots) {
      const b = document.createElement('button');
      b.className = 'btn' + (r.id === this.activeRootId ? ' primary' : '');
      b.textContent = `📁 ${r.name}`;
      b.onclick = () => {
        this.activeRootId = r.id;
        this.currentPath = '';
        this.renderRoots();
        this.loadList();
      };
      el.appendChild(b);
    }
  }

  private async loadList(): Promise<void> {
    const q = new URLSearchParams({ rootId: this.activeRootId, path: this.currentPath });
    const res = await authFetch(`/api/media/list?${q.toString()}`);
    const data = (await res.json()) as MediaListResponse;
    this.items = data.items || [];
    this.renderList();
  }

  private renderList(): void {
    const listEl = document.getElementById('mediaList')!;
    listEl.innerHTML = '';
    if (this.items.length === 0) {
      listEl.innerHTML = '<div class="media-item">当前目录为空</div>';
      return;
    }

    for (const item of this.items) {
      const row = document.createElement('div');
      row.className = 'media-item' + (item.path === this.currentPlayingPath ? ' active' : '');
      const icon = item.isDir ? '📁' : item.kind === 'video' ? '🎬' : item.kind === 'audio' ? '🎵' : '📄';
      const sizeStr = item.isDir ? '' : formatSize(item.size);
      row.innerHTML = `<span>${icon} ${escapeHtml(item.name)}</span><span style="color:#94a3b8;font-size:12px">${sizeStr}</span>`;
      row.onclick = () => {
        if (item.isDir) {
          this.currentPath = item.path;
          this.loadList();
        } else if (item.kind === 'video' || item.kind === 'audio') {
          this.playItem(item);
        }
      };
      listEl.appendChild(row);
    }
  }

  private playItem(item: MediaItem): void {
    this.currentPlayingPath = item.path;
    const q = new URLSearchParams({ rootId: this.activeRootId, path: item.path });
    this.videoEl.src = appendPinQuery(`/api/media/stream?${q.toString()}`);
    this.videoEl.play().catch(() => {});
    this.nowTitleEl.textContent = item.name;
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: item.name,
        artist: 'CarCast 本地影音'
      });
    }
    this.renderList();
  }

  private playRelative(delta: number): void {
    const playable = this.items.filter((i) => !i.isDir && (i.kind === 'video' || i.kind === 'audio'));
    if (playable.length === 0) return;
    const idx = playable.findIndex((i) => i.path === this.currentPlayingPath);
    const nextIdx = idx < 0 ? 0 : (idx + delta + playable.length) % playable.length;
    this.playItem(playable[nextIdx]);
  }

  private goUp(): void {
    if (!this.currentPath) return;
    const parts = this.currentPath.split('/').filter(Boolean);
    parts.pop();
    this.currentPath = parts.join('/');
    this.loadList();
  }

  destroy(): void {
    this.videoEl.pause();
    this.videoEl.removeAttribute('src');
    this.videoEl.load();
  }
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB';
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  if (bytes >= 1024) return Math.round(bytes / 1024) + ' KB';
  return bytes + ' B';
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}
