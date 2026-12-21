import { describe, expect, it } from 'vitest';
import {
  CAR_COLOR_OPTIONS,
  computeTargetFps,
  DEFAULT_INTERACTIVE_OPTIONS,
  getInteractiveWallpaperMeta,
  INTERACTIVE_WALLPAPER_PRESETS,
  isInteractiveWallpaperId,
  loadInteractiveWallpaperOptions,
  resolveDayPhase,
  resolveEffectiveWeather,
  saveInteractiveWallpaperOptions,
  WEATHER_MODE_OPTIONS
} from './interactiveWallpaper';
import { normalizeConfig } from './config';

describe('interactiveWallpaper', () => {
  it('registers all 5 interactive wallpaper presets and validates them in normalizeConfig', () => {
    expect(INTERACTIVE_WALLPAPER_PRESETS.map((p) => p.id)).toEqual([
      'ia_fluid',
      'ia_weather',
      'ia_music',
      'ia_car',
      'ia_html'
    ]);

    for (const preset of INTERACTIVE_WALLPAPER_PRESETS) {
      expect(isInteractiveWallpaperId(preset.id)).toBe(true);
      expect(getInteractiveWallpaperMeta(preset.id)?.name).toBe(preset.name);
      const normalized = normalizeConfig({ wallpaper: preset.id });
      expect(normalized.wallpaper).toBe(preset.id);
    }

    expect(isInteractiveWallpaperId('nebula')).toBe(false);
    expect(isInteractiveWallpaperId('custom')).toBe(false);
    expect(isInteractiveWallpaperId(undefined)).toBe(false);
  });

  it('enforces adaptive FPS governor and strict pause freeze', () => {
    expect(computeTargetFps(0, true, true)).toBe(0);
    expect(computeTargetFps(100, false, true)).toBe(0);

    expect(computeTargetFps(500, true, false)).toBe(60);
    expect(computeTargetFps(7_999, true, false)).toBe(60);

    expect(computeTargetFps(8_000, true, false)).toBe(20);
    expect(computeTargetFps(30_000, false, false)).toBe(20);

    expect(computeTargetFps(60_000, true, false)).toBe(5);
    expect(computeTargetFps(60_000, false, false)).toBe(24);
  });

  it('maps hours accurately to day phases and effective weather modes', () => {
    expect(resolveDayPhase(6)).toBe('dawn');
    expect(resolveDayPhase(12)).toBe('day');
    expect(resolveDayPhase(18)).toBe('sunset');
    expect(resolveDayPhase(23)).toBe('night');
    expect(resolveDayPhase(2)).toBe('night');

    expect(resolveEffectiveWeather('auto', 22)).toBe('aurora');
    expect(resolveEffectiveWeather('auto', 18)).toBe('rain');
    expect(resolveEffectiveWeather('auto', 11)).toBe('clear');
    expect(resolveEffectiveWeather('snow', 11)).toBe('snow');
  });

  it('persists and sanitizes interactive wallpaper options', () => {
    expect(WEATHER_MODE_OPTIONS.length).toBe(5);
    expect(CAR_COLOR_OPTIONS.length).toBe(5);

    saveInteractiveWallpaperOptions({
      weatherMode: 'snow',
      carColor: 'cyan',
      carLights: false,
      carWindTunnel: true
    });

    const loaded = loadInteractiveWallpaperOptions();
    expect(loaded).toEqual({
      weatherMode: 'snow',
      carColor: 'cyan',
      carLights: false,
      carWindTunnel: true
    });

    saveInteractiveWallpaperOptions(DEFAULT_INTERACTIVE_OPTIONS);
    expect(loadInteractiveWallpaperOptions()).toEqual(DEFAULT_INTERACTIVE_OPTIONS);
  });
});
