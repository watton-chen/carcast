import { isAmbientOverlay, isStandaloneSceneOverlay } from '../store/cockpitStore';
import type { NowPlayingInfo, PortalConfig, WallpaperAlbumItem } from '../types';
import { isFullscreenActive, onFullscreenChange, toggleBrowserFullscreen } from './fullscreen';
import { jyIcon } from './icons';
import { closeOverlayAnimated } from './motion';
import { safeLocalStorage } from './storage';
import { getActiveWebTheme } from './theme';
import {
  CAR_COLOR_OPTIONS,
  CAR_MODEL_OPTIONS,
  getInteractiveOverlayMeta,
  interactiveWallpaperManager,
  isInteractiveOverlayActive,
  MUSIC_PALETTE_OPTIONS,
  MUSIC_STYLE_OPTIONS,
  WEATHER_MODE_OPTIONS
} from './interactiveWallpaper';
import {
  buildWallpaperBackgroundCss,
  buildWallpaperPhotoUrl,
  CLOCK_DRIFT_OFFSETS,
  getWallpaperAlbum,
  isGifWallpaperItem,
  isVideoWallpaperItem,
  setInteractiveFullscreenStage,
  setWallpaperVideoPausedForOverlay
} from './wallpaper';

export type PhotoFrameLayout = 'gallery' | 'full' | 'pure' | 'aod';
export type PhotoFrameFit = 'smart' | 'cover';
export type PhotoFrameBrightness = 'normal' | 'soft' | 'dim';
export type PhotoFrameIntervalSec = 15 | 30 | 60 | 300;
export type PhotoFrameIdleMin = 0 | 1 | 3 | 5;

export interface PhotoFramePrefs {
  layout: PhotoFrameLayout;
  fit: PhotoFrameFit;
  intervalSec: PhotoFrameIntervalSec;
  brightness: PhotoFrameBrightness;
  idleAutoEnterMin: PhotoFrameIdleMin;
  autoDimAfter3Min: boolean;
}

const PREFS_KEY = 'jycast_photo_frame_prefs_v1';

export const DEFAULT_PHOTO_FRAME_PREFS: PhotoFramePrefs = {
  layout: 'gallery',
  fit: 'smart',
  intervalSec: 30,
  brightness: 'soft',
  idleAutoEnterMin: 0,
  autoDimAfter3Min: true
};

export const PHOTO_FRAME_LAYOUTS: ReadonlyArray<{ id: PhotoFrameLayout; label: string; desc: string }> = [
  { id: 'gallery', label: '画廊双屏', desc: '左时钟 + 右无裁切相框（超宽屏首选）' },
  { id: 'full', label: '沉浸满屏', desc: '高清大图跨屏淡入淡出 + 底部微光时钟' },
  { id: 'pure', label: '极简纯图', desc: '零遮挡纯赏照片 + 右下角精致小时钟' },
  { id: 'aod', label: '极暗 OLED', desc: '纯黑 LTPO 省电息屏 + 防烧屏漂移画窗' }
];

export const PHOTO_FRAME_INTERVALS: ReadonlyArray<{ sec: PhotoFrameIntervalSec; label: string }> = [
  { sec: 15, label: '15秒' },
  { sec: 30, label: '30秒' },
  { sec: 60, label: '1分钟' },
  { sec: 300, label: '5分钟' }
];

export const PHOTO_FRAME_IDLE_OPTIONS: ReadonlyArray<{ min: PhotoFrameIdleMin; label: string }> = [
  { min: 0, label: '关闭' },
  { min: 1, label: '1 分钟' },
  { min: 3, label: '3 分钟' },
  { min: 5, label: '5 分钟' }
];

export function loadPhotoFramePrefs(): PhotoFramePrefs {
  try {
    const raw = safeLocalStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PHOTO_FRAME_PREFS };
    const parsed = JSON.parse(raw) as Partial<PhotoFramePrefs>;
    const layout: PhotoFrameLayout =
      parsed.layout === 'gallery' || parsed.layout === 'full' || parsed.layout === 'pure' || parsed.layout === 'aod'
        ? parsed.layout
        : DEFAULT_PHOTO_FRAME_PREFS.layout;
    const fit: PhotoFrameFit = parsed.fit === 'cover' ? 'cover' : 'smart';
    const intervalSec: PhotoFrameIntervalSec =
      parsed.intervalSec === 15 || parsed.intervalSec === 30 || parsed.intervalSec === 60 || parsed.intervalSec === 300
        ? parsed.intervalSec
        : DEFAULT_PHOTO_FRAME_PREFS.intervalSec;
    const brightness: PhotoFrameBrightness =
      parsed.brightness === 'normal' || parsed.brightness === 'soft' || parsed.brightness === 'dim'
        ? parsed.brightness
        : DEFAULT_PHOTO_FRAME_PREFS.brightness;
    const idleAutoEnterMin: PhotoFrameIdleMin =
      parsed.idleAutoEnterMin === 0 || parsed.idleAutoEnterMin === 1 || parsed.idleAutoEnterMin === 3 || parsed.idleAutoEnterMin === 5
        ? parsed.idleAutoEnterMin
        : DEFAULT_PHOTO_FRAME_PREFS.idleAutoEnterMin;
    return {
      layout,
      fit,
      intervalSec,
      brightness,
      idleAutoEnterMin,
      autoDimAfter3Min: typeof parsed.autoDimAfter3Min === 'boolean' ? parsed.autoDimAfter3Min : true
    };
  } catch {
    return { ...DEFAULT_PHOTO_FRAME_PREFS };
  }
}

export function savePhotoFramePrefs(next: PhotoFramePrefs): void {
  safeLocalStorage.setItem(PREFS_KEY, JSON.stringify(next));
}

export function getLayoutLabel(layout: PhotoFrameLayout): string {
  return PHOTO_FRAME_LAYOUTS.find((x) => x.id === layout)?.label || '画廊双屏';
}

