import type { AmbientOverlayId, AudioRoute, HostInfo, InteractiveOverlayId, PortalConfig, WallpaperPresetId } from '../types';
import { DEFAULT_PORTAL_CONFIG, normalizeConfig } from '../utils/config';

export type CockpitRoute = '/portal' | '/cast' | '/media' | '/carlink';

export function resolveInitialRoute(pathname: string, search: string): CockpitRoute {
  try {
    const entry = new URLSearchParams(search).get('entry');
    if (entry === 'carlink') return '/carlink';
    if (entry === 'cast') return '/cast';
    if (entry === 'media') return '/media';
  } catch { /* ignore */ }
  // 冷启动默认一律进入座舱首页（避免车机浏览器恢复上次的 /cast 或 /carlink）
  if (pathname.startsWith('/media')) return '/media';
  return '/portal';
}

export type StoreSlice = 'theme' | 'wallpaper' | 'status' | 'audio' | 'album' | 'widgets';

export interface CockpitState {
  config: PortalConfig;
  info: HostInfo | null;
  wsConnected: boolean;
  audioRoute: AudioRoute;
  audioBlocked: boolean;
  audioCapturing: boolean;
  route: CockpitRoute;
  albumRev: number;
}

type Listener = (state: CockpitState) => void;

export function isStandaloneSceneOverlay(id: InteractiveOverlayId | undefined): id is 'car' | 'html' {
  return id === 'car' || id === 'html';
}

export function isAmbientOverlay(id: InteractiveOverlayId | undefined): id is Exclude<AmbientOverlayId, 'none'> {
  return id === 'weather' || id === 'music' || id === 'fluid';
}

/**
 * 清晰二分壁纸模型（主壁纸四选一 + 氛围叠层按需叠在光场/相册上）：
 * - 选光场预设或相册照片/视频时，若当前是 3D/HTML 独立主场景，自动切出该场景（保留光场/相册本身已选的雨雾/RGB/流体叠层）；
 * - 选 3D 车模或 HTML 活壁纸时，直接切为独立主场景（不再叠加雨雾/RGB/流体）；
 * - 选氛围叠层（雨雾/RGB/流体）时，若当前是 3D/HTML，则回到最近的光场/相册底图再叠加该特效。
 */
export function buildPrimaryWallpaperPatch(
  current: Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId'>,
  target:
    | { kind: 'preset'; wallpaper: Exclude<WallpaperPresetId, 'custom'> }
    | { kind: 'album'; photoId: string }
    | { kind: 'scene'; scene: 'car' | 'html' }
    | { kind: 'ambient'; overlay: AmbientOverlayId }
): Partial<Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId'>> {
  if (target.kind === 'scene') {
    return { interactiveOverlay: target.scene };
  }
  if (target.kind === 'preset') {
    const patch: Partial<Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId'>> = {
      wallpaper: target.wallpaper
    };
    if (isStandaloneSceneOverlay(current.interactiveOverlay)) {
      patch.interactiveOverlay = 'none';
    }
    return patch;
  }
  if (target.kind === 'album') {
    const patch: Partial<Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId'>> = {
      wallpaper: 'custom',
      activeWallpaperId: target.photoId
    };
    if (isStandaloneSceneOverlay(current.interactiveOverlay)) {
      patch.interactiveOverlay = 'none';
    }
    return patch;
  }
  // target.kind === 'ambient'
  return { interactiveOverlay: target.overlay };
}

/**
 * 单一响应式状态中心（零框架体积膨胀）：
 * - 按 Slice 细粒度通知，彻底消灭全量 innerHTML 重绘闪屏；
 * - 内置结构化 Diff Guard，过滤服务端回声 config_updated / 重复状态推送。
 */
export class CockpitStore {
  private state: CockpitState = {
    config: structuredClone(DEFAULT_PORTAL_CONFIG),
    info: null,
    wsConnected: false,
    audioRoute: 'phone',
    audioBlocked: false,
    audioCapturing: false,
    route: '/portal',
    albumRev: 0
  };

  private readonly listeners: Record<StoreSlice, Set<Listener>> = {
    theme: new Set(),
    wallpaper: new Set(),
    status: new Set(),
    audio: new Set(),
    album: new Set(),
    widgets: new Set()
  };

  getState(): Readonly<CockpitState> {
    return this.state;
  }

  subscribe(slices: StoreSlice | StoreSlice[], listener: Listener): () => void {
    const list = Array.isArray(slices) ? slices : [slices];
    for (const s of list) this.listeners[s].add(listener);
    return () => {
      for (const s of list) this.listeners[s].delete(listener);
    };
  }

  setRoute(route: CockpitRoute): void {
    if (this.state.route === route) return;
    this.state = { ...this.state, route };
    this.emit(['status']);
  }

