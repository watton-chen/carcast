import type { MediaItem, MediaListResponse, MediaRoot } from '../types';
import { appendPinQuery, authFetch } from '../utils/auth';
import { bindDockDragSnap } from '../utils/dockPosition';
import { isFullscreenActive, onFullscreenChange, toggleBrowserFullscreen } from '../utils/fullscreen';
import { jyIcon } from '../utils/icons';
import { showGlobalToast } from '../utils/toast';

export interface MediaViewOptions {
  container: HTMLElement;
  navigate: (path: string) => void;
  initialFilter?: 'all' | 'video' | 'audio';
}

const PROGRESS_KEY = 'jycast_media_pos_v1';
const SPEED_LEVELS = [1, 1.25, 1.5, 2];

export class MediaView {
  private readonly opts: MediaViewOptions;
  private roots: MediaRoot[] = [];
  private activeRootId = '';
  private currentPath = '';
  private items: MediaItem[] = [];
  private filter: 'all' | 'video' | 'audio';
  private currentItem: MediaItem | null = null;
  private speedIdx = 0;
  private singleLoop = false;
  private lastSavedAt = 0;

  private videoEl!: HTMLVideoElement;
  private audioStageEl!: HTMLElement;
  private audioTitleEl!: HTMLElement;
  private audioMetaEl!: HTMLElement;
  private audioDiscEl!: HTMLElement;
  private nowTitleEl!: HTMLElement;
  private playToggleBtn!: HTMLButtonElement;
  private speedBtn!: HTMLButtonElement;
  private loopBtn!: HTMLButtonElement;
  private sidebarToggleBtn!: HTMLButtonElement;
  private mediaBodyEl!: HTMLElement;
  private gestureFlashEl!: HTMLElement;
  private sidebarCollapsed = false;
  private gestureFlashTimer: number | null = null;
  private lastTapTs = 0;
  private lastTapZone: 'left' | 'center' | 'right' | null = null;
  private singleTapTimer: number | null = null;
  private unsubFs: (() => void) | null = null;
  private unsubDockDrag: (() => void) | null = null;
  private readonly handleKeyDownBound = (ev: KeyboardEvent) => {
    const tag = (ev.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (!this.currentItem) return;
    if (ev.code === 'Space') {
      ev.preventDefault();
      this.togglePlayPauseWithFlash();
    } else if (ev.code === 'ArrowLeft') {
      ev.preventDefault();
      this.seekRelative(-10, 'left');
    } else if (ev.code === 'ArrowRight') {
      ev.preventDefault();
      this.seekRelative(10, 'right');
    }
  };

  constructor(opts: MediaViewOptions) {
    this.opts = opts;
    this.filter = opts.initialFilter ?? 'all';
    this.buildDom();
    this.loadRoots();
  }

  private buildDom(): void {
    this.opts.container.innerHTML = `
      <div class="cos-shell">
        <aside class="cos-dock" id="mediaDock">
          <button class="dock-brand-badge" id="mediaBrandHomeBtn" title="返回桌面">
            <svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none"><path d="M352 308 Q512 214 672 308" stroke="#fff" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M424 374 Q512 318 600 374" stroke="#fff" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M216 446 L434 446 L512 586 L590 446 L808 446 L732 544 L626 544 L512 746 L398 544 L292 544 Z" fill="#fff"/><circle cx="512" cy="456" r="28" fill="#fff"/></svg>
          </button>
          <span class="dock-sep" aria-hidden="true"></span>
          <div class="dock-nav">
            <button class="dock-icon-btn" id="mediaBackBtn" title="返回桌面">
              ${jyIcon('portal', 21, 'dock-icon-svg')}
              <span class="dock-icon-label">桌面</span>
            </button>
            <button class="dock-icon-btn" id="mediaUpBtn" title="上级目录">
              ${jyIcon('chevronUp', 21, 'dock-icon-svg')}
              <span class="dock-icon-label">上级</span>
            </button>
            <button class="dock-icon-btn" id="mediaFsBtn" title="全屏播放">
              ${jyIcon('fullscreen', 21, 'dock-icon-svg')}
              <span class="dock-icon-label">全屏</span>
            </button>
          </div>
          <span class="dock-sep" aria-hidden="true"></span>
          <div class="dock-clock-wrap">
            <div class="dock-pulse"><span class="dot on"></span><span>影音</span></div>
          </div>
        </aside>
        <main class="cos-main">
          <div class="cos-topbar">
            <div class="cos-fluid-cloud" style="cursor:default;">
              <div class="fluid-text-group" style="padding-left:4px;">
                <span class="dot on"></span>
                <span>本地影音</span>
              </div>
            </div>
            <div class="cos-top-right">
              <button class="stage-sub-pill" id="mediaToggleSidebarBtn" type="button" title="收起或展开片单">收起片单</button>
              <div class="media-filter-pills" id="mediaFilterPills">
                <button class="stage-sub-pill ${this.filter === 'all' ? 'active' : ''}" data-mfilter="all">全部</button>
                <button class="stage-sub-pill ${this.filter === 'video' ? 'active' : ''}" data-mfilter="video">${jyIcon('film', 15)}<span>电影</span></button>
                <button class="stage-sub-pill ${this.filter === 'audio' ? 'active' : ''}" data-mfilter="audio">${jyIcon('music', 15)}<span>音乐</span></button>
              </div>
            </div>
          </div>
          <div class="media-body" id="mediaBody">
            <div class="media-sidebar">
              <div class="media-roots" id="mediaRoots"></div>
              <div class="media-list" id="mediaList"></div>
            </div>
            <div class="media-player-pane">
              <div class="media-stage-box">
                <video id="mediaPlayer" controls playsinline></video>
                <div class="media-empty-stage" id="mediaEmptyStage">
                  <div class="media-empty-halo" aria-hidden="true">${jyIcon('film', 34)}</div>
                  <div class="media-empty-title">极越影院 · 原画直放</div>
                  <div class="media-empty-sub">选择影片或无损音乐，双击左右快退 / 快进 10 秒</div>
                </div>
                <div class="media-gesture-layer" id="mediaGestureLayer" aria-hidden="true"></div>
                <div class="media-gesture-flash" id="mediaGestureFlash" aria-hidden="true"></div>
                <div class="media-audio-stage" id="mediaAudioStage" style="display:none;">
                  <div class="media-disc" id="mediaDisc">
                    <div class="media-disc-core">${jyIcon('music', 34)}</div>
                  </div>
                  <div class="media-audio-title" id="mediaAudioTitle">无损音乐台</div>
                  <div class="media-audio-meta" id="mediaAudioMeta">本地局域网无损原声直出</div>
                </div>
              </div>
              <div class="media-now-bar">
                <span class="media-now-title" id="mediaNowTitle">请选择左侧电影或无损音乐</span>
                <div class="media-controls-bar">
                  <button class="btn jy-btn-inline" id="mediaSeekBackBtn" title="快退 15 秒">${jyIcon('rewind', 16)}<span>15s</span></button>
                  <button class="btn jy-btn-inline" id="mediaPrevBtn" title="上一曲">${jyIcon('prev', 18)}</button>
                  <button class="btn primary jy-btn-inline" id="mediaPlayToggleBtn" title="播放/暂停">${jyIcon('playPause', 18)}</button>
                  <button class="btn jy-btn-inline" id="mediaNextBtn" title="下一曲">${jyIcon('next', 18)}</button>
                  <button class="btn jy-btn-inline" id="mediaSeekFwdBtn" title="快进 15 秒"><span>15s</span>${jyIcon('forward', 16)}</button>
                  <button class="btn" id="mediaSpeedBtn" title="切换倍速">1.0x</button>
                  <button class="btn jy-btn-inline" id="mediaLoopBtn" title="切换循环模式">${jyIcon('repeatAll', 16)}<span>连播</span></button>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    `;

    this.videoEl = document.getElementById('mediaPlayer') as HTMLVideoElement;
    this.audioStageEl = document.getElementById('mediaAudioStage') as HTMLElement;
    this.audioTitleEl = document.getElementById('mediaAudioTitle') as HTMLElement;
    this.audioMetaEl = document.getElementById('mediaAudioMeta') as HTMLElement;
    this.audioDiscEl = document.getElementById('mediaDisc') as HTMLElement;
    this.nowTitleEl = document.getElementById('mediaNowTitle') as HTMLElement;
    this.playToggleBtn = document.getElementById('mediaPlayToggleBtn') as HTMLButtonElement;
    this.speedBtn = document.getElementById('mediaSpeedBtn') as HTMLButtonElement;
    this.loopBtn = document.getElementById('mediaLoopBtn') as HTMLButtonElement;
    this.sidebarToggleBtn = document.getElementById('mediaToggleSidebarBtn') as HTMLButtonElement;
    this.mediaBodyEl = document.getElementById('mediaBody') as HTMLElement;
    this.gestureFlashEl = document.getElementById('mediaGestureFlash') as HTMLElement;

    this.sidebarToggleBtn.addEventListener('click', () => {
      this.sidebarCollapsed = !this.sidebarCollapsed;
      this.mediaBodyEl.classList.toggle('sidebar-collapsed', this.sidebarCollapsed);
      this.sidebarToggleBtn.textContent = this.sidebarCollapsed ? '展开片单' : '收起片单';
      this.sidebarToggleBtn.classList.toggle('active', this.sidebarCollapsed);
    });

    const gestureLayer = document.getElementById('mediaGestureLayer');
    gestureLayer?.addEventListener('click', (ev) => {
      if (!this.currentItem || this.currentItem.kind !== 'video') return;
      const rect = gestureLayer.getBoundingClientRect();
      if (rect.width <= 0) return;
      const relX = (ev.clientX - rect.left) / rect.width;
      const zone: 'left' | 'center' | 'right' = relX < 0.34 ? 'left' : relX > 0.66 ? 'right' : 'center';
      const now = performance.now();
      if (zone !== 'center' && this.lastTapZone === zone && now - this.lastTapTs < 340) {
        if (this.singleTapTimer !== null) {
          window.clearTimeout(this.singleTapTimer);
          this.singleTapTimer = null;
        }
        this.lastTapTs = 0;
        this.lastTapZone = null;
        this.seekRelative(zone === 'left' ? -10 : 10, zone);
        return;
      }
      this.lastTapTs = now;
      this.lastTapZone = zone;
      if (this.singleTapTimer !== null) window.clearTimeout(this.singleTapTimer);
      this.singleTapTimer = window.setTimeout(() => {
        this.singleTapTimer = null;
        this.togglePlayPauseWithFlash();
      }, zone === 'center' ? 40 : 260);
    });
    window.addEventListener('keydown', this.handleKeyDownBound);

    document.getElementById('mediaBrandHomeBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    document.getElementById('mediaBackBtn')?.addEventListener('click', () => this.opts.navigate('/portal'));
    const mediaDock = document.getElementById('mediaDock');
    if (mediaDock) {
      this.unsubDockDrag = bindDockDragSnap(mediaDock);
    }
    document.getElementById('mediaUpBtn')?.addEventListener('click', () => this.goUp());
    const fsBtn = document.getElementById('mediaFsBtn');
    const syncMediaFs = () => {
      if (!fsBtn) return;
      const active = isFullscreenActive();
      fsBtn.classList.toggle('active', active);
      const lbl = fsBtn.querySelector('.dock-icon-label');
      if (lbl) lbl.textContent = active ? '退出' : '全屏';
    };
    this.unsubFs = onFullscreenChange(syncMediaFs);
    syncMediaFs();
    fsBtn?.addEventListener('click', () => {
      const target = this.currentItem?.kind === 'video' ? this.videoEl : document.documentElement;
      void toggleBrowserFullscreen(target).then(syncMediaFs);
    });
    document.getElementById('mediaPrevBtn')?.addEventListener('click', () => this.playRelative(-1));
    document.getElementById('mediaNextBtn')?.addEventListener('click', () => this.playRelative(1));
    document.getElementById('mediaSeekBackBtn')?.addEventListener('click', () => {
      this.seekRelative(-15, 'left');
    });
    document.getElementById('mediaSeekFwdBtn')?.addEventListener('click', () => {
      this.seekRelative(15, 'right');
    });
    this.playToggleBtn.addEventListener('click', () => {
      this.togglePlayPauseWithFlash();
    });
    this.speedBtn.addEventListener('click', () => {
      this.speedIdx = (this.speedIdx + 1) % SPEED_LEVELS.length;
      const rate = SPEED_LEVELS[this.speedIdx];
      this.videoEl.playbackRate = rate;
      const label = `${rate.toFixed(rate % 1 === 0 ? 1 : 2)}x`;
      this.speedBtn.textContent = label;
      showGlobalToast(`播放倍速：${label}`, 'info', 1600);
    });
    this.loopBtn.addEventListener('click', () => {
      this.singleLoop = !this.singleLoop;
      this.videoEl.loop = this.singleLoop;
      this.loopBtn.innerHTML = this.singleLoop
        ? `${jyIcon('repeatOne', 16)}<span>单曲</span>`
        : `${jyIcon('repeatAll', 16)}<span>连播</span>`;
      showGlobalToast(this.singleLoop ? '已切换为单曲循环' : '已切换为列表连播', 'info', 1600);
    });

    document.querySelectorAll<HTMLButtonElement>('[data-mfilter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.mfilter as 'all' | 'video' | 'audio' | undefined;
        if (!next) return;
        this.filter = next;
        document.querySelectorAll<HTMLButtonElement>('[data-mfilter]').forEach((b) =>
          b.classList.toggle('active', b.dataset.mfilter === next)
        );
        this.renderList();
      });
    });

