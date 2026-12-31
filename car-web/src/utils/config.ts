import type { InteractiveOverlayId, PortalConfig, PortalWidget, WallpaperPresetId } from '../types';

const VALID_WALLPAPERS = new Set<WallpaperPresetId>([
  'none',
  'nebula',
  'aurora',
  'sunset',
  'ocean',
  'xray_07',
  'ltpo_stars',
  'custom'
]);

const VALID_OVERLAYS = new Set<InteractiveOverlayId>([
  'none',
  'fluid',
  'weather',
  'music',
  'car',
  'html'
]);

const LEGACY_IA_TO_OVERLAY: Record<string, InteractiveOverlayId> = {
  ia_fluid: 'fluid',
  ia_weather: 'weather',
  ia_music: 'music',
  ia_car: 'car',
  ia_html: 'html'
};

export const DEFAULT_PORTAL_CONFIG: PortalConfig = {
  portalMode: 'dashboard',
  theme: 'dark',
  showClock: true,
  showStatusBar: true,
  customSiteEntry: 'index.html',
  wallpaper: 'none',
  interactiveOverlay: 'none',
  activeWallpaperId: '',
  wallpaperDim: 45,
  wallpaperVersion: 0,
  wallpaperBurnInGuard: true,
  widgets: [
    {
      id: 'cast',
      type: 'cast',
      title: '实时投屏',
      subtitle: '低延迟音画同步 + 触摸反控',
      color: '#0284c7',
      enabled: true,
      order: 0
    },
    {
      id: 'media',
      type: 'media',
      title: '本地影音库',
      subtitle: '60fps 硬件直解播放',
      color: '#16a34a',
      enabled: true,
      order: 1
    }
  ]
};

/**
 * 识别并自动清理旧版系统默认预装且未修改的「B站极速版」入口（v2.2.0 起桌面保持原生纯净，零预装第三方站点）
 */
export function isLegacyDefaultBiliWidget(w: Partial<PortalWidget>): boolean {
  return w.id === 'bili' && w.type === 'link' && (w.url === 'https://m.bilibili.com' || w.url === 'https://m.bilibili.com/');
}

export function normalizeConfig(input: Partial<PortalConfig> | null | undefined): PortalConfig {
  if (!input || typeof input !== 'object') {
    return structuredClone(DEFAULT_PORTAL_CONFIG);
  }
  const widgets: PortalWidget[] = Array.isArray(input.widgets)
    ? input.widgets
        .filter((w): w is PortalWidget => Boolean(w && typeof w.id === 'string' && typeof w.title === 'string'))
        .filter((w) => !isLegacyDefaultBiliWidget(w))
        .map((w, idx) => ({
          id: w.id,
          type: w.type ?? 'link',
          title: w.title,
          subtitle: w.subtitle ?? '',
          url: w.url,
          color: w.color || '#6b21d9',
          enabled: w.enabled !== false,
          order: typeof w.order === 'number' ? w.order : idx,
          openMode: w.openMode === 'tab' ? ('tab' as const) : w.openMode === 'embed' ? ('embed' as const) : undefined,
          pluginId: typeof w.pluginId === 'string' && w.pluginId.trim() ? w.pluginId.trim() : undefined,
          icon: typeof w.icon === 'string' && w.icon.trim() ? w.icon.trim() : undefined
        }))
        .sort((a, b) => a.order - b.order)
    : structuredClone(DEFAULT_PORTAL_CONFIG.widgets);

  const rawWpStr = typeof input.wallpaper === 'string' ? input.wallpaper : '';
  const legacyOverlay = LEGACY_IA_TO_OVERLAY[rawWpStr];
  const wallpaper: WallpaperPresetId = VALID_WALLPAPERS.has(rawWpStr as WallpaperPresetId)
    ? (rawWpStr as WallpaperPresetId)
    : 'none';
  const rawOverlay = typeof input.interactiveOverlay === 'string' ? (input.interactiveOverlay as InteractiveOverlayId) : undefined;
  const interactiveOverlay: InteractiveOverlayId =
    rawOverlay && VALID_OVERLAYS.has(rawOverlay)
      ? rawOverlay
      : legacyOverlay ?? 'none';
  const activeWallpaperId = typeof input.activeWallpaperId === 'string' ? input.activeWallpaperId.trim() : '';
  const rawDim = typeof input.wallpaperDim === 'number' && Number.isFinite(input.wallpaperDim) ? input.wallpaperDim : 45;
  const wallpaperDim = Math.max(20, Math.min(75, Math.round(rawDim)));
  const wallpaperVersion = typeof input.wallpaperVersion === 'number' && Number.isFinite(input.wallpaperVersion) ? input.wallpaperVersion : 0;

  return {
    portalMode: input.portalMode === 'custom_site' ? 'custom_site' : 'dashboard',
    theme:
      input.theme === 'frost'
        ? 'frost'
        : input.theme === 'amoled'
          ? 'amoled'
          : input.theme === 'pixel3d'
            ? 'pixel3d'
            : input.theme === 'light'
              ? 'light'
              : 'dark',
    showClock: input.showClock !== false,
    showStatusBar: input.showStatusBar !== false,
    customSiteEntry: typeof input.customSiteEntry === 'string' && input.customSiteEntry.trim()
      ? input.customSiteEntry.trim()
      : 'index.html',
    wallpaper,
    interactiveOverlay,
    activeWallpaperId,
    wallpaperDim,
    wallpaperVersion,
    wallpaperBurnInGuard: input.wallpaperBurnInGuard !== false,
    widgets
  };
}

export function getVisibleWidgets(config: PortalConfig): PortalWidget[] {
  return [...config.widgets].filter((w) => w.enabled).sort((a, b) => a.order - b.order);
}
