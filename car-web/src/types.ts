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

export interface PortalConfig {
  portalMode: PortalMode;
  theme: 'dark' | 'light' | 'amoled';
  showClock: boolean;
  showStatusBar: boolean;
  customSiteEntry: string;
  widgets: PortalWidget[];
}

export interface HostInfo {
  platform: 'macos' | 'android' | 'mock';
  deviceName: string;
  version: string;
  port: number;
  ips: string[];
  casting: boolean;
  audioEnabled: boolean;
  audioMode: 'webrtc' | 'ws_pcm';
  controlEnabled: boolean;
  sourceName: string;
  customSiteConfigured: boolean;
  connectedClients: number;
  pinRequired?: boolean;
  advancedEnabled?: boolean;
  shizukuReady?: boolean;
  virtualMode?: boolean;
  virtualDisplayId?: number;
  virtualDpi?: number;
  screenOff?: boolean;
}

export interface LaunchableApp {
  packageName: string;
  activityName: string;
  label: string;
  color: string;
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
