import type { InteractiveOverlayId, NowPlayingInfo, PortalConfig, WallpaperAlbumItem, WallpaperPresetId } from '../types';
import { appendPinQuery } from './auth';
import {
  getInteractiveOverlayMeta,
  interactiveWallpaperManager,
  isInteractiveOverlayActive
} from './interactiveWallpaper';
import { safeLocalStorage } from './storage';
import { getActiveWebTheme, type WebTheme } from './theme';

export interface WallpaperPresetMeta {
  id: Exclude<WallpaperPresetId, 'custom'>;
  name: string;
  desc: string;
  ltpoBadge: string;
  backgroundCss: string;
  previewCss: string;
  lightBackgroundCss: string;
  lightPreviewCss: string;
}

export const WALLPAPER_PRESETS: ReadonlyArray<WallpaperPresetMeta> = [
  {
    id: 'none',
    name: '默认光场',
    desc: '跟随当前浅色 / 深色 / 纯黑主题',
    ltpoBadge: '随主题',
    backgroundCss: '',
    previewCss:
      'radial-gradient(circle at 28% 24%, rgba(125,76,246,0.46), transparent 60%), linear-gradient(145deg, #0a0b0f 0%, #141722 100%)',
    lightBackgroundCss: '',
    lightPreviewCss:
      'radial-gradient(circle at 28% 24%, rgba(112,74,233,0.18), transparent 62%), linear-gradient(145deg, #f8f9fc 0%, #eceef4 100%)'
  },
  {
    id: 'nebula',
    name: '极越星云',
    desc: '日夜双态星云流光 · 低眩光柔光底色',
    ltpoBadge: '日夜双态',
    backgroundCss: [
      'radial-gradient(ellipse 68% 58% at 20% 18%, rgba(124, 58, 237, 0.52) 0%, rgba(10, 12, 22, 0) 68%)',
      'radial-gradient(ellipse 56% 52% at 84% 26%, rgba(56, 189, 248, 0.30) 0%, rgba(10, 12, 22, 0) 64%)',
      'radial-gradient(ellipse 64% 60% at 62% 88%, rgba(168, 85, 247, 0.34) 0%, rgba(10, 12, 22, 0) 70%)',
      'linear-gradient(150deg, #06070f 0%, #110b24 52%, #080d1a 100%)'
    ].join(', '),
    previewCss:
      'radial-gradient(circle at 22% 24%, rgba(139,70,247,0.72), transparent 58%), radial-gradient(circle at 82% 76%, rgba(56,189,248,0.42), transparent 56%), linear-gradient(145deg, #080916 0%, #190e38 100%)',
    lightBackgroundCss: [
      'radial-gradient(ellipse 68% 58% at 20% 18%, rgba(139, 92, 246, 0.34) 0%, rgba(244, 246, 252, 0) 68%)',
      'radial-gradient(ellipse 56% 52% at 84% 26%, rgba(56, 189, 248, 0.28) 0%, rgba(244, 246, 252, 0) 64%)',
      'radial-gradient(ellipse 64% 60% at 62% 88%, rgba(192, 132, 252, 0.30) 0%, rgba(244, 246, 252, 0) 70%)',
      'linear-gradient(150deg, #f5f3ff 0%, #ede9fe 52%, #eef6ff 100%)'
    ].join(', '),
    lightPreviewCss:
      'radial-gradient(circle at 22% 24%, rgba(139,92,246,0.48), transparent 60%), radial-gradient(circle at 82% 76%, rgba(56,189,248,0.36), transparent 58%), linear-gradient(145deg, #f5f3ff 0%, #e0e7ff 100%)'
  },
  {
    id: 'aurora',
    name: '极地极光',
    desc: '昼间薄荷清岚 · 夜间青绿极光护眼',
    ltpoBadge: '日夜双态',
    backgroundCss: [
      'radial-gradient(ellipse 76% 42% at 24% 20%, rgba(16, 185, 129, 0.42) 0%, rgba(4, 14, 18, 0) 68%)',
      'radial-gradient(ellipse 64% 48% at 78% 30%, rgba(14, 165, 233, 0.36) 0%, rgba(4, 14, 18, 0) 66%)',
      'radial-gradient(ellipse 54% 48% at 48% 86%, rgba(99, 102, 241, 0.28) 0%, rgba(4, 14, 18, 0) 70%)',
      'linear-gradient(160deg, #030a0e 0%, #071923 48%, #040914 100%)'
    ].join(', '),
    previewCss:
      'radial-gradient(circle at 26% 24%, rgba(16,185,129,0.68), transparent 58%), radial-gradient(circle at 78% 36%, rgba(14,165,233,0.52), transparent 56%), linear-gradient(150deg, #030b10 0%, #09202c 100%)',
    lightBackgroundCss: [
      'radial-gradient(ellipse 76% 44% at 24% 20%, rgba(16, 185, 129, 0.28) 0%, rgba(240, 253, 250, 0) 68%)',
      'radial-gradient(ellipse 64% 48% at 78% 30%, rgba(14, 165, 233, 0.26) 0%, rgba(240, 253, 250, 0) 66%)',
      'linear-gradient(160deg, #ecfdf5 0%, #e0f2fe 52%, #eef2ff 100%)'
    ].join(', '),
    lightPreviewCss:
      'radial-gradient(circle at 26% 24%, rgba(16,185,129,0.44), transparent 60%), radial-gradient(circle at 78% 36%, rgba(14,165,233,0.38), transparent 58%), linear-gradient(150deg, #ecfdf5 0%, #e0f2fe 100%)'
  },
  {
    id: 'sunset',
    name: '落日熔金',
    desc: '昼间晨曦香槟 · 夜间暖琥珀地平线',
    ltpoBadge: '日夜双态',
    backgroundCss: [
      'radial-gradient(ellipse 74% 52% at 78% 24%, rgba(245, 158, 11, 0.36) 0%, rgba(18, 10, 14, 0) 64%)',
      'radial-gradient(ellipse 68% 54% at 32% 76%, rgba(225, 29, 72, 0.32) 0%, rgba(18, 10, 14, 0) 68%)',
      'radial-gradient(ellipse 62% 52% at 14% 22%, rgba(124, 58, 237, 0.28) 0%, rgba(18, 10, 14, 0) 66%)',
      'linear-gradient(155deg, #0d0812 0%, #23111c 52%, #130b0e 100%)'
    ].join(', '),
    previewCss:
      'radial-gradient(circle at 76% 24%, rgba(245,158,11,0.62), transparent 58%), radial-gradient(circle at 28% 78%, rgba(225,29,72,0.50), transparent 58%), linear-gradient(145deg, #120916 0%, #291320 100%)',
    lightBackgroundCss: [
      'radial-gradient(ellipse 74% 52% at 78% 24%, rgba(251, 146, 60, 0.30) 0%, rgba(255, 247, 237, 0) 66%)',
      'radial-gradient(ellipse 68% 54% at 32% 76%, rgba(244, 114, 182, 0.24) 0%, rgba(255, 247, 237, 0) 68%)',
      'linear-gradient(155deg, #fff7ed 0%, #fef2f2 52%, #fdf4ff 100%)'
    ].join(', '),
    lightPreviewCss:
      'radial-gradient(circle at 76% 24%, rgba(251,146,60,0.46), transparent 60%), radial-gradient(circle at 28% 78%, rgba(244,114,182,0.34), transparent 58%), linear-gradient(145deg, #fff7ed 0%, #fce7f3 100%)'
  },
  {
    id: 'ocean',
    name: '深海静谧',
    desc: '昼间冰川晴空 · 夜间深蓝潜航微光',
    ltpoBadge: '日夜双态',
    backgroundCss: [
      'radial-gradient(ellipse 70% 56% at 76% 18%, rgba(37, 99, 235, 0.42) 0%, rgba(4, 10, 22, 0) 66%)',
      'radial-gradient(ellipse 64% 54% at 18% 82%, rgba(6, 182, 212, 0.30) 0%, rgba(4, 10, 22, 0) 66%)',
      'linear-gradient(155deg, #030812 0%, #07162c 54%, #030915 100%)'
    ].join(', '),
    previewCss:
      'radial-gradient(circle at 74% 24%, rgba(37,99,235,0.68), transparent 58%), radial-gradient(circle at 22% 78%, rgba(6,182,212,0.46), transparent 56%), linear-gradient(145deg, #030914 0%, #081c38 100%)',
    lightBackgroundCss: [
      'radial-gradient(ellipse 70% 56% at 76% 18%, rgba(59, 130, 246, 0.28) 0%, rgba(239, 246, 255, 0) 66%)',
      'radial-gradient(ellipse 64% 54% at 18% 82%, rgba(6, 182, 212, 0.24) 0%, rgba(239, 246, 255, 0) 66%)',
      'linear-gradient(155deg, #eff6ff 0%, #e0f2fe 54%, #f0f9ff 100%)'
    ].join(', '),
    lightPreviewCss:
      'radial-gradient(circle at 74% 24%, rgba(59,130,246,0.44), transparent 58%), radial-gradient(circle at 22% 78%, rgba(6,182,212,0.34), transparent 56%), linear-gradient(145deg, #eff6ff 0%, #dbeafe 100%)'
  },
  {
    id: 'xray_07',
    name: '透视极越 07',
    desc: '原厂透明底盘透视 · 深邃星紫光场',
    ltpoBadge: '官方实车',
    backgroundCss: [
      'url("/assets/jiyue/xray_07.webp") center 54% / min(84vw, 1380px) auto no-repeat',
      'radial-gradient(ellipse 68% 54% at 50% 56%, rgba(107, 33, 217, 0.34) 0%, rgba(7, 10, 20, 0) 70%)',
      'linear-gradient(155deg, #050711 0%, #0d0a1f 52%, #050812 100%)'
    ].join(', '),
    previewCss:
      'url("/assets/jiyue/xray_07.webp") center / 92% auto no-repeat, radial-gradient(circle at 50% 55%, rgba(139,70,247,0.45), #070a16 74%)',
    lightBackgroundCss: [
      'url("/assets/jiyue/xray_07.webp") center 54% / min(84vw, 1380px) auto no-repeat',
      'radial-gradient(ellipse 68% 54% at 50% 56%, rgba(139, 70, 247, 0.16) 0%, rgba(242, 245, 252, 0) 72%)',
      'linear-gradient(155deg, #eef2fb 0%, #e4eaf8 54%, #f4f6fc 100%)'
    ].join(', '),
    lightPreviewCss:
      'url("/assets/jiyue/xray_07.webp") center / 92% auto no-repeat, linear-gradient(145deg, #eef2fb 0%, #dfe7f6 100%)'
  },
  {
    id: 'ltpo_stars',
    name: '纯黑星点',
    desc: '95%+ 纯黑省电像素 · 深度防烧屏',
    ltpoBadge: '极简省电',
    backgroundCss: [
      'radial-gradient(1.5px 1.5px at 14% 22%, rgba(226, 232, 248, 0.58) 0%, transparent 100%)',
      'radial-gradient(1.5px 1.5px at 31% 68%, rgba(196, 181, 253, 0.50) 0%, transparent 100%)',
      'radial-gradient(2px 2px at 58% 18%, rgba(226, 232, 248, 0.48) 0%, transparent 100%)',
      'radial-gradient(1.5px 1.5px at 79% 42%, rgba(147, 197, 253, 0.46) 0%, transparent 100%)',
      'radial-gradient(1.5px 1.5px at 88% 80%, rgba(226, 232, 248, 0.42) 0%, transparent 100%)',
      'radial-gradient(2px 2px at 42% 84%, rgba(167, 139, 250, 0.44) 0%, transparent 100%)',
      'radial-gradient(ellipse 36% 28% at 50% 50%, rgba(107, 33, 217, 0.10) 0%, #000000 72%)',
      '#000000'
    ].join(', '),
    previewCss:
      'radial-gradient(2px 2px at 22% 30%, rgba(255,255,255,0.75), transparent 100%), radial-gradient(2px 2px at 72% 28%, rgba(196,181,253,0.72), transparent 100%), radial-gradient(2px 2px at 54% 72%, rgba(147,197,253,0.66), transparent 100%), radial-gradient(circle at 50% 50%, rgba(107,33,217,0.22), #000000 75%)',
    lightBackgroundCss: [
      'radial-gradient(ellipse 46% 36% at 50% 42%, rgba(139, 92, 246, 0.14) 0%, transparent 72%)',
      'linear-gradient(155deg, #f8fafc 0%, #eef2ff 55%, #f1f5f9 100%)'
    ].join(', '),
    lightPreviewCss:
      'radial-gradient(circle at 50% 45%, rgba(139,92,246,0.22), transparent 65%), linear-gradient(145deg, #f8fafc 0%, #e2e8f0 100%)'
  }
];

