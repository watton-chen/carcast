import { describe, expect, it } from 'vitest';
import { DEFAULT_PORTAL_CONFIG } from './config';
import {
  buildWallpaperBackgroundCss,
  buildWallpaperPhotoUrl,
  CLOCK_DRIFT_OFFSETS,
  computeWallpaperScrimCss,
  isGifWallpaperItem,
  isVideoWallpaperItem,
  nextAutoRotatePreset,
  nextAutoRotateTarget,
  setWallpaperAlbum,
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
      'xray_07',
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

  it('computes high-contrast scrims for dark, light, and translucent frost modes and cycles auto-rotate presets', () => {
    expect(computeWallpaperScrimCss(45, false)).toBe('rgba(4, 6, 12, 0.45)');
    expect(computeWallpaperScrimCss(45, true)).toContain('rgba(235, 243, 253,');
    expect(computeWallpaperScrimCss(45, 'frost')).toBe('rgba(4, 6, 12, 0.19)');
    expect(nextAutoRotatePreset('none')).toBe('nebula');
    expect(nextAutoRotatePreset('nebula')).toBe('aurora');
    expect(nextAutoRotatePreset('ltpo_stars')).toBe('nebula');

    const album = [
      { id: 'wp_a', addedAt: 1 },
      { id: 'wp_b', addedAt: 2 },
      { id: 'wp_c', addedAt: 3 }
    ];
    expect(nextAutoRotateTarget({ wallpaper: 'custom', activeWallpaperId: 'wp_a' }, album)).toEqual({
      wallpaper: 'custom',
      activeWallpaperId: 'wp_b'
    });
    expect(nextAutoRotateTarget({ wallpaper: 'custom', activeWallpaperId: 'wp_c' }, album)).toEqual({
      wallpaper: 'custom',
      activeWallpaperId: 'wp_a'
    });
  });

  it('resolves video & GIF live wallpapers with videoUrl and poster thumbnail URL', () => {
    setWallpaperAlbum([
      { id: 'wp_vid1', addedAt: 100, mediaType: 'video', ext: 'mp4', mimeType: 'video/mp4' },
      { id: 'wp_gif1', addedAt: 200, mediaType: 'gif', ext: 'gif', mimeType: 'image/gif' }
    ]);
    expect(isVideoWallpaperItem({ id: 'wp_vid1', addedAt: 100, mediaType: 'video' })).toBe(true);
    expect(isGifWallpaperItem({ id: 'wp_gif1', addedAt: 200, mediaType: 'gif' })).toBe(true);
    expect(buildWallpaperPhotoUrl('wp_vid1', 999, true)).toContain('thumb=1');

    const vid = buildWallpaperBackgroundCss({
      ...DEFAULT_PORTAL_CONFIG,
      wallpaper: 'custom',
      activeWallpaperId: 'wp_vid1',
      wallpaperVersion: 999
    });
    expect(vid.active).toBe(true);
    expect(vid.isVideo).toBe(true);
    expect(vid.videoUrl).toContain('id=wp_vid1');
    expect(vid.bgValue).toContain('thumb=1');

    const gif = buildWallpaperBackgroundCss({
      ...DEFAULT_PORTAL_CONFIG,
      wallpaper: 'custom',
      activeWallpaperId: 'wp_gif1',
      wallpaperVersion: 999
    });
    expect(gif.active).toBe(true);
    expect(gif.isVideo).toBe(false);
    expect(gif.bgValue).toContain('id=wp_gif1');

    setWallpaperAlbum([]);
  });
});