export function getIntervalLabel(sec: PhotoFrameIntervalSec): string {
  return PHOTO_FRAME_INTERVALS.find((x) => x.sec === sec)?.label || '30秒';
}

export function nextPhotoIndex(current: number, total: number, step: number): number {
  if (total <= 0) return 0;
  return ((current + step) % total + total) % total;
}

export type PhotoFrameMediaKey = 'MEDIA_PREV' | 'MEDIA_PLAY_PAUSE' | 'MEDIA_NEXT' | 'VOL_DOWN' | 'VOL_UP';

export interface PhotoFrameLaunchOptions {
  getConfig: () => PortalConfig;
  getNowPlaying?: () => NowPlayingInfo | null;
  onMediaCommand?: (code: PhotoFrameMediaKey) => void;
  onSyncActivePhoto?: (photoId: string) => void;
  onClosed?: () => void;
}

/**
 * 车机专用「息屏相框」全屏组件：
 * - 支持 4 种版式（画廊双屏 / 沉浸满屏 / 极简纯图 / 极暗 OLED）
 * - 支持竖图智能无裁切 + 柔光模糊氛围衬底
 * - 双图层 GPU Crossfade 淡入淡出切图，零闪烁
 * - 左右滑动切图 / 单击呼出控制胶囊 / 双击或按退出返回座舱
 * - LTPO OLED 每分钟离散防烧屏漂移 + 3 分钟自动深暗省电
 */
export class PhotoFrameController {
  private readonly opts: PhotoFrameLaunchOptions;
  private overlay: HTMLElement | null = null;
  private prefs: PhotoFramePrefs = loadPhotoFramePrefs();
  private album: WallpaperAlbumItem[] = [];
  private cursor = 0;
  private activeSlot: 'a' | 'b' = 'a';
  private paused = false;
  private controlsVisible = false;
  private lastMinute = '';
  private driftIdx = 0;

  private clockTimer: number | null = null;
  private slideTimer: number | null = null;
  private dimTimer: number | null = null;
  private controlsTimer: number | null = null;
  private hintTimer: number | null = null;
  private offFs: (() => void) | null = null;
  private lastTapTs = 0;

  private readonly onKeyDownBound = (ev: KeyboardEvent) => {
    if (!this.overlay) return;
    if (ev.key === 'Escape') {
      this.close(true);
    } else if (ev.key === 'ArrowRight') {
      this.stepPhoto(1);
    } else if (ev.key === 'ArrowLeft') {
      this.stepPhoto(-1);
    } else if (ev.key === ' ') {
      ev.preventDefault();
      this.togglePause();
    }
  };

  constructor(opts: PhotoFrameLaunchOptions) {
    this.opts = opts;
  }

  isOpen(): boolean {
    return Boolean(this.overlay && document.body.contains(this.overlay));
  }

  getPrefs(): PhotoFramePrefs {
    return { ...this.prefs };
  }

  updatePrefs(patch: Partial<PhotoFramePrefs>): PhotoFramePrefs {
    this.prefs = { ...this.prefs, ...patch };
    savePhotoFramePrefs(this.prefs);
    if (this.overlay) {
      this.applyVisualState();
      this.restartSlideTimer();
      this.restartDimTimer();
      this.syncControlLabels();
    }
    return this.getPrefs();
  }