export const AUTO_ROTATE_PRESETS: ReadonlyArray<Exclude<WallpaperPresetId, 'none' | 'custom'>> = [
  'nebula',
  'aurora',
  'sunset',
  'ocean',
  'xray_07',
  'ltpo_stars'
];

// 12-point discrete ±6px orbit stepped once per 60s (preserves LTPO 1Hz VRR, zero 60fps loop)
export const WALLPAPER_ORBIT_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [3, 0],
  [6, 2],
  [6, 5],
  [3, 6],
  [0, 5],
  [-3, 6],
  [-6, 4],
  [-6, 0],
  [-5, -4],
  [-2, -6],
  [3, -5]
];

// 9-point discrete ±24px X / ±16px Y minute-synced drift for Fullscreen Wallpaper Clock
export const CLOCK_DRIFT_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [18, -10],
  [24, 6],
  [12, 16],
  [-10, 14],
  [-24, 4],
  [-20, -12],
  [-4, -16],
  [14, -14]
];

const AUTOROTATE_KEY = 'jycast_wp_autorotate_v1';
const LIVEMOTION_KEY = 'jycast_wp_livemotion_v1';

let orbitIdx = 0;
let orbitTimer: number | null = null;
let autoRotateTimer: number | null = null;
let autoRotateCallback: ((patch: { wallpaper: WallpaperPresetId; activeWallpaperId?: string }) => void) | null = null;
let lastAppliedConfig: PortalConfig | null = null;
let lastIsCastRoute = false;
let cachedAlbum: WallpaperAlbumItem[] = [];
let overlayPausedVideo = false;
let overlayInteractiveStage = false;
let overlayStageMode: 'none' | 'scene' | 'ambient' = 'none';
let currentVideoSrc = '';
let currentBgCss = '';
let cachedHtmlConfigured = false;
let cachedHtmlVersion = 0;
let cachedCarGlbConfigured = false;
let cachedCarGlbVersion = 0;