    this.videoEl.addEventListener('play', () => {
      this.playToggleBtn.innerHTML = jyIcon('pause', 18);
      this.audioDiscEl.classList.add('spinning');
    });
    this.videoEl.addEventListener('pause', () => {
      this.playToggleBtn.innerHTML = jyIcon('play', 18);
      this.audioDiscEl.classList.remove('spinning');
      this.saveCurrentProgress(true);
    });
    this.videoEl.addEventListener('timeupdate', () => this.saveCurrentProgress(false));
    this.videoEl.addEventListener('ended', () => {
      this.clearCurrentProgress();
      if (!this.singleLoop) this.playRelative(1);
    });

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
          '<div class="media-item">尚未在手机 JY Cast 的「座舱 → 本地影音库」添加电影或音乐文件夹</div>';
      }
    } catch {
      document.getElementById('mediaList')!.innerHTML =
        '<div class="media-item">加载目录失败，请确认手机端 JY Cast 服务已开启</div>';
    }
  }

  private renderRoots(): void {
    const el = document.getElementById('mediaRoots')!;
    el.innerHTML = '';
    for (const r of this.roots) {
      const b = document.createElement('button');
      b.className = 'btn jy-btn-inline' + (r.id === this.activeRootId ? ' primary' : '');
      b.innerHTML = `${jyIcon('folder', 15)}<span>${escapeHtml(r.name)}</span>`;
      b.onclick = () => {
        this.activeRootId = r.id;
        this.currentPath = '';
        this.renderRoots();
        void this.loadList();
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

  private getVisibleItems(): MediaItem[] {
    if (this.filter === 'all') return this.items;
    return this.items.filter((i) => i.isDir || i.kind === this.filter);
  }

  private renderList(): void {
    const listEl = document.getElementById('mediaList')!;
    listEl.innerHTML = '';
    const visible = this.getVisibleItems();
    if (visible.length === 0) {
      listEl.innerHTML = '<div class="media-item">当前目录暂无匹配文件，可切换上方筛选或进入子文件夹</div>';
      return;
    }

    const posMap = loadProgressMap();
    for (const item of visible) {
      const row = document.createElement('div');
      const isActive = this.currentItem?.path === item.path;
      row.className = 'media-item' + (isActive ? ' active' : '');
      const icon = item.isDir
        ? jyIcon('folder', 16)
        : item.kind === 'video'
          ? jyIcon('film', 16)
          : item.kind === 'audio'
            ? jyIcon('music', 16)
            : jyIcon('code', 16);
      const savedSec = posMap[this.progressKeyFor(item.path)];
      const resumeBadge = !item.isDir && savedSec && savedSec > 10 ? ` · 续播 ${formatClock(savedSec)}` : '';
      const sizeStr = item.isDir ? '' : formatSize(item.size) + resumeBadge;
      row.innerHTML = `<span class="media-row-name">${icon}<span>${escapeHtml(item.name)}</span></span><span class="media-row-meta">${escapeHtml(sizeStr)}</span>`;
      row.onclick = () => {
        if (item.isDir) {
          this.currentPath = item.path;
          void this.loadList();
        } else if (item.kind === 'video' || item.kind === 'audio') {
          this.playItem(item);
        }
      };
      listEl.appendChild(row);
    }
  }

  private playItem(item: MediaItem): void {
    this.saveCurrentProgress(true);
    this.currentItem = item;
    const emptyStage = document.getElementById('mediaEmptyStage');
    if (emptyStage) emptyStage.style.display = 'none';
    const isAudio = item.kind === 'audio';
    this.audioStageEl.style.display = isAudio ? 'flex' : 'none';
    if (isAudio) {
      const ext = item.name.includes('.') ? item.name.split('.').pop()!.toUpperCase() : 'AUDIO';
      this.audioTitleEl.textContent = item.name.replace(/\.[^.]+$/, '');
      this.audioMetaEl.textContent = `${ext} · ${formatSize(item.size)} · 本地无损直出`;
    }

    const q = new URLSearchParams({ rootId: this.activeRootId, path: item.path });
    this.videoEl.src = appendPinQuery(`/api/media/stream?${q.toString()}`);
    this.videoEl.playbackRate = SPEED_LEVELS[this.speedIdx];
    this.videoEl.loop = this.singleLoop;

    const saved = loadProgressMap()[this.progressKeyFor(item.path)];
    if (saved && saved > 8 && item.kind === 'video') {
      const onLoaded = () => {
        if (Number.isFinite(this.videoEl.duration) && saved < this.videoEl.duration - 10) {
          this.videoEl.currentTime = saved;
          showGlobalToast(`已从 ${formatClock(saved)} 断点续播`, 'success', 2200);
        }
        this.videoEl.removeEventListener('loadedmetadata', onLoaded);
      };
      this.videoEl.addEventListener('loadedmetadata', onLoaded);
    }

    this.videoEl.play().catch(() => {});
    this.nowTitleEl.textContent = item.name;
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: item.name,
        artist: isAudio ? 'JY Cast 无损音乐台' : 'JY Cast 本地车机影院'
      });
    }
    this.renderList();
  }

  private playRelative(delta: number): void {
    const playable = this.getVisibleItems().filter((i) => !i.isDir && (i.kind === 'video' || i.kind === 'audio'));
    if (playable.length === 0) return;
    const idx = playable.findIndex((i) => i.path === this.currentItem?.path);
    const nextIdx = idx < 0 ? 0 : (idx + delta + playable.length) % playable.length;
    this.playItem(playable[nextIdx]);
  }

  private goUp(): void {
    if (!this.currentPath) return;
    const parts = this.currentPath.split('/').filter(Boolean);
    parts.pop();
    this.currentPath = parts.join('/');
    void this.loadList();
  }

  private progressKeyFor(path: string): string {
    return `${this.activeRootId}:${path}`;
  }

  private saveCurrentProgress(force: boolean): void {
    if (!this.currentItem || this.currentItem.kind !== 'video') return;
    const now = performance.now();
    if (!force && now - this.lastSavedAt < 3000) return;
    const t = this.videoEl.currentTime || 0;
    const dur = this.videoEl.duration || 0;
    if (t < 8 || (dur > 0 && t / dur > 0.96)) return;
    this.lastSavedAt = now;
    const map = loadProgressMap();
    map[this.progressKeyFor(this.currentItem.path)] = Math.floor(t);
    saveProgressMap(map);
  }

  private clearCurrentProgress(): void {
    if (!this.currentItem) return;
    const map = loadProgressMap();
    delete map[this.progressKeyFor(this.currentItem.path)];
    saveProgressMap(map);
  }

  private togglePlayPauseWithFlash(): void {
    if (this.videoEl.paused) {
      this.videoEl.play().catch(() => {});
      this.flashGesture('继续播放', 'center');
    } else {
      this.videoEl.pause();
      this.flashGesture('已暂停', 'center');
    }
  }

  private seekRelative(deltaSec: number, side: 'left' | 'right'): void {
    const dur = Number.isFinite(this.videoEl.duration) ? this.videoEl.duration : Infinity;
    const next = Math.max(0, Math.min(dur, (this.videoEl.currentTime || 0) + deltaSec));
    this.videoEl.currentTime = next;
    this.flashGesture(deltaSec > 0 ? `+${deltaSec}s` : `${deltaSec}s`, side);
  }

  private flashGesture(label: string, pos: 'left' | 'center' | 'right'): void {
    if (!this.gestureFlashEl) return;
    this.gestureFlashEl.textContent = label;
    this.gestureFlashEl.dataset.pos = pos;
    this.gestureFlashEl.classList.add('show');
    if (this.gestureFlashTimer !== null) window.clearTimeout(this.gestureFlashTimer);
    this.gestureFlashTimer = window.setTimeout(() => {
      this.gestureFlashEl.classList.remove('show');
      this.gestureFlashTimer = null;
    }, 680);
  }

  destroy(): void {
    window.removeEventListener('keydown', this.handleKeyDownBound);
    if (this.gestureFlashTimer !== null) window.clearTimeout(this.gestureFlashTimer);
    if (this.singleTapTimer !== null) window.clearTimeout(this.singleTapTimer);
    this.saveCurrentProgress(true);
    this.unsubDockDrag?.();
    this.unsubDockDrag = null;
    this.unsubFs?.();
    this.videoEl.pause();
    this.videoEl.removeAttribute('src');
    this.videoEl.load();
  }
}

function loadProgressMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) return JSON.parse(raw) as Record<string, number>;
  } catch { /* ignore */ }
  return {};
}

function saveProgressMap(map: Record<string, number>): void {
  try {
    const entries = Object.entries(map).slice(-60);
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch { /* ignore */ }
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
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
