export type PortalMode = 'dashboard' | 'custom_site';

export type WidgetType = 'cast' | 'media' | 'custom' | 'link';

export interface PortalWidget {
  id: string;
  type: WidgetType;
  title: string;
  subtitle?: string;
  url?: string;
  color?: string;
  enabled: boolean;
  order: number;
}

export type InteractiveWallpaperId = 'ia_fluid' | 'ia_weather' | 'ia_music' | 'ia_car' | 'ia_html';

export type WallpaperPresetId =
  | 'none'
  | 'nebula'
  | 'aurora'
  | 'sunset'
  | 'ocean'
  | 'ltpo_stars'
  | 'custom'
  | InteractiveWallpaperId;

export type InteractiveWeatherMode = 'auto' | 'clear' | 'rain' | 'aurora' | 'snow';
export type InteractiveCarColor = 'purple' | 'ice' | 'silver' | 'cyan' | 'obsidian';

export interface InteractiveWallpaperOptions {
  weatherMode: InteractiveWeatherMode;
  carColor: InteractiveCarColor;
  carLights: boolean;
  carWindTunnel: boolean;
}

export interface WallpaperAlbumItem {
  id: string;
  addedAt: number;
  mediaType?: 'image' | 'video' | 'gif';
  ext?: string;
  mimeType?: string;
}

export interface PortalConfig {
  portalMode: PortalMode;
  theme: 'frost' | 'light' | 'dark' | 'amoled';
  showClock: boolean;
  showStatusBar: boolean;
  customSiteEntry: string;
  wallpaper: WallpaperPresetId;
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
  casting: boolean;
  videoMode?: 'webrtc' | 'ws_fmp4';
  audioEnabled: boolean;
  audioMode: 'webrtc' | 'ws_pcm';
  controlEnabled: boolean;
  sourceName: string;
  customSiteConfigured: boolean;
  wallpaperConfigured?: boolean;
  wallpaperCount?: number;
  interactiveHtmlConfigured?: boolean;
  interactiveHtmlName?: string;
  interactiveHtmlVersion?: number;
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

export type ControlMessage =
  | { t: 'touch'; action: 'down' | 'move' | 'up'; x: number; y: number; id: number }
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
