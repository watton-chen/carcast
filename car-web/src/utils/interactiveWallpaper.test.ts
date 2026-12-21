import { describe, expect, it } from 'vitest';
import {
  CAR_COLOR_OPTIONS,
  CAR_MODEL_OPTIONS,
  computeTargetFps,
  DEFAULT_INTERACTIVE_OPTIONS,
  getInteractiveOverlayMeta,
  INTERACTIVE_OVERLAY_PRESETS,
  isInteractiveOverlayActive,
  loadInteractiveWallpaperOptions,
  MUSIC_PALETTE_OPTIONS,
  MUSIC_STYLE_OPTIONS,
  resolveDayPhase,
  resolveEffectiveWeather,
  saveInteractiveWallpaperOptions,
  WEATHER_MODE_OPTIONS
} from './interactiveWallpaper';
import { normalizeConfig } from './config';

describe('interactiveWallpaper v1.11.0 overlay engine', () => {
  it('decouples base wallpaper and interactiveOverlay, and auto-migrates legacy ia_* ids', () => {
    expect(INTERACTIVE_OVERLAY_PRESETS.map((p) => p.id)).toEqual([
      'weather',
      'music',
      'fluid',
      'car',
      'html'
    ]);

    // Decoupled combination: custom photo wallpaper + rgb music overlay
    const combined = normalizeConfig({ wallpaper: 'custom', interactiveOverlay: 'music', activeWallpaperId: 'wp_1' });
    expect(combined.wallpaper).toBe('custom');
    expect(combined.interactiveOverlay).toBe('music');
    expect(combined.activeWallpaperId).toBe('wp_1');

    // Legacy v1.10.0 migration: wallpaper: 'ia_car' -> interactiveOverlay: 'car'
    const migrated = normalizeConfig({ wallpaper: 'ia_car' as never });
    expect(migrated.wallpaper).toBe('none');
    expect(migrated.interactiveOverlay).toBe('car');

    for (const preset of INTERACTIVE_OVERLAY_PRESETS) {
      expect(isInteractiveOverlayActive(preset.id)).toBe(true);
      expect(getInteractiveOverlayMeta(preset.id)?.name).toBe(preset.name);
    }
    expect(isInteractiveOverlayActive('none')).toBe(false);
    expect(isInteractiveOverlayActive(undefined)).toBe(false);
  });

  it('enforces adaptive FPS governor and strict pause freeze', () => {
    expect(computeTargetFps(0, true, true)).toBe(0);
    expect(computeTargetFps(100, false, true)).toBe(0);
    expect(computeTargetFps(500, true, false)).toBe(60);
    expect(computeTargetFps(10_000, true, false)).toBe(24);
    expect(computeTargetFps(60_000, true, false)).toBe(8);
    expect(computeTargetFps(60_000, false, false)).toBe(30);
  });

  it('maps hours accurately to day phases and effective weather modes', () => {
    expect(resolveDayPhase(6)).toBe('dawn');
    expect(resolveDayPhase(12)).toBe('day');
    expect(resolveDayPhase(18)).toBe('sunset');
    expect(resolveDayPhase(23)).toBe('night');
    expect(resolveEffectiveWeather('auto', 22)).toBe('aurora');
    expect(resolveEffectiveWeather('auto', 18)).toBe('rain');
    expect(resolveEffectiveWeather('snow', 11)).toBe('snow');
  });

  it('persists and sanitizes all music RGB styles, palettes, and Jiyue 3D car options', () => {
    expect(MUSIC_STYLE_OPTIONS.length).toBe(5);
    expect(MUSIC_PALETTE_OPTIONS.length).toBe(5);
    expect(CAR_MODEL_OPTIONS.map((m) => m.id)).toEqual(['jiyue_07', 'jiyue_01', 'custom_glb']);
    expect(CAR_COLOR_OPTIONS.length).toBe(5);
    expect(WEATHER_MODE_OPTIONS.length).toBe(5);

    saveInteractiveWallpaperOptions({
      weatherMode: 'aurora',
      fluidIntensity: 0.72,
      musicStyle: 'rgb_led_bar',
      musicPalette: 'jiyue_purple',
      musicIntensity: 0.92,
      carModel: 'jiyue_01',
      carColor: 'white',
      carStudioLighting: 'glacier_day',
      carLights: false,
      carAiPulse: true,
      carSpoilerUp: false,
      carWindTunnel: true,
      carBackdrop: 'studio'
    });

    const loaded = loadInteractiveWallpaperOptions();
    expect(loaded).toEqual({
      weatherMode: 'aurora',
      fluidIntensity: 0.72,
      musicStyle: 'rgb_led_bar',
      musicPalette: 'jiyue_purple',
      musicIntensity: 0.92,
      carModel: 'jiyue_01',
      carColor: 'white',
      carStudioLighting: 'glacier_day',
      carLights: false,
      carAiPulse: true,
      carSpoilerUp: false,
      carWindTunnel: true,
      carBackdrop: 'studio'
    });

    saveInteractiveWallpaperOptions(DEFAULT_INTERACTIVE_OPTIONS);
    expect(loadInteractiveWallpaperOptions()).toEqual(DEFAULT_INTERACTIVE_OPTIONS);
  });
});