  open(): void {
    this.close(false);
    this.prefs = loadPhotoFramePrefs();
    this.album = [...getWallpaperAlbum()];
    const cfg = this.opts.getConfig();
    const initialIdx = this.album.findIndex((i) => i.id === cfg.activeWallpaperId);
    this.cursor = initialIdx >= 0 ? initialIdx : 0;
    this.paused = false;
    this.activeSlot = 'a';
    this.controlsVisible = false;
    this.driftIdx = 0;
    this.lastMinute = formatClockNow();

    const overlayId = cfg.interactiveOverlay;
    const isScene = isStandaloneSceneOverlay(overlayId);
    const isHtmlScene = overlayId === 'html';
    const isCarScene = overlayId === 'car';
    const hasAmbient = isAmbientOverlay(overlayId);

    const overlay = document.createElement('div');
    overlay.id = 'portalPhotoFrame';
    overlay.className = isHtmlScene
      ? 'pf-overlay is-scene is-scene-html'
      : isCarScene
        ? 'pf-overlay is-scene is-scene-car'
        : hasAmbient
          ? 'pf-overlay has-ambient-overlay'
          : 'pf-overlay';

    const quickHintText = isHtmlScene
      ? 'HTML 活壁纸互动模式 · 右上角可全屏或退出 · 双击时钟返回座舱'
      : isCarScene
        ? '极越 3D 赏车 · 拖屏旋转 · 轻触时钟唤出控制栏 · 双击时钟返回座舱'
        : hasAmbient
          ? `${getInteractiveOverlayMeta(overlayId)?.name || '氛围叠层'} · 底部控制栏可切图调版式 · 双击时钟返回座舱`
          : '轻触唤出控制 · 左右滑动切图 · 双击返回座舱';

    overlay.innerHTML = `
      <!-- 底层相册/相框视觉层（z-index: 90，叠层特效层位于 z-index: 93，UI 控制层位于 z-index: 96） -->
      <div class="pf-backdrop-wrap" id="pfBackdropWrap">
        <div class="pf-ambient-layer">
          <div class="pf-ambient-slot active" id="pfAmbA"></div>
          <div class="pf-ambient-slot" id="pfAmbB"></div>
        </div>
        <div class="pf-stage-full" id="pfStageFull">
          <div class="pf-photo-slot active" id="pfFullA"><img class="pf-img" alt="" decoding="async" /><video class="pf-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
          <div class="pf-photo-slot" id="pfFullB"><img class="pf-img" alt="" decoding="async" /><video class="pf-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
          <div class="pf-preset-fallback" id="pfPresetBg"></div>
        </div>
        <div class="pf-veil" id="pfVeil"></div>
        <div class="pf-stage-card-wrap">
          <div class="pf-frame-card" id="pfFrameCard">
            <div class="pf-card-slot active" id="pfCardA"><img class="pf-card-img" alt="" decoding="async" /><video class="pf-card-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
            <div class="pf-card-slot" id="pfCardB"><img class="pf-card-img" alt="" decoding="async" /><video class="pf-card-vid" autoplay loop muted playsinline preload="auto" style="display:none;"></video></div>
            <div class="pf-card-preset" id="pfCardPreset"></div>
            <div class="pf-card-empty" id="pfCardEmpty" style="display:none;">
              <span>${jyIcon('camera', 34)}</span>
              <strong>在手机 JY Cast「座舱」批量导入照片或视频壁纸</strong>
              <small>支持最多 30 个照片 / MP4 视频 / GIF 动态壁纸 · 竖图智能不裁切</small>
            </div>
          </div>
        </div>
      </div>

      <!-- 顶层交互 UI 层（z-index: 96，永远在雨雾/RGB/流体叠层之上，触控清晰无遮挡） -->
      <div class="pf-layout-body" id="pfLayoutBody">
        <div class="pf-left-stack" id="pfLeftStack">
          <div class="pf-clock-panel" id="pfClockPanel" title="轻触唤出控制 · 双击退出相框">
            <div class="pf-time" id="pfTime">${this.lastMinute}</div>
            <div class="pf-date" id="pfDate">${formatDateLongCN()}</div>
            <div class="pf-meta-row">
              <span class="pf-meta-badge" id="pfCountBadge"></span>
              <span class="pf-meta-badge pf-ltpo-badge">${jyIcon('shield', 14)}<span>LTPO 防烧屏</span></span>
            </div>
          </div>

          <div class="pf-media-card" id="pfMediaCard" data-playing="0" data-has-cover="0" style="display:none;">
            <div class="pf-media-disc-box" aria-hidden="true">
              <div class="pf-media-disc" id="pfMediaDisc">
                <div class="pf-media-grooves"></div>
                <div class="pf-media-label"><span class="pf-media-spindle"></span></div>
                <img class="pf-media-cover" id="pfMediaCover" alt="" style="display:none;" />
              </div>
              <span class="pf-media-arm" id="pfMediaArm"></span>
            </div>
            <div class="pf-media-info">
              <div class="pf-media-title" id="pfMediaTitle"></div>
              <div class="pf-media-artist" id="pfMediaArtist"></div>
            </div>
            <div class="pf-media-controls">
              <button class="pf-media-btn pf-media-vol" data-pf-media="VOL_DOWN" title="音量减">${jyIcon('volDown', 16)}</button>
              <button class="pf-media-btn" data-pf-media="MEDIA_PREV" title="上一首">${jyIcon('solidPrev', 18)}</button>
              <button class="pf-media-btn primary" id="pfMediaPlayBtn" data-pf-media="MEDIA_PLAY_PAUSE" title="播放/暂停">${jyIcon('solidPlay', 18)}</button>
              <button class="pf-media-btn" data-pf-media="MEDIA_NEXT" title="下一首">${jyIcon('solidNext', 18)}</button>
              <button class="pf-media-btn pf-media-vol" data-pf-media="VOL_UP" title="音量加">${jyIcon('volUp', 16)}</button>
            </div>
          </div>
        </div>
      </div>

      ${
        isHtmlScene
          ? `
        <!-- HTML 活壁纸分区防打架：底部 100% 让给 HTML 壁纸自带 HUD，相框控制收在右上角极简胶囊 -->
        <div class="pf-html-corner-bar" id="pfHtmlCornerBar">
          <button class="pf-ctrl-btn icon" id="pfFsBtn" title="全屏">${jyIcon('fullscreen', 18)}</button>
          <button class="pf-ctrl-btn exit" id="pfExitBtn">退出相框</button>
        </div>
        <button class="pf-ia-wake-btn pf-wake-top-right" id="pfIaWakeBtn" title="显示退出/全屏" aria-label="显示控制栏">${jyIcon('tune', 18)}</button>
      `
          : `
        <!-- 统一底部毛玻璃控制栏（普通 / 氛围叠层 / 极越 3D 共用，4.2 秒自动隐藏，绝无两套打架） -->
        <div class="pf-controls-bar" id="pfControlsBar">
          ${
            isCarScene
              ? `<div class="pf-ia-actions" id="pfIaActions"></div>`
              : `
                <div class="pf-ctrl-group" id="pfNavGroup">
                  <button class="pf-ctrl-btn icon" id="pfPrevBtn" title="上一张">${jyIcon('prev', 18)}</button>
                  <button class="pf-ctrl-btn icon" id="pfPauseBtn" title="暂停/继续轮播">${jyIcon('pause', 18)}</button>
                  <button class="pf-ctrl-btn icon" id="pfNextBtn" title="下一张">${jyIcon('next', 18)}</button>
                </div>
                <div class="pf-ctrl-sep" id="pfNavSep"></div>
                <button class="pf-ctrl-btn" id="pfLayoutBtn"></button>
                <button class="pf-ctrl-btn" id="pfIntervalBtn"></button>
                <button class="pf-ctrl-btn" id="pfFitBtn"></button>
                <button class="pf-ctrl-btn" id="pfBrightBtn"></button>
                ${hasAmbient ? `<div class="pf-ctrl-sep"></div><div class="pf-ia-actions" id="pfIaActions"></div>` : ''}
              `
          }
          <button class="pf-ctrl-btn icon" id="pfFsBtn" title="全屏">${jyIcon('fullscreen', 18)}</button>
          <button class="pf-ctrl-btn exit" id="pfExitBtn">退出相框</button>
        </div>
        <button class="pf-ia-wake-btn" id="pfIaWakeBtn" title="显示控制栏" aria-label="显示控制栏">${jyIcon('tune', 18)}</button>
      `
      }

      <div class="pf-quick-hint" id="pfQuickHint">${quickHintText}</div>
    `;

    document.body.appendChild(overlay);
    this.overlay = overlay;
    if (isScene) {
      setInteractiveFullscreenStage(true, 'scene');
    } else if (hasAmbient) {
      setWallpaperVideoPausedForOverlay(true);
      setInteractiveFullscreenStage(true, 'ambient');
    } else {
      setWallpaperVideoPausedForOverlay(true);
    }

    this.bindOverlayEvents(overlay, isScene, hasAmbient, isHtmlScene);
    this.applyVisualState();
    if (!isScene) {
      this.renderCurrentPhoto(true);
    }
    this.syncControlLabels();
    this.syncInteractiveDock();
    this.syncNowPlaying();
    this.showQuickHintTemporarily(3200);
    this.showControlsTemporarily(4200);

    // 每 5 秒检查一次分钟变更，静态分钟间 0 DOM 写入（保持 LTPO 1Hz 省电）
    this.clockTimer = window.setInterval(() => this.tickClockAndDrift(), 5_000);
    this.restartSlideTimer();
    this.restartDimTimer();
    window.addEventListener('keydown', this.onKeyDownBound);
    this.offFs = onFullscreenChange(() => this.syncFullscreenBtn());
    this.syncFullscreenBtn();
  }