export function setInteractiveHostMeta(meta: {
  htmlConfigured: boolean;
  htmlVersion: number;
  customCarModelConfigured: boolean;
  customCarModelVersion: number;
}): void {
  const changed =
    cachedHtmlConfigured !== meta.htmlConfigured ||
    cachedHtmlVersion !== meta.htmlVersion ||
    cachedCarGlbConfigured !== meta.customCarModelConfigured ||
    cachedCarGlbVersion !== meta.customCarModelVersion;
  cachedHtmlConfigured = meta.htmlConfigured;
  cachedHtmlVersion = meta.htmlVersion;
  cachedCarGlbConfigured = meta.customCarModelConfigured;
  cachedCarGlbVersion = meta.customCarModelVersion;
  if (changed && lastAppliedConfig && isInteractiveOverlayActive(lastAppliedConfig.interactiveOverlay)) {
    applyWallpaperState(lastAppliedConfig, lastIsCastRoute);
  }
}

export function notifyInteractiveNowPlaying(info: NowPlayingInfo | null): void {
  interactiveWallpaperManager.setNowPlaying(info);
}

export function setInteractiveFullscreenStage(
  active: boolean,
  mode: 'scene' | 'ambient' = 'scene'
): void {
  overlayInteractiveStage = active;
  overlayStageMode = active ? mode : 'none';
  document.body.classList.toggle('pf-interactive-active', active);
  document.body.classList.toggle('pf-scene-active', active && mode === 'scene');
  document.body.classList.toggle('pf-ambient-active', active && mode === 'ambient');
  interactiveWallpaperManager.setFullscreenStage(active);
  if (lastAppliedConfig) {
    applyWallpaperState(lastAppliedConfig, lastIsCastRoute);
  }
}

