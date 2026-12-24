import { describe, expect, it } from 'vitest';
import { DEFAULT_PORTAL_CONFIG, getVisibleWidgets, normalizeConfig } from './config';

describe('portal config normalization', () => {
  it('returns clean native-only default config with zero pre-installed third-party sites', () => {
    const cfg = normalizeConfig(null);
    expect(cfg.portalMode).toBe('dashboard');
    expect(cfg.wallpaper).toBe('none');
    expect(cfg.wallpaperDim).toBe(45);
    expect(cfg.wallpaperBurnInGuard).toBe(true);
    expect(cfg.widgets.length).toBe(DEFAULT_PORTAL_CONFIG.widgets.length);
    expect(cfg.widgets.map((w) => w.id)).toEqual(['cast', 'media']);
  });

  it('auto-cleans legacy default bili widget while preserving user-installed extensions and plugins', () => {
    const cfg = normalizeConfig({
      widgets: [
        { id: 'cast', type: 'cast', title: '实时投屏', enabled: true, order: 0 },
        { id: 'bili', type: 'link', title: 'B站极速版', url: 'https://m.bilibili.com', enabled: true, order: 1 },
        {
          id: 'ext_custom_1',
          type: 'link',
          title: 'Jellyfin',
          url: 'http://192.168.1.2:8096',
          openMode: 'embed',
          icon: 'film',
          enabled: true,
          order: 2
        },
        {
          id: 'plg_abc',
          type: 'plugin',
          title: '车机仪表',
          url: 'index.html',
          pluginId: 'plg_abc',
          openMode: 'embed',
          icon: 'puzzle',
          enabled: true,
          order: 3
        }
      ]
    });
    expect(cfg.widgets.map((w) => w.id)).toEqual(['cast', 'ext_custom_1', 'plg_abc']);
    expect(cfg.widgets[1].openMode).toBe('embed');
    expect(cfg.widgets[2].pluginId).toBe('plg_abc');
  });

  it('normalizes wallpaper preset and clamps dim range safely', () => {
    const cfg = normalizeConfig({
      wallpaper: 'aurora',
      wallpaperDim: 95,
      wallpaperVersion: 123456,
      wallpaperBurnInGuard: false
    });
    expect(cfg.wallpaper).toBe('aurora');
    expect(cfg.wallpaperDim).toBe(75);
    expect(cfg.wallpaperVersion).toBe(123456);
    expect(cfg.wallpaperBurnInGuard).toBe(false);
  });

  it('filters disabled widgets and sorts by order', () => {
    const cfg = normalizeConfig({
      portalMode: 'dashboard',
      widgets: [
        { id: 'b', type: 'link', title: 'B', enabled: true, order: 5 },
        { id: 'c', type: 'link', title: 'C', enabled: false, order: 1 },
        { id: 'a', type: 'cast', title: 'A', enabled: true, order: 2 }
      ]
    });
    const visible = getVisibleWidgets(cfg);
    expect(visible.map((w) => w.id)).toEqual(['a', 'b']);
  });
});