  setWsConnected(connected: boolean): void {
    if (this.state.wsConnected === connected) return;
    this.state = { ...this.state, wsConnected: connected };
    this.emit(['status']);
  }

  setConfig(raw: Partial<PortalConfig>): StoreSlice[] {
    const next = normalizeConfig({ ...this.state.config, ...raw });
    const prev = this.state.config;
    const changed: StoreSlice[] = [];

    if (prev.theme !== next.theme) {
      changed.push('theme');
    }
    if (
      prev.wallpaper !== next.wallpaper ||
      prev.interactiveOverlay !== next.interactiveOverlay ||
      prev.activeWallpaperId !== next.activeWallpaperId ||
      prev.wallpaperDim !== next.wallpaperDim ||
      prev.wallpaperVersion !== next.wallpaperVersion ||
      prev.wallpaperBurnInGuard !== next.wallpaperBurnInGuard
    ) {
      changed.push('wallpaper');
    }
    if (
      prev.portalMode !== next.portalMode ||
      prev.showClock !== next.showClock ||
      prev.showStatusBar !== next.showStatusBar ||
      prev.customSiteEntry !== next.customSiteEntry ||
      JSON.stringify(prev.widgets) !== JSON.stringify(next.widgets)
    ) {
      changed.push('widgets');
    }

    if (changed.length === 0) return changed;
    this.state = { ...this.state, config: next };
    this.emit(changed);
    return changed;
  }

  setInfo(info: HostInfo | null): void {
    const prev = this.state.info;
    const nextAudioRoute: AudioRoute =
      info?.audioRoute === 'car' || info?.audioRoute === 'phone'
        ? info.audioRoute
        : this.state.audioRoute;
    const nextAudioCap = Boolean(info?.audioEnabled);

    const statusChanged =
      prev?.casting !== info?.casting ||
      prev?.virtualMode !== info?.virtualMode ||
      prev?.shizukuReady !== info?.shizukuReady ||
      prev?.advancedEnabled !== info?.advancedEnabled ||
      prev?.deviceName !== info?.deviceName ||
      prev?.sourceName !== info?.sourceName ||
      prev?.virtualDpi !== info?.virtualDpi ||
      prev?.forceLandscape !== info?.forceLandscape ||
      prev?.screenOff !== info?.screenOff ||
      prev?.appsAvailable !== info?.appsAvailable ||
      prev?.customSiteConfigured !== info?.customSiteConfigured ||
      prev?.interactiveHtmlConfigured !== info?.interactiveHtmlConfigured ||
      prev?.interactiveHtmlVersion !== info?.interactiveHtmlVersion ||
      prev?.customCarModelConfigured !== info?.customCarModelConfigured ||
      prev?.customCarModelVersion !== info?.customCarModelVersion ||
      prev?.pinRequired !== info?.pinRequired ||
      prev?.wallpaperCount !== info?.wallpaperCount ||
      prev?.supportsCarLink !== info?.supportsCarLink ||
      prev?.carLinkActive !== info?.carLinkActive ||
      prev?.carLinkSourceName !== info?.carLinkSourceName ||
      prev === null !== (info === null);

    const audioChanged =
      this.state.audioRoute !== nextAudioRoute || this.state.audioCapturing !== nextAudioCap;

    this.state = {
      ...this.state,
      info,
      audioRoute: nextAudioRoute,
      audioCapturing: nextAudioCap
    };

    const slices: StoreSlice[] = [];
    if (statusChanged) slices.push('status');
    if (audioChanged) slices.push('audio');
    if (slices.length > 0) this.emit(slices);
  }

  setAudioState(patch: Partial<Pick<CockpitState, 'audioRoute' | 'audioBlocked' | 'audioCapturing'>>): void {
    const nextRoute = patch.audioRoute ?? this.state.audioRoute;
    const nextBlocked = patch.audioBlocked ?? this.state.audioBlocked;
    const nextCap = patch.audioCapturing ?? this.state.audioCapturing;
    if (
      nextRoute === this.state.audioRoute &&
      nextBlocked === this.state.audioBlocked &&
      nextCap === this.state.audioCapturing
    ) {
      return;
    }
    this.state = {
      ...this.state,
      audioRoute: nextRoute,
      audioBlocked: nextBlocked,
      audioCapturing: nextCap
    };
    this.emit(['audio']);
  }

  bumpAlbumRev(): void {
    this.state = { ...this.state, albumRev: this.state.albumRev + 1 };
    this.emit(['album']);
  }

  private emit(slices: StoreSlice[]): void {
    const invoked = new Set<Listener>();
    for (const s of slices) {
      for (const fn of this.listeners[s]) {
        if (!invoked.has(fn)) {
          invoked.add(fn);
          fn(this.state);
        }
      }
    }
  }
}

export const cockpitStore = new CockpitStore();