export function setWallpaperAlbum(items: WallpaperAlbumItem[]): void {
  cachedAlbum = Array.isArray(items) ? items.filter((i) => i && typeof i.id === 'string' && i.id.length > 0) : [];
}

export function getWallpaperAlbum(): WallpaperAlbumItem[] {
  return cachedAlbum;
}

export function isVideoWallpaperItem(item?: WallpaperAlbumItem | null): boolean {
  return item?.mediaType === 'video';
}

export function isGifWallpaperItem(item?: WallpaperAlbumItem | null): boolean {
  return item?.mediaType === 'gif' || item?.mediaType === 'animated_webp';
}

export function isAnimatedWebpWallpaperItem(item?: WallpaperAlbumItem | null): boolean {
  return item?.mediaType === 'animated_webp';
}

export function resolveActiveAlbumItem(config: Pick<PortalConfig, 'wallpaper' | 'activeWallpaperId'>): WallpaperAlbumItem | undefined {
  if (config.wallpaper !== 'custom' || cachedAlbum.length === 0) return undefined;
  if (config.activeWallpaperId) {
    const found = cachedAlbum.find((i) => i.id === config.activeWallpaperId);
    if (found) return found;
  }
  return cachedAlbum[0];
}

export function buildWallpaperPhotoUrl(id?: string, version?: number, thumb = false): string {
  const qs = new URLSearchParams();
  if (id) qs.set('id', id);
  if (version) qs.set('v', String(version));
  if (thumb) qs.set('thumb', '1');
  const query = qs.toString();
  return appendPinQuery(query ? `/api/wallpaper?${query}` : '/api/wallpaper');
}

