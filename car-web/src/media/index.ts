import type { MediaItem, MediaListResponse, MediaRoot } from '../types';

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
      <div class="media-shell">
        <div class="topbar">
          <div class="brand-wrap">
            <button class="btn" id="mediaBackBtn">← 返回主页</button>
            <div class="brand-title">本地影音库</div>
          </div>
          <div class="brand-wrap">
            <button class="btn" id="mediaUpBtn">⬆ 上级目录</button>
            <button class="btn" id="mediaFsBtn">⛶ 全屏播放</button>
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
              <div class="brand-wrap">
                <button class="btn" id="mediaPrevBtn">⏮ 上一首</button>
                <button class="btn" id="mediaNextBtn">⏭ 下一首</button>
              </div>
            </div>
          </div>
        </div>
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
      const res = await fetch('/api/media/roots');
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
    const res = await fetch(`/api/media/list?${q.toString()}`);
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
    this.videoEl.src = `/api/media/stream?${q.toString()}`;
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
