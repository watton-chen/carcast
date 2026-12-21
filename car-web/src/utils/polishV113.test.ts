import { describe, expect, it } from 'vitest';
import {
  CAR_STUDIO_LIGHTING_OPTIONS,
  DEFAULT_INTERACTIVE_OPTIONS,
  loadInteractiveWallpaperOptions,
  saveInteractiveWallpaperOptions
} from './interactiveWallpaper';
import { shouldAnimateLottieMicro } from './lottieMicro';
import { CAR_STUDIO_LIGHTING_SPECS, compute3dPixelRatio } from './threeCarShowcase';
import { computeClampedGlBufferSize } from './webglEffects';

describe('v1.13.0 3D studio, WebGL 4K clamp & Lottie LTPO guards', () => {
  it('clamps 4K ultrawide WebGL buffer long edge to 1920px preserving aspect ratio', () => {
    const res = computeClampedGlBufferSize(4064, 1920, 1.5, 1920);
    expect(Math.max(res.width, res.height)).toBe(1920);
    expect(res.width).toBe(1920);
    expect(res.height).toBe(Math.round((1920 * 1920) / 4064));
  });

  it('keeps normal 1280x720 WebGL buffer unshrunk at 1x DPR', () => {
    const res = computeClampedGlBufferSize(1280, 720, 1, 1920);
    expect(res).toEqual({ width: 1280, height: 720 });
  });

  it('caps 3D pixelRatio on ultrawide car displays to protect GPU thermals', () => {
    const ultrawideRatio = compute3dPixelRatio(4064, 1920, 2);
    expect(ultrawideRatio).toBeLessThan(1.0);
    expect(ultrawideRatio).toBeGreaterThanOrEqual(0.75);

    const normalRatio = compute3dPixelRatio(1280, 720, 2);
    expect(normalRatio).toBe(1.5);
  });

  it('exposes all three automotive studio lighting presets', () => {
    expect(CAR_STUDIO_LIGHTING_OPTIONS.map((o) => o.id)).toEqual(['cyber_night', 'glacier_day', 'sunset_gold']);
    expect(CAR_STUDIO_LIGHTING_SPECS.glacier_day.exposure).toBeGreaterThan(1.0);
    expect(CAR_STUDIO_LIGHTING_SPECS.sunset_gold.stripSideHex).toBeTruthy();
  });

  it('enforces LTPO OLED static guard for Lottie micro-animations', () => {
    expect(shouldAnimateLottieMicro({ active: true, isAmoled: false, documentHidden: false, reducedMotion: false })).toBe(true);
    expect(shouldAnimateLottieMicro({ active: true, isAmoled: true, documentHidden: false, reducedMotion: false })).toBe(false);
    expect(shouldAnimateLottieMicro({ active: true, isAmoled: false, documentHidden: true, reducedMotion: false })).toBe(false);
    expect(shouldAnimateLottieMicro({ active: true, isAmoled: false, documentHidden: false, reducedMotion: true })).toBe(false);
    expect(shouldAnimateLottieMicro({ active: false, isAmoled: false, documentHidden: false, reducedMotion: false })).toBe(false);
  });

  it('persists and restores carStudioLighting option safely', () => {
    saveInteractiveWallpaperOptions({
      ...DEFAULT_INTERACTIVE_OPTIONS,
      carStudioLighting: 'sunset_gold'
    });
    const loaded = loadInteractiveWallpaperOptions();
    expect(loaded.carStudioLighting).toBe('sunset_gold');
  });
});