export function getWallpaperPreset(id: WallpaperPresetId): WallpaperPresetMeta | undefined {
  return WALLPAPER_PRESETS.find((p) => p.id === id);
}

export function getWallpaperLabel(id: WallpaperPresetId, overlay?: InteractiveOverlayId): string {
  const base = id === 'custom' ? '动态相册' : getWallpaperPreset(id)?.name || '默认光场';
  if (isInteractiveOverlayActive(overlay)) {
    const ov = getInteractiveOverlayMeta(overlay)?.shortName || '特效';
    return id === 'none' ? ov : `${base} · ${ov}`;
  }
  return base;
}

export function getWallpaperAutoRotate(): boolean {
  return safeLocalStorage.getItem(AUTOROTATE_KEY) === '1';
}

export function setWallpaperAutoRotate(enabled: boolean): void {
  safeLocalStorage.setItem(AUTOROTATE_KEY, enabled ? '1' : '0');
  syncAutoRotateTimer();
}

export function getWallpaperLiveMotion(): boolean {
  return safeLocalStorage.getItem(LIVEMOTION_KEY) === '1';
}

export function setWallpaperLiveMotion(enabled: boolean): void {
  safeLocalStorage.setItem(LIVEMOTION_KEY, enabled ? '1' : '0');
  if (lastAppliedConfig) {
    applyWallpaperState(lastAppliedConfig, lastIsCastRoute);
  }
}

export function setWallpaperVideoPausedForOverlay(paused: boolean): void {
  overlayPausedVideo = paused;
  const video = document.getElementById('cosWallpaperVideo') as HTMLVideoElement | null;
  if (!video) return;
  if (paused) {
    video.pause();
  } else if (video.style.display !== 'none' && currentVideoSrc && !lastIsCastRoute) {
    void video.play().catch(() => {});
  }
}

export function computeWallpaperScrimCss(dim: number, isLightOrTheme: boolean | WebTheme): string {
  const clamped = Math.max(0, Math.min(85, Math.round(dim)));
  const theme: WebTheme =
    typeof isLightOrTheme === 'boolean' ? (isLightOrTheme ? 'light' : 'dark') : isLightOrTheme;

  if (theme === 'light') {
    // 冰透凝霜：适度冰白轻雾蒙层，既透出柔和壁纸色温，又确保深藏青字清晰锐利
    const alpha = Math.min(0.76, Math.max(0.32, 0.24 + (clamped / 100) * 0.56));
    return `rgba(235, 243, 253, ${alpha.toFixed(2)})`;
  }
  if (theme === 'frost') {
    // 雾影琉璃：高透毛玻璃组件自带烟熏底衬，壁纸蒙层极致轻薄，让超跑/视频壁纸直接呼吸透出
    const alpha = Math.min(0.30, Math.max(0.06, (clamped / 100) * 0.42));
    return `rgba(4, 6, 12, ${alpha.toFixed(2)})`;
  }
  const alpha = clamped / 100;
  return `rgba(4, 6, 12, ${alpha.toFixed(2)})`;
}