  refreshAlbumFromStore(): void {
    const latest = [...getWallpaperAlbum()];
    const prevId = this.album[this.cursor]?.id || '';
    this.album = latest;
    if (!this.overlay) return;
    if (latest.length === 0) {
      this.cursor = 0;
    } else {
      const idx = latest.findIndex((x) => x.id === prevId);
      this.cursor = idx >= 0 ? idx : Math.min(this.cursor, latest.length - 1);
    }
    this.renderCurrentPhoto(false);
    this.syncControlLabels();
    this.restartSlideTimer();
  }

  stepPhoto(delta: number): void {
    if (!this.overlay) return;
    if (this.album.length <= 1) return;
    this.cursor = nextPhotoIndex(this.cursor, this.album.length, delta);
    this.renderCurrentPhoto(false);
    this.syncControlLabels();
    this.restartSlideTimer();
    this.wakeFromDeepDim();
    const item = this.album[this.cursor];
    if (item) this.opts.onSyncActivePhoto?.(item.id);
  }

  togglePause(): void {
    this.paused = !this.paused;
    this.syncControlLabels();
    this.restartSlideTimer();
    this.showControlsTemporarily(4500);
  }

  close(animated = true): void {
    if (this.clockTimer !== null) {
      window.clearInterval(this.clockTimer);
      this.clockTimer = null;
    }
    if (this.slideTimer !== null) {
      window.clearInterval(this.slideTimer);
      this.slideTimer = null;
    }
    if (this.dimTimer !== null) {
      window.clearTimeout(this.dimTimer);
      this.dimTimer = null;
    }
    if (this.controlsTimer !== null) {
      window.clearTimeout(this.controlsTimer);
      this.controlsTimer = null;
    }
    if (this.hintTimer !== null) {
      window.clearTimeout(this.hintTimer);
      this.hintTimer = null;
    }
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.offFs?.();
    this.offFs = null;

    const el = this.overlay;
    this.overlay = null;
    if (!el) return;
    el.querySelectorAll<HTMLVideoElement>('video').forEach((v) => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    });
    setWallpaperVideoPausedForOverlay(false);
    setInteractiveFullscreenStage(false);
    if (animated) {
      closeOverlayAnimated(el, () => this.opts.onClosed?.());
    } else {
      el.remove();
      this.opts.onClosed?.();
    }
  }

  private bindOverlayEvents(
    overlay: HTMLElement,
    isScene: boolean,
    hasAmbient: boolean,
    isHtmlScene: boolean
  ): void {
    const bar = (overlay.querySelector('#pfControlsBar') || overlay.querySelector('#pfHtmlCornerBar')) as HTMLElement | null;
    if (bar) {
      bar.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        this.wakeFromDeepDim();
        this.showControlsTemporarily(5000);
      });
      bar.addEventListener('click', (ev) => ev.stopPropagation());
    }

    // 息屏相框内毛玻璃多媒体播控卡：拦截事件冒泡，绝不误触退相框或闪烁控制栏
    const mediaCard = overlay.querySelector('#pfMediaCard') as HTMLElement | null;
    if (mediaCard) {
      mediaCard.addEventListener('pointerdown', (ev) => {
        ev.stopPropagation();
        this.wakeFromDeepDim();
      });
      mediaCard.addEventListener('pointerup', (ev) => ev.stopPropagation());
      mediaCard.addEventListener('click', (ev) => ev.stopPropagation());
      mediaCard.querySelectorAll<HTMLButtonElement>('[data-pf-media]').forEach((btn) => {
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          const code = btn.dataset.pfMedia as PhotoFrameMediaKey | undefined;
          if (!code) return;
          this.wakeFromDeepDim();
          this.opts.onMediaCommand?.(code);
          this.syncNowPlaying();
        });
      });
    }

    // 时钟面板统一手势：轻触唤出/收起控制栏，双击直接退出相框（全模式一致、零误触）
    const clockPanel = overlay.querySelector('#pfClockPanel') as HTMLElement | null;
    if (clockPanel) {
      clockPanel.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      clockPanel.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.wakeFromDeepDim();
        const now = performance.now();
        if (now - this.lastTapTs < 340) {
          this.lastTapTs = 0;
          this.close(true);
          return;
        }
        this.lastTapTs = now;
        if (this.controlsVisible) {
          this.hideControls();
        } else {
          this.showControlsTemporarily(5000);
        }
      });
    }

    overlay.querySelector('#pfPrevBtn')?.addEventListener('click', () => {
      this.stepPhoto(-1);
      this.showControlsTemporarily(5000);
    });
    overlay.querySelector('#pfNextBtn')?.addEventListener('click', () => {
      this.stepPhoto(1);
      this.showControlsTemporarily(5000);
    });
    overlay.querySelector('#pfPauseBtn')?.addEventListener('click', () => this.togglePause());

    overlay.querySelector('#pfLayoutBtn')?.addEventListener('click', () => {
      const idx = PHOTO_FRAME_LAYOUTS.findIndex((x) => x.id === this.prefs.layout);
      const next = PHOTO_FRAME_LAYOUTS[(idx + 1) % PHOTO_FRAME_LAYOUTS.length].id;
      this.updatePrefs({ layout: next });
      this.showControlsTemporarily(5000);
    });

    overlay.querySelector('#pfIntervalBtn')?.addEventListener('click', () => {
      const idx = PHOTO_FRAME_INTERVALS.findIndex((x) => x.sec === this.prefs.intervalSec);
      const next = PHOTO_FRAME_INTERVALS[(idx + 1) % PHOTO_FRAME_INTERVALS.length].sec;
      this.updatePrefs({ intervalSec: next });
      this.showControlsTemporarily(5000);
    });

    overlay.querySelector('#pfFitBtn')?.addEventListener('click', () => {
      this.updatePrefs({ fit: this.prefs.fit === 'smart' ? 'cover' : 'smart' });
      this.showControlsTemporarily(5000);
    });

    overlay.querySelector('#pfBrightBtn')?.addEventListener('click', () => {
      const order: PhotoFrameBrightness[] = ['normal', 'soft', 'dim'];
      const next = order[(order.indexOf(this.prefs.brightness) + 1) % order.length];
      this.updatePrefs({ brightness: next });
      this.showControlsTemporarily(5000);
    });

    overlay.querySelector('#pfFsBtn')?.addEventListener('click', () => {
      void toggleBrowserFullscreen(document.documentElement).then(() => this.syncFullscreenBtn());
      this.showControlsTemporarily(5000);
    });

    overlay.querySelector('#pfExitBtn')?.addEventListener('click', () => this.close(true));

    const iaWakeBtn = overlay.querySelector('#pfIaWakeBtn') as HTMLButtonElement | null;
    if (iaWakeBtn) {
      iaWakeBtn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      iaWakeBtn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.wakeFromDeepDim();
        this.showControlsTemporarily(5000);
      });
    }

    // 独立主场景（极越 3D / HTML 活壁纸）保留全屏自由触控，不拦截空白区拖拽
    if (isScene || isHtmlScene) {
      return;
    }

    // 相册/光场及氛围叠层模式：背景层手势支持左右滑动切图（无擦雾冲突时）/ 非拖拽轻触唤出控制栏 / 双击退出
    const backdrop = overlay.querySelector('#pfBackdropWrap') as HTMLElement | null;
    const gestureHost = backdrop || overlay;
    const isDragAmbient = hasAmbient && (this.opts.getConfig().interactiveOverlay === 'weather' || this.opts.getConfig().interactiveOverlay === 'fluid');
    let startX = 0;
    let startY = 0;
    let tracking = false;
    gestureHost.addEventListener('pointerdown', (ev) => {
      const target = ev.target as HTMLElement;
      if (target.closest('#pfControlsBar, #pfMediaCard, #pfClockPanel, #pfIaWakeBtn')) return;
      tracking = true;
      startX = ev.clientX;
      startY = ev.clientY;
    });

    gestureHost.addEventListener('pointerup', (ev) => {
      if (!tracking) return;
      tracking = false;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      this.wakeFromDeepDim();

      if (!isDragAmbient && Math.abs(dx) >= 64 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        this.stepPhoto(dx < 0 ? 1 : -1);
        return;
      }

      if (Math.hypot(dx, dy) < 16) {
        const now = performance.now();
        if (!isDragAmbient && now - this.lastTapTs < 340) {
          this.lastTapTs = 0;
          this.close(true);
        } else {
          this.lastTapTs = now;
          if (this.controlsVisible) {
            this.hideControls();
          } else {
            this.showControlsTemporarily(5000);
          }
        }
      }
    });
  }

  private applyVisualState(): void {
    if (!this.overlay) return;
    this.overlay.dataset.layout = this.prefs.layout;
    this.overlay.dataset.fit = this.prefs.fit;
    this.overlay.dataset.brightness = this.prefs.brightness;
    this.syncActiveVideoPlayback();
  }

  private syncActiveVideoPlayback(): void {
    if (!this.overlay) return;
    const isCardLayout = this.prefs.layout === 'gallery' || this.prefs.layout === 'aod';
    const activeFull = this.overlay.querySelector(this.activeSlot === 'a' ? '#pfFullA video' : '#pfFullB video') as HTMLVideoElement | null;
    const activeCard = this.overlay.querySelector(this.activeSlot === 'a' ? '#pfCardA video' : '#pfCardB video') as HTMLVideoElement | null;
    if (activeFull && activeFull.style.display !== 'none') {
      if (isCardLayout) activeFull.pause();
      else void activeFull.play().catch(() => {});
    }
    if (activeCard && activeCard.style.display !== 'none') {
      if (isCardLayout) void activeCard.play().catch(() => {});
      else activeCard.pause();
    }
  }

  private renderCurrentPhoto(immediate: boolean): void {
    if (!this.overlay) return;
    const cfg = this.opts.getConfig();
    const hasPhotos = this.album.length > 0;
    const presetBg = this.overlay.querySelector('#pfPresetBg') as HTMLElement;
    const cardPreset = this.overlay.querySelector('#pfCardPreset') as HTMLElement;
    const cardEmpty = this.overlay.querySelector('#pfCardEmpty') as HTMLElement;
    const fullA = this.overlay.querySelector('#pfFullA') as HTMLElement;
    const fullB = this.overlay.querySelector('#pfFullB') as HTMLElement;
    const cardA = this.overlay.querySelector('#pfCardA') as HTMLElement;
    const cardB = this.overlay.querySelector('#pfCardB') as HTMLElement;
    const ambA = this.overlay.querySelector('#pfAmbA') as HTMLElement;
    const ambB = this.overlay.querySelector('#pfAmbB') as HTMLElement;

    if (!hasPhotos) {
      const resolved = buildWallpaperBackgroundCss(
        cfg.wallpaper === 'none' || cfg.wallpaper === 'custom'
          ? { ...cfg, wallpaper: getActiveWebTheme() === 'amoled' ? 'ltpo_stars' : 'nebula' }
          : cfg,
        false
      );
      presetBg.style.display = 'block';
      presetBg.style.background = resolved.bgValue;
      cardPreset.style.display = 'block';
      cardPreset.style.background = resolved.bgValue;
      cardEmpty.style.display = 'flex';
      fullA.classList.remove('active');
      fullB.classList.remove('active');
      cardA.classList.remove('active');
      cardB.classList.remove('active');
      ambA.style.backgroundImage = 'none';
      ambB.style.backgroundImage = 'none';
      return;
    }

    presetBg.style.display = 'none';
    cardPreset.style.display = 'none';
    cardEmpty.style.display = 'none';

    const item = this.album[this.cursor] || this.album[0];
    const ver = cfg.wallpaperVersion || item.addedAt;
    const isVideo = isVideoWallpaperItem(item);
    const url = buildWallpaperPhotoUrl(item.id, ver, false);
    const ambUrl = isVideo ? buildWallpaperPhotoUrl(item.id, ver, true) : url;
    const nextSlot: 'a' | 'b' = immediate ? 'a' : this.activeSlot === 'a' ? 'b' : 'a';

    const resetSlotVideo = (slot: HTMLElement) => {
      const v = slot.querySelector('video') as HTMLVideoElement | null;
      if (v) {
        v.pause();
        v.style.display = 'none';
        v.removeAttribute('src');
        v.load();
      }
    };

    const applyToSlot = () => {
      if (!this.overlay) return;
      const targetFull = nextSlot === 'a' ? fullA : fullB;
      const prevFull = nextSlot === 'a' ? fullB : fullA;
      const targetCard = nextSlot === 'a' ? cardA : cardB;
      const prevCard = nextSlot === 'a' ? cardB : cardA;
      const targetAmb = nextSlot === 'a' ? ambA : ambB;
      const prevAmb = nextSlot === 'a' ? ambB : ambA;

      const fImg = targetFull.querySelector('img') as HTMLImageElement;
      const cImg = targetCard.querySelector('img') as HTMLImageElement;
      const fVid = targetFull.querySelector('video') as HTMLVideoElement;
      const cVid = targetCard.querySelector('video') as HTMLVideoElement;

      if (isVideo) {
        fImg.style.display = 'none';
        cImg.style.display = 'none';
        fVid.style.display = 'block';
        cVid.style.display = 'block';
        fVid.muted = true;
        fVid.loop = true;
        fVid.playsInline = true;
        fVid.poster = ambUrl;
        fVid.src = url;
        cVid.muted = true;
        cVid.loop = true;
        cVid.playsInline = true;
        cVid.poster = ambUrl;
        cVid.src = url;
      } else {
        resetSlotVideo(targetFull);
        resetSlotVideo(targetCard);
        fImg.style.display = 'block';
        cImg.style.display = 'block';
        fImg.src = url;
        cImg.src = url;
      }
      targetAmb.style.backgroundImage = `url("${ambUrl}")`;

      targetFull.classList.add('active');
      prevFull.classList.remove('active');
      targetCard.classList.add('active');
      prevCard.classList.remove('active');
      targetAmb.classList.add('active');
      prevAmb.classList.remove('active');

      // 暂停上一槽位视频，确保全屏仅有一个视频解码器运行
      (prevFull.querySelector('video') as HTMLVideoElement | null)?.pause();
      (prevCard.querySelector('video') as HTMLVideoElement | null)?.pause();

      this.activeSlot = nextSlot;
      if (isVideo) this.syncActiveVideoPlayback();
    };

    if (immediate || isVideo) {
      applyToSlot();
    } else {
      const pre = new Image();
      pre.onload = () => applyToSlot();
      pre.onerror = () => applyToSlot();
      pre.src = url;
    }
  }

  syncNowPlaying(): void {
    if (!this.overlay) return;
    const card = this.overlay.querySelector('#pfMediaCard') as HTMLElement | null;
    if (!card) return;
    const np = this.opts.getNowPlaying?.() || null;
    const active = Boolean(np?.active && np.title);
    if (!active || !np) {
      card.style.display = 'none';
      card.dataset.playing = '0';
      return;
    }
    card.style.display = 'flex';
    card.dataset.playing = np.playing ? '1' : '0';
    const hasCover = Boolean(np.artworkUrl);
    card.dataset.hasCover = hasCover ? '1' : '0';

    const titleEl = card.querySelector('#pfMediaTitle');
    const artistEl = card.querySelector('#pfMediaArtist');
    const playBtn = card.querySelector('#pfMediaPlayBtn');
    const coverImg = card.querySelector('#pfMediaCover') as HTMLImageElement | null;
    if (titleEl) titleEl.textContent = np.title;
    if (artistEl) artistEl.textContent = np.artist || (np.playing ? '正在播放' : '已暂停');
    if (playBtn) playBtn.innerHTML = jyIcon(np.playing ? 'solidPause' : 'solidPlay', 18);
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
  }

  private tickClockAndDrift(): void {
    if (!this.overlay) return;
    this.syncNowPlaying();

    const nowStr = formatClockNow();
    if (nowStr === this.lastMinute) return;
    this.lastMinute = nowStr;
    const timeEl = this.overlay.querySelector('#pfTime');
    const dateEl = this.overlay.querySelector('#pfDate');
    const clockPanel = this.overlay.querySelector('#pfClockPanel') as HTMLElement | null;
    const mediaCard = this.overlay.querySelector('#pfMediaCard') as HTMLElement | null;
    if (timeEl) timeEl.textContent = nowStr;
    if (dateEl) dateEl.textContent = formatDateLongCN();

    if (clockPanel && this.opts.getConfig().wallpaperBurnInGuard) {
      this.driftIdx = (this.driftIdx + 1) % CLOCK_DRIFT_OFFSETS.length;
      const [dx, dy] = CLOCK_DRIFT_OFFSETS[this.driftIdx];
      clockPanel.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      if (mediaCard && mediaCard.style.display !== 'none') {
        mediaCard.style.transform = `translate3d(${Math.round(dx * 0.7)}px, ${Math.round(dy * 0.7)}px, 0)`;
      }
    }
  }

  private restartSlideTimer(): void {
    if (this.slideTimer !== null) {
      window.clearInterval(this.slideTimer);
      this.slideTimer = null;
    }
    if (!this.overlay || this.paused || this.album.length < 2) return;
    this.slideTimer = window.setInterval(() => {
      this.stepPhoto(1);
    }, this.prefs.intervalSec * 1000);
  }

  private restartDimTimer(): void {
    if (this.dimTimer !== null) {
      window.clearTimeout(this.dimTimer);
      this.dimTimer = null;
    }
    if (!this.overlay) return;
    this.overlay.classList.remove('deep-dim');
    if (this.prefs.autoDimAfter3Min) {
      this.dimTimer = window.setTimeout(() => {
        this.overlay?.classList.add('deep-dim');
      }, 180_000);
    }
  }

  private wakeFromDeepDim(): void {
    if (!this.overlay) return;
    if (this.overlay.classList.contains('deep-dim')) {
      this.overlay.classList.remove('deep-dim');
    }
    this.restartDimTimer();
  }

  private showQuickHintTemporarily(ms: number): void {
    if (!this.overlay) return;
    this.overlay.classList.add('show-hint');
    if (this.hintTimer !== null) window.clearTimeout(this.hintTimer);
    this.hintTimer = window.setTimeout(() => {
      this.overlay?.classList.remove('show-hint');
      this.hintTimer = null;
    }, ms);
  }

  private showControlsTemporarily(ms: number): void {
    if (!this.overlay) return;
    this.controlsVisible = true;
    this.overlay.classList.add('show-controls');
    if (this.controlsTimer !== null) window.clearTimeout(this.controlsTimer);
    this.controlsTimer = window.setTimeout(() => {
      this.hideControls();
    }, ms);
  }

  private hideControls(): void {
    this.controlsVisible = false;
    this.overlay?.classList.remove('show-controls');
    if (this.controlsTimer !== null) {
      window.clearTimeout(this.controlsTimer);
      this.controlsTimer = null;
    }
  }

  private syncFullscreenBtn(): void {
    const iconHtml = jyIcon(isFullscreenActive() ? 'exitFullscreen' : 'fullscreen', 18);
    const btn = this.overlay?.querySelector('#pfFsBtn');
    if (btn) btn.innerHTML = iconHtml;
    const iaBtn = this.overlay?.querySelector('#pfIaFsBtn');
    if (iaBtn) iaBtn.innerHTML = iconHtml;
  }

  private syncControlLabels(): void {
    if (!this.overlay) return;
    const hasMulti = this.album.length >= 2;
    const navGroup = this.overlay.querySelector('#pfNavGroup') as HTMLElement | null;
    const navSep = this.overlay.querySelector('#pfNavSep') as HTMLElement | null;
    if (navGroup) navGroup.style.display = hasMulti ? 'flex' : 'none';
    if (navSep) navSep.style.display = hasMulti ? 'block' : 'none';

    const pauseBtn = this.overlay.querySelector('#pfPauseBtn');
    if (pauseBtn) pauseBtn.innerHTML = jyIcon(this.paused ? 'play' : 'pause', 18);

    const layoutBtn = this.overlay.querySelector('#pfLayoutBtn');
    if (layoutBtn) layoutBtn.textContent = `版式 · ${getLayoutLabel(this.prefs.layout)}`;

    const intBtn = this.overlay.querySelector('#pfIntervalBtn') as HTMLElement | null;
    if (intBtn) {
      intBtn.style.display = hasMulti ? 'inline-flex' : 'none';
      intBtn.textContent = `轮播 · ${getIntervalLabel(this.prefs.intervalSec)}`;
    }

    const fitBtn = this.overlay.querySelector('#pfFitBtn');
    if (fitBtn) fitBtn.textContent = this.prefs.fit === 'smart' ? '画面 · 不裁切' : '画面 · 铺满';

    const brBtn = this.overlay.querySelector('#pfBrightBtn');
    if (brBtn) {
      const bTxt = this.prefs.brightness === 'normal' ? '标准' : this.prefs.brightness === 'soft' ? '柔光' : '极暗';
      brBtn.textContent = `亮度 · ${bTxt}`;
    }

    const countBadge = this.overlay.querySelector('#pfCountBadge') as HTMLElement | null;
    if (countBadge) {
      const cfgNow = this.opts.getConfig();
      const ovTag = isInteractiveOverlayActive(cfgNow.interactiveOverlay)
        ? ` · ${getInteractiveOverlayMeta(cfgNow.interactiveOverlay)?.shortName || '叠加特效'}`
        : '';
      if (this.album.length > 0) {
        const cur = String(this.cursor + 1).padStart(2, '0');
        const tot = String(this.album.length).padStart(2, '0');
        const curItem = this.album[this.cursor];
        const kindTag = isVideoWallpaperItem(curItem) ? ' · 视频' : isGifWallpaperItem(curItem) ? ' · GIF' : '';
        countBadge.textContent = `相册 ${cur} / ${tot}${kindTag}${ovTag}${this.paused && hasMulti ? ' · 已暂停' : ''}`;
      } else {
        countBadge.textContent = ovTag ? `座舱光场${ovTag}` : '默认光场壁纸';
      }
    }
  }

  private syncInteractiveDock(): void {
    if (!this.overlay) return;
    const actionsEl = this.overlay.querySelector('#pfIaActions') as HTMLElement | null;
    if (!actionsEl) return;
    const ov = this.opts.getConfig().interactiveOverlay;
    const opts = interactiveWallpaperManager.getOptions();

    if (ov === 'weather') {
      const curW = WEATHER_MODE_OPTIONS.find((w) => w.id === opts.weatherMode) || WEATHER_MODE_OPTIONS[0];
      actionsEl.innerHTML =
        `<button class="pf-ctrl-btn ia-active" id="pfWeatherCycleBtn">天气 · ${curW.label}</button>` +
        (opts.weatherMode === 'rain' ? `<button class="pf-ctrl-btn" id="pfFogResetBtn">重新起雾</button>` : '');
      actionsEl.querySelector('#pfWeatherCycleBtn')?.addEventListener('click', () => {
        const idx = WEATHER_MODE_OPTIONS.findIndex((w) => w.id === opts.weatherMode);
        const next = WEATHER_MODE_OPTIONS[(idx + 1) % WEATHER_MODE_OPTIONS.length].id;
        interactiveWallpaperManager.updateOptions({ weatherMode: next });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfFogResetBtn')?.addEventListener('click', () => {
        interactiveWallpaperManager.resetWeatherFog();
        this.showControlsTemporarily(5000);
      });
    } else if (ov === 'music') {
      const curStyle = MUSIC_STYLE_OPTIONS.find((s) => s.id === opts.musicStyle) || MUSIC_STYLE_OPTIONS[0];
      const curPal = MUSIC_PALETTE_OPTIONS.find((p) => p.id === opts.musicPalette) || MUSIC_PALETTE_OPTIONS[0];
      actionsEl.innerHTML = `
        <button class="pf-ctrl-btn ia-active" id="pfMusicStyleBtn">灯效 · ${curStyle.label}</button>
        <button class="pf-ctrl-btn" id="pfMusicPalBtn">${curPal.label}</button>
      `;
      actionsEl.querySelector('#pfMusicStyleBtn')?.addEventListener('click', () => {
        const idx = MUSIC_STYLE_OPTIONS.findIndex((s) => s.id === opts.musicStyle);
        const next = MUSIC_STYLE_OPTIONS[(idx + 1) % MUSIC_STYLE_OPTIONS.length].id;
        interactiveWallpaperManager.updateOptions({ musicStyle: next });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfMusicPalBtn')?.addEventListener('click', () => {
        const idx = MUSIC_PALETTE_OPTIONS.findIndex((p) => p.id === opts.musicPalette);
        const next = MUSIC_PALETTE_OPTIONS[(idx + 1) % MUSIC_PALETTE_OPTIONS.length].id;
        interactiveWallpaperManager.updateOptions({ musicPalette: next });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
    } else if (ov === 'car') {
      const curModel = CAR_MODEL_OPTIONS.find((m) => m.id === opts.carModel) || CAR_MODEL_OPTIONS[0];
      const curColor = CAR_COLOR_OPTIONS.find((c) => c.id === opts.carColor) || CAR_COLOR_OPTIONS[0];
      actionsEl.innerHTML = `
        <button class="pf-ctrl-btn ia-active" id="pfCarModelBtn">${curModel.label}</button>
        <button class="pf-ctrl-btn" id="pfCarPaintBtn">${curColor.label}</button>
        <button class="pf-ctrl-btn ${opts.carLights ? 'ia-active' : ''}" id="pfCarLightBtn">车灯</button>
        <button class="pf-ctrl-btn ${opts.carAiPulse ? 'ia-active' : ''}" id="pfCarAiBtn">AI灯语</button>
        <button class="pf-ctrl-btn ${opts.carSpoilerUp ? 'ia-active' : ''}" id="pfCarSpoilerBtn">尾翼</button>
        <button class="pf-ctrl-btn ${opts.carBackdrop === 'studio' ? 'ia-active' : ''}" id="pfCarBgBtn">${opts.carBackdrop === 'studio' ? '影棚底' : '叠壁纸'}</button>
        <button class="pf-ctrl-btn" id="pfCarResetBtn">复位</button>
      `;
      actionsEl.querySelector('#pfCarModelBtn')?.addEventListener('click', () => {
        const idx = CAR_MODEL_OPTIONS.findIndex((m) => m.id === opts.carModel);
        const next = CAR_MODEL_OPTIONS[(idx + 1) % CAR_MODEL_OPTIONS.length].id;
        interactiveWallpaperManager.updateOptions({ carModel: next });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfCarPaintBtn')?.addEventListener('click', () => {
        const idx = CAR_COLOR_OPTIONS.findIndex((c) => c.id === opts.carColor);
        const next = CAR_COLOR_OPTIONS[(idx + 1) % CAR_COLOR_OPTIONS.length].id;
        interactiveWallpaperManager.updateOptions({ carColor: next });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfCarLightBtn')?.addEventListener('click', () => {
        interactiveWallpaperManager.updateOptions({ carLights: !opts.carLights });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfCarAiBtn')?.addEventListener('click', () => {
        interactiveWallpaperManager.updateOptions({ carAiPulse: !opts.carAiPulse });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfCarSpoilerBtn')?.addEventListener('click', () => {
        interactiveWallpaperManager.updateOptions({ carSpoilerUp: !opts.carSpoilerUp });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfCarBgBtn')?.addEventListener('click', () => {
        interactiveWallpaperManager.updateOptions({ carBackdrop: opts.carBackdrop === 'studio' ? 'transparent' : 'studio' });
        this.syncInteractiveDock();
        this.showControlsTemporarily(5000);
      });
      actionsEl.querySelector('#pfCarResetBtn')?.addEventListener('click', () => {
        interactiveWallpaperManager.resetCarView();
        this.showControlsTemporarily(5000);
      });
    } else {
      actionsEl.innerHTML = '';
    }
  }
}

function formatClockNow(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function formatDateLongCN(): string {
  const d = new Date();
  const weeks = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${weeks[d.getDay()]}`;
}
