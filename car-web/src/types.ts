export type PortalMode = 'dashboard' | 'custom_site';

export type WidgetType = 'cast' | 'media' | 'custom' | 'link' | 'plugin';

export type WidgetOpenMode = 'embed' | 'tab';

export interface PortalWidget {
  id: string;
  type: WidgetType;
  title: string;
  subtitle?: string;
  url?: string;
  color?: string;
  enabled: boolean;
  order: number;
  openMode?: WidgetOpenMode;
  pluginId?: string;
  icon?: string;
}

export type InteractiveOverlayId = 'none' | 'fluid' | 'weather' | 'music' | 'car' | 'html';
export type AmbientOverlayId = 'none' | 'weather' | 'music' | 'fluid';
export type PrimarySceneId = 'car' | 'html';
export type AudioRoute = 'car' | 'phone';

/** @deprecated Legacy v1.10.0 combined IDs — auto-migrated into interactiveOverlay by normalizeConfig */
export type InteractiveWallpaperId = 'ia_fluid' | 'ia_weather' | 'ia_music' | 'ia_car' | 'ia_html';

export type WallpaperPresetId =
  | 'none'
  | 'nebula'
  | 'aurora'
  | 'sunset'
  | 'ocean'
  | 'xray_07'
  | 'ltpo_stars'
  | 'custom';

export type InteractiveWeatherMode = 'auto' | 'clear' | 'rain' | 'aurora' | 'snow';
export type InteractiveCarColor = 'purple' | 'white' | 'orange' | 'obsidian' | 'ice';
export type MusicVisualizerStyle = 'rgb_border' | 'rgb_led_bar' | 'side_pillars' | 'vinyl_halo' | 'silk_wave';
export type MusicVisualizerPalette = 'rainbow_rgb' | 'cover_sync' | 'ice_cyan' | 'jiyue_purple' | 'sunset_gold';
export type JiyueCarModelId = 'jiyue_07' | 'jiyue_01' | 'custom_glb';
export type CarStudioLighting = 'cyber_night' | 'glacier_day' | 'sunset_gold';

export interface InteractiveWallpaperOptions {
  weatherMode: InteractiveWeatherMode;
  fluidIntensity: number;
  musicStyle: MusicVisualizerStyle;
  musicPalette: MusicVisualizerPalette;
  musicIntensity: number;
  carModel: JiyueCarModelId;
  carColor: InteractiveCarColor;
  carStudioLighting: CarStudioLighting;
  carLights: boolean;
  carAiPulse: boolean;
  carSpoilerUp: boolean;
  carWindTunnel: boolean;
  carBackdrop: 'transparent' | 'studio';
}

export interface WallpaperAlbumItem {
  id: string;
  addedAt: number;
  mediaType?: 'image' | 'video' | 'gif' | 'animated_webp';
  ext?: string;
  mimeType?: string;
}

export interface PortalConfig {
  portalMode: PortalMode;
  theme: 'frost' | 'light' | 'dark' | 'amoled' | 'pixel3d';
  showClock: boolean;
  showStatusBar: boolean;
  customSiteEntry: string;
  wallpaper: WallpaperPresetId;
  interactiveOverlay: InteractiveOverlayId;
  activeWallpaperId: string;
  wallpaperDim: number;
  wallpaperVersion: number;
  wallpaperBurnInGuard: boolean;
  widgets: PortalWidget[];
}