export function buildWallpaperBackgroundCss(config: PortalConfig, isLight = false): {
  active: boolean;
  isCustomImage: boolean;
  isVideo: boolean;
  videoUrl: string;
  bgValue: string;
} {
  if (config.wallpaper === 'none') {
    return { active: false, isCustomImage: false, isVideo: false, videoUrl: '', bgValue: '' };
  }
  if (config.wallpaper === 'custom') {
    const activeItem = resolveActiveAlbumItem(config);
    const targetId = activeItem?.id || config.activeWallpaperId || '';
    const version = config.wallpaperVersion || activeItem?.addedAt || 0;
    if (isVideoWallpaperItem(activeItem)) {
      const videoUrl = buildWallpaperPhotoUrl(targetId, version, false);
      const posterUrl = buildWallpaperPhotoUrl(targetId, version, true);
      return {
        active: true,
        isCustomImage: true,
        isVideo: true,
        videoUrl,
        bgValue: `url("${posterUrl}") center / cover no-repeat`
      };
    }
    const url = buildWallpaperPhotoUrl(targetId, version, false);
    return {
      active: true,
      isCustomImage: true,
      isVideo: false,
      videoUrl: '',
      bgValue: `url("${url}") center / cover no-repeat`
    };
  }
  const preset = getWallpaperPreset(config.wallpaper);
  const bg = isLight ? preset?.lightBackgroundCss : preset?.backgroundCss;
  if (!preset || !bg) {
    return { active: false, isCustomImage: false, isVideo: false, videoUrl: '', bgValue: '' };
  }
  return {
    active: true,
    isCustomImage: false,
    isVideo: false,
    videoUrl: '',
    bgValue: bg
  };
}

function ensureWallpaperLayerDom(): {
  layer: HTMLElement;
  bg: HTMLElement;
  video: HTMLVideoElement;
  scrim: HTMLElement;
  overlayLayer: HTMLElement;
} {
  let layer = document.getElementById('cosWallpaperLayer');
  let overlayLayer = document.getElementById('cosWallpaperOverlayLayer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'cosWallpaperLayer';
    layer.className = 'cos-wallpaper-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = `<div class="cos-wallpaper-bg" id="cosWallpaperBg"></div><video class="cos-wallpaper-video" id="cosWallpaperVideo" autoplay loop muted playsinline preload="auto"></video><div class="cos-wallpaper-scrim" id="cosWallpaperScrim"></div>`;
    document.body.insertBefore(layer, document.body.firstChild);
  }
  if (!overlayLayer) {
    overlayLayer = document.createElement('div');
    overlayLayer.id = 'cosWallpaperOverlayLayer';
    overlayLayer.className = 'cos-wallpaper-overlay-layer';
    overlayLayer.setAttribute('aria-hidden', 'true');
    overlayLayer.innerHTML = `<canvas class="cos-wallpaper-gl-canvas" id="cosWallpaperGlCanvas"></canvas><canvas class="cos-wallpaper-canvas" id="cosWallpaperCanvas"></canvas><div class="cos-wallpaper-3d-host" id="cosWallpaper3dHost"></div><div class="cos-wallpaper-html-host" id="cosWallpaperHtmlHost"></div>`;
    layer.insertAdjacentElement('afterend', overlayLayer);
    const glCanvas = overlayLayer.querySelector('#cosWallpaperGlCanvas') as HTMLCanvasElement;
    const canvas2d = overlayLayer.querySelector('#cosWallpaperCanvas') as HTMLCanvasElement;
    const car3dHost = overlayLayer.querySelector('#cosWallpaper3dHost') as HTMLElement;
    const htmlHost = overlayLayer.querySelector('#cosWallpaperHtmlHost') as HTMLElement;
    interactiveWallpaperManager.mount(glCanvas, canvas2d, car3dHost, htmlHost);
    document.addEventListener('visibilitychange', () => {
      interactiveWallpaperManager.setPaused(document.hidden || lastIsCastRoute);
      const v = document.getElementById('cosWallpaperVideo') as HTMLVideoElement | null;
      if (!v || v.style.display === 'none') return;
      if (document.hidden) v.pause();
      else if (!overlayPausedVideo && !lastIsCastRoute && currentVideoSrc) void v.play().catch(() => {});
    });
  }
  const bg = layer.querySelector('#cosWallpaperBg') as HTMLElement;
  const video = layer.querySelector('#cosWallpaperVideo') as HTMLVideoElement;
  const scrim = layer.querySelector('#cosWallpaperScrim') as HTMLElement;
  return { layer, bg, video, scrim, overlayLayer };
}

