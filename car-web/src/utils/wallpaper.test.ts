import { describe, expect, it } from 'vitest';
import { DEFAULT_PORTAL_CONFIG } from './config';
import {
  buildWallpaperBackgroundCss,
  CLOCK_DRIFT_OFFSETS,
  computeWallpaperScrimCss,
  nextAutoRotatePreset,
  WALLPAPER_ORBIT_POINTS,
  WALLPAPER_PRESETS
} from './wallpaper';

describe('wallpaper utils & LTPO burn-in guards', () => {
  it('provides 6 curated built-in presets including pure-black ltpo_stars', () => {
    expect(WALLPAPER_PRESETS.map((p) => p.id)).toEqual([
      'none',
      'nebula',
      'aurora',
      'sunset',
      'ocean',
      'ltpo_stars'
    ]);
  });

  it('builds inactive background for none, gradient for presets, and versioned URL for custom', () => {
    expect(buildWallpaperBackgroundCss({ ...DEFAULT_PORTAL_CONFIG, wallpaper: 'none' }).active).toBe(false);

    const nebula = buildWallpaperBackgroundCss({ ...DEFAULT_PORTAL_CONFIG, wallpaper: 'nebula' });
    expect(nebula.active).toBe(true);
    expect(nebula.isCustomImage).toBe(false);
    expect(nebula.bgValue).toContain('radial-gradient');

    const custom = buildWallpaperBackgroundCss({
      ...DEFAULT_PORTAL_CONFIG,
      wallpaper: 'custom',
      wallpaperVersion: 1735000
    });
    expect(custom.active).toBe(true);
    expect(custom.isCustomImage).toBe(true);
    expect(custom.bgValue).toContain('/api/wallpaper?v=1735000');
  });

  it('keeps wallpaper orbit within ±6px and clock drift within ±24px/±16px', () => {
    for (const [dx, dy] of WALLPAPER_ORBIT_POINTS) {
      expect(Math.abs(dx)).toBeLessThanOrEqual(6);
      expect(Math.abs(dy)).toBeLessThanOrEqual(6);
    }
    for (const [dx, dy] of CLOCK_DRIFT_OFFSETS) {
      expect(Math.abs(dx)).toBeLessThanOrEqual(24);
      expect(Math.abs(dy)).toBeLessThanOrEqual(16);
    }
  });

  it('computes high-contrast scrims for both dark and light modes and cycles auto-rotate presets', () => {
    expect(computeWallpaperScrimCss(45, false)).toBe('rgba(4, 6, 12, 0.45)');
    expect(computeWallpaperScrimCss(45, true)).toContain('rgba(244, 246, 251,');
    expect(nextAutoRotatePreset('none')).toBe('nebula');
    expect(nextAutoRotatePreset('nebula')).toBe('aurora');
    expect(nextAutoRotatePreset('ltpo_stars')).toBe('nebula');
  });
});
