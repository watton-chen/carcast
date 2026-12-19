import { describe, expect, it } from 'vitest';
import { DEFAULT_PORTAL_CONFIG, getVisibleWidgets, normalizeConfig } from './config';

describe('portal config normalization', () => {
  it('returns default config on null/undefined with wallpaper burn-in guard enabled', () => {
    const cfg = normalizeConfig(null);
    expect(cfg.portalMode).toBe('dashboard');
    expect(cfg.wallpaper).toBe('none');
    expect(cfg.wallpaperDim).toBe(45);
    expect(cfg.wallpaperBurnInGuard).toBe(true);
    expect(cfg.widgets.length).toBe(DEFAULT_PORTAL_CONFIG.widgets.length);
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