function stepOrbitOnce(): void {
  const [dx, dy] = WALLPAPER_ORBIT_POINTS[orbitIdx % WALLPAPER_ORBIT_POINTS.length];
  document.documentElement.style.setProperty('--wp-orbit-x', `${dx}px`);
  document.documentElement.style.setProperty('--wp-orbit-y', `${dy}px`);
  orbitIdx = (orbitIdx + 1) % WALLPAPER_ORBIT_POINTS.length;
}

function ensureOrbitTimer(shouldRun: boolean): void {
  if (!shouldRun) {
    if (orbitTimer !== null) {
      window.clearInterval(orbitTimer);
      orbitTimer = null;
    }
    document.documentElement.style.setProperty('--wp-orbit-x', '0px');
    document.documentElement.style.setProperty('--wp-orbit-y', '0px');
    return;
  }
  if (orbitTimer === null) {
    stepOrbitOnce();
    orbitTimer = window.setInterval(stepOrbitOnce, 60_000);
  }
}

export function registerAutoRotateHandler(
  cb: (patch: { wallpaper: WallpaperPresetId; activeWallpaperId?: string }) => void
): void {
  autoRotateCallback = cb;
  syncAutoRotateTimer();
}

export function nextAutoRotatePreset(
  current: WallpaperPresetId
): Exclude<WallpaperPresetId, 'none' | 'custom'> {
  const idx = AUTO_ROTATE_PRESETS.indexOf(current as Exclude<WallpaperPresetId, 'none' | 'custom'>);
  if (idx < 0) return AUTO_ROTATE_PRESETS[0];
  return AUTO_ROTATE_PRESETS[(idx + 1) % AUTO_ROTATE_PRESETS.length];
}

export function nextAutoRotateTarget(
  config: Pick<PortalConfig, 'wallpaper' | 'activeWallpaperId'>,
  album: readonly WallpaperAlbumItem[]
): { wallpaper: WallpaperPresetId; activeWallpaperId?: string } {
  if (config.wallpaper === 'custom' && album.length >= 2) {
    const curIdx = album.findIndex((i) => i.id === config.activeWallpaperId);
    const nextItem = album[(curIdx + 1) % album.length];
    return { wallpaper: 'custom', activeWallpaperId: nextItem.id };
  }
  return { wallpaper: nextAutoRotatePreset(config.wallpaper) };
}

function syncAutoRotateTimer(): void {
  const enabled = getWallpaperAutoRotate();
  if (!enabled) {
    if (autoRotateTimer !== null) {
      window.clearInterval(autoRotateTimer);
      autoRotateTimer = null;
    }
    return;
  }
  if (autoRotateTimer === null) {
    autoRotateTimer = window.setInterval(() => {
      if (lastIsCastRoute || !lastAppliedConfig || !autoRotateCallback) return;
      const next = nextAutoRotateTarget(lastAppliedConfig, cachedAlbum);
      autoRotateCallback(next);
    }, 300_000); // 5 minutes
  }
}

/**
 * Apply or hide the cockpit wallpaper layer.
 * Strict Cast Invariant: on /cast (isCastRoute === true), the wallpaper layer is ALWAYS hidden
 * and body.has-wallpaper is removed so hardware H.264 <video> compositing is never affected.
 */
