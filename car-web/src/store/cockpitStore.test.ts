import { describe, expect, it, vi } from 'vitest';
import {
  buildPrimaryWallpaperPatch,
  CockpitStore,
  isAmbientOverlay,
  isStandaloneSceneOverlay,
  resolveInitialRoute
} from './cockpitStore';

describe('CockpitStore & v1.15.0 two-layer wallpaper / audio state', () => {
  it('filters identical echo config updates via diff guard (zero redundant renders)', () => {
    const store = new CockpitStore();
    const wpListener = vi.fn();
    const themeListener = vi.fn();
    store.subscribe('wallpaper', wpListener);
    store.subscribe('theme', themeListener);

    const changed1 = store.setConfig({ wallpaper: 'aurora' });
    expect(changed1).toEqual(['wallpaper']);
    expect(wpListener).toHaveBeenCalledTimes(1);
    expect(themeListener).toHaveBeenCalledTimes(0);

    // Identical echo from WS config_updated must trigger 0 listeners
    const changed2 = store.setConfig({ wallpaper: 'aurora' });
    expect(changed2).toEqual([]);
    expect(wpListener).toHaveBeenCalledTimes(1);
  });

  it('isolates theme, wallpaper, and audio slices cleanly', () => {
    const store = new CockpitStore();
    const audioListener = vi.fn();
    const wpListener = vi.fn();
    store.subscribe('audio', audioListener);
    store.subscribe('wallpaper', wpListener);

    store.setAudioState({ audioRoute: 'car' });
    expect(store.getState().audioRoute).toBe('car');
    expect(audioListener).toHaveBeenCalledTimes(1);
    expect(wpListener).toHaveBeenCalledTimes(0);

    // Redundant setAudioState does not emit
    store.setAudioState({ audioRoute: 'car' });
    expect(audioListener).toHaveBeenCalledTimes(1);
  });

  it('enforces clean two-layer wallpaper selection (primary vs ambient overlay)', () => {
    expect(isStandaloneSceneOverlay('car')).toBe(true);
    expect(isStandaloneSceneOverlay('html')).toBe(true);
    expect(isStandaloneSceneOverlay('weather')).toBe(false);
    expect(isAmbientOverlay('weather')).toBe(true);
    expect(isAmbientOverlay('music')).toBe(true);
    expect(isAmbientOverlay('fluid')).toBe(true);
    expect(isAmbientOverlay('car')).toBe(false);

    // Selecting preset while on HTML scene automatically exits HTML scene
    const p1 = buildPrimaryWallpaperPatch(
      { wallpaper: 'nebula', interactiveOverlay: 'html', activeWallpaperId: '' },
      { kind: 'preset', wallpaper: 'aurora' }
    );
    expect(p1).toEqual({ wallpaper: 'aurora', interactiveOverlay: 'none' });

    // Selecting album photo while ambient music overlay is active preserves music overlay
    const p2 = buildPrimaryWallpaperPatch(
      { wallpaper: 'nebula', interactiveOverlay: 'music', activeWallpaperId: '' },
      { kind: 'album', photoId: 'photo_1' }
    );
    expect(p2).toEqual({ wallpaper: 'custom', activeWallpaperId: 'photo_1' });

    // Selecting standalone 3D car switches interactiveOverlay to car
    const p3 = buildPrimaryWallpaperPatch(
      { wallpaper: 'custom', interactiveOverlay: 'weather', activeWallpaperId: 'photo_1' },
      { kind: 'scene', scene: 'car' }
    );
    expect(p3).toEqual({ interactiveOverlay: 'car' });
  });

  it('defaults cold boot to Cockpit (/portal) even if browser restored /cast or /carlink', () => {
    expect(resolveInitialRoute('/', '')).toBe('/portal');
    expect(resolveInitialRoute('/portal', '')).toBe('/portal');
    expect(resolveInitialRoute('/cast', '')).toBe('/portal');
    expect(resolveInitialRoute('/carlink', '')).toBe('/portal');
    expect(resolveInitialRoute('/media', '')).toBe('/media');
    expect(resolveInitialRoute('/', '?entry=carlink')).toBe('/carlink');
    expect(resolveInitialRoute('/', '?entry=cast')).toBe('/cast');
  });
});