export interface HostInfo {
  platform: 'android' | 'ios' | 'mock';
  deviceName: string;
  version: string;
  port: number;
  ips: string[];
  fixedUrl?: string;
  mdnsHost?: string;
  hotspotActive?: boolean;
  casting: boolean;
  videoMode?: 'webrtc' | 'ws_fmp4';
  audioEnabled: boolean;
  audioRoute?: AudioRoute;
  audioMode: 'webrtc' | 'ws_pcm';
  controlEnabled: boolean;
  sourceName: string;
  customSiteConfigured: boolean;
  wallpaperConfigured?: boolean;
  wallpaperCount?: number;
  interactiveHtmlConfigured?: boolean;
  interactiveHtmlName?: string;
  interactiveHtmlVersion?: number;
  customCarModelConfigured?: boolean;
  customCarModelName?: string;
  customCarModelVersion?: number;
  connectedClients: number;
  pinRequired?: boolean;
  appsAvailable?: boolean;
  overlayPermGranted?: boolean;
  advancedEnabled?: boolean;
  shizukuReady?: boolean;
  virtualMode?: boolean;
  virtualDisplayId?: number;
  virtualDpi?: number;
  forceLandscape?: boolean;
  screenOff?: boolean;
  screenOffMode?: 'off' | 'hardware' | 'blackout';
  virtualLayout?: 'single' | '60_40' | '50_50' | '70_30';
  virtualLeftPkg?: string;
  virtualRightPkg?: string;
  supportsCarLink?: boolean;
  carLinkActive?: boolean;
  carLinkSourceName?: string;
  autoArrivalMode?: 'portal' | 'carlink' | 'virtual_cast';
}

export interface CarLinkStateDTO {
  active: boolean;
  stage: string;
  statusText: string;
  sourceId: string;
  detectedSourceName: string;
  detectedSourceAvailable: boolean;
  width: number;
  height: number;
  fps: number;
  browserConnected: boolean;
  browserAudioEnabled: boolean;
  opusRedActive: boolean;
  videoFrames: number;
  audioFrames: number;
  lastError?: string | null;
}

export interface LaunchableApp {
  packageName: string;
  activityName: string;
  label: string;
  color: string;
  category?: 'nav' | 'music' | 'video' | 'browser' | 'landscape' | 'other';
  categoryLabel?: string;
  landscapeFriendly?: boolean;
  portraitLocked?: boolean;
  carEdition?: boolean;
}

export interface NowPlayingInfo {
  active: boolean;
  playing: boolean;
  title: string;
  artist: string;
  packageName: string;
  positionMs?: number;
  durationMs?: number;
  artworkUrl?: string;
}

export interface MediaRoot {
  id: string;
  name: string;
}

export interface MediaItem {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  kind: 'dir' | 'video' | 'audio' | 'other';
  mime?: string;
}

export interface MediaListResponse {
  rootId: string;
  path: string;
  items: MediaItem[];
}

export interface VirtualTaskInfo {
  displayId: number;
  taskId: number;
  packageName: string;
  label: string;
  color: string;
  windowingMode: number;
  portraitLocked?: boolean;
}

export interface VirtualDesktopState {
  virtualDisplayId: number;
  width: number;
  height: number;
  dpi: number;
  layout: 'single' | '60_40' | '50_50' | '70_30';
  leftPkg: string;
  rightPkg: string;
  screenOff: boolean;
  screenOffMode: 'off' | 'hardware' | 'blackout';
  phoneForegroundTask?: VirtualTaskInfo | null;
  virtualTasks: VirtualTaskInfo[];
  perAppDpi: Record<string, number>;
}

export interface TouchPointerPoint {
  id: number;
  x: number;
  y: number;
}

export type ControlMessage =
  | { t: 'touch'; action: 'down' | 'move' | 'up' | 'cancel'; x: number; y: number; id: number }
  | {
      t: 'multi_touch';
      action: 'down' | 'pointer_down' | 'move' | 'pointer_up' | 'up' | 'cancel';
      actionIndex: number;
      pointers: TouchPointerPoint[];
    }
  | { t: 'wheel'; dx: number; dy: number; x: number; y: number }
  | {
      t: 'key';
      code:
        | 'BACK'
        | 'HOME'
        | 'RECENTS'
        | 'VOL_UP'
        | 'VOL_DOWN'
        | 'MUTE'
        | 'MEDIA_PREV'
        | 'MEDIA_PLAY_PAUSE'
        | 'MEDIA_NEXT'
        | 'PASTE'
        | 'ESC'
        | 'SPACE';
    };