export function applyWallpaperState(config: PortalConfig, isCastRoute: boolean): void {
  lastAppliedConfig = config;
  lastIsCastRoute = isCastRoute;

  const activeTheme = getActiveWebTheme();
  const isLight = activeTheme === 'light';
  const { layer, bg, video, scrim, overlayLayer } = ensureWallpaperLayerDom();
  const resolved = buildWallpaperBackgroundCss(config, isLight);
  const configHasOverlay = isInteractiveOverlayActive(config.interactiveOverlay);
  const hasBase = !isCastRoute && resolved.active;
  const hasOverlay = !isCastRoute && configHasOverlay;

  document.body.classList.toggle('has-wallpaper', hasBase || hasOverlay);
  document.body.classList.toggle('has-interactive-wallpaper', hasOverlay);
  layer.style.display = hasBase ? 'block' : 'none';
  overlayLayer.style.display = hasOverlay ? 'block' : 'none';
  overlayLayer.dataset.overlay = hasOverlay ? config.interactiveOverlay : 'none';
  overlayLayer.dataset.musicStyle = hasOverlay && config.interactiveOverlay === 'music' ? interactiveWallpaperManager.getOptions().musicStyle : '';

  // 1. 底层壁纸：进入 /cast 时保留静态缩略海报背景热缓存（切回座舱 0ms 零闪屏），
  // 但主动卸载后台视频壁纸 src，避免在硬解实例受限的车机 SoC 上与 60fps WebRTC H.264 争抢硬件解码器！
  if (!hasBase) {
    video.pause();
    video.style.display = 'none';
    if (currentVideoSrc) {
      video.removeAttribute('src');
      video.load();
      currentVideoSrc = '';
    }
    if (!isCastRoute) {
      currentBgCss = '';
    }
    bg.classList.remove('live-motion');
    ensureOrbitTimer(false);
  } else {
    bg.style.display = 'block';
    if (currentBgCss !== resolved.bgValue) {
      currentBgCss = resolved.bgValue;
      bg.style.background = resolved.bgValue;
    }
    bg.classList.toggle('burn-in-guard', config.wallpaperBurnInGuard);
    bg.classList.toggle('is-custom-photo', resolved.isCustomImage);
    bg.classList.toggle('live-motion', !resolved.isCustomImage && getWallpaperLiveMotion());

    if (resolved.isVideo && resolved.videoUrl) {
      video.style.display = 'block';
      video.classList.toggle('burn-in-guard', config.wallpaperBurnInGuard);
      if (currentVideoSrc !== resolved.videoUrl) {
        currentVideoSrc = resolved.videoUrl;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.src = resolved.videoUrl;
      }
      if (!overlayPausedVideo && !document.hidden) {
        void video.play().catch(() => {});
      } else {
        video.pause();
      }
    } else {
      video.pause();
      video.style.display = 'none';
      if (currentVideoSrc) {
        video.removeAttribute('src');
        video.load();
        currentVideoSrc = '';
      }
    }

    scrim.style.background =
      overlayInteractiveStage && overlayStageMode === 'scene'
        ? 'transparent'
        : computeWallpaperScrimCss(config.wallpaperDim, activeTheme);
    ensureOrbitTimer(config.wallpaperBurnInGuard);
    syncAutoRotateTimer();
  }

  // 2. 交互特效/主场景层：/cast 路由仅暂停停帧并隐藏（保留 HTML iframe 与 3D 场景热缓存），切回座舱 0ms 瞬间恢复！
  if (isCastRoute && configHasOverlay) {
    interactiveWallpaperManager.setPaused(true);
  } else if (hasOverlay && isInteractiveOverlayActive(config.interactiveOverlay)) {
    interactiveWallpaperManager.setPaused(document.hidden || isCastRoute);
    interactiveWallpaperManager.apply({
      overlay: config.interactiveOverlay,
      theme: activeTheme,
      burnInGuard: config.wallpaperBurnInGuard,
      fullscreenStage: overlayInteractiveStage,
      htmlConfigured: cachedHtmlConfigured,
      htmlVersion: cachedHtmlVersion,
      customCarModelConfigured: cachedCarGlbConfigured,
      customCarModelVersion: cachedCarGlbVersion
    });
  } else {
    interactiveWallpaperManager.apply(null);
  }
}
