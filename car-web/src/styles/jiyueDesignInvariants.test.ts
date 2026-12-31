import { describe, expect, it } from 'vitest';
// @ts-expect-error Node fs is available in Vitest runtime without @types/node in tsconfig
import { readFileSync } from 'node:fs';

const css: string = readFileSync(new URL('./jiyue-robo-os.css', import.meta.url), 'utf-8');

describe('Jiyue ROBO OS 2.0 design system invariants', () => {
  it('declares all 4 official JiduSans weights including Medium (500)', () => {
    expect(css).toContain('jidu-sans-light.otf');
    expect(css).toContain('jidu-sans-regular.otf');
    expect(css).toContain('jidu-sans-medium.otf');
    expect(css).toContain('jidu-sans-bold.otf');
  });

  it('enforces color-scheme: light only !important to block Android 12L Force-Dark inversion', () => {
    expect(css).toMatch(/body\.light[\s\S]*color-scheme:\s*light only !important/);
  });

  it('defines Jiyue Electric Violet accent and Aurora Mint status tokens', () => {
    expect(css).toContain('--jy-violet: #7d4cf6');
    expect(css).toContain('--jy-mint: #19d3a2');
  });

  it('supports bottom, left, and right customizable Dock positions and always clears car bottom bar', () => {
    expect(css).toContain("html[data-dock-pos='left']");
    expect(css).toContain("html[data-dock-pos='right']");
    expect(css).toContain('html.is-fullscreen');
    expect(css).toMatch(/:root\s*\{[\s\S]*--jy-dock-bottom-gap:\s*calc\(var\(--car-bottom-safe/);
  });

  it('includes non-fullscreen compact height tiers (<= 780px) to prevent 1564x666 overlap', () => {
    expect(css).toContain('@media (max-height: 780px)');
    expect(css).toContain('@media (max-height: 640px)');
  });

  it('prevents text overflow inside web/extension cards and enforces touch-first ergonomics', () => {
    expect(css).toContain('max-height: none');
    expect(css).toContain('-webkit-line-clamp: 2');
    expect(css).toContain('overflow-wrap: anywhere');
    expect(css).toContain('touch-action: manipulation');
    expect(css).toContain('-webkit-tap-highlight-color: transparent');
  });

  it('unifies Cast, CarLink, and PhotoFrame docks with Jiyue ROBO OS Electric Violet language', () => {
    expect(css).toContain('.cast-dock-portal');
    expect(css).toContain('.carlink-float-bar');
    expect(css).toContain('.pf-controls-bar');
    expect(css).toContain('.cast-dock-lbl');
    expect(css).toContain('.jy-dock-drag-handle');
    expect(css).toContain('width: max-content !important');
    expect(css).toContain('url(#jy-grad-violet)');
  });

  it('pins always-dark PhotoFrame control bar surface under Light mode to prevent white-on-white bleed', () => {
    expect(css).toContain('body.light .pf-controls-bar');
    expect(css).toContain('body.light .pf-ctrl-btn');
  });

  it('strips icon background boxes and wires all studio optical WebP assets', () => {
    expect(css).toContain('background: transparent !important');
    expect(css).toContain('/assets/robo-os/cockpit-lightfield-dark.webp');
    expect(css).toContain('/assets/robo-os/cockpit-lightfield-light.webp');
    expect(css).toContain('/assets/robo-os/carlink-hero-ribbon-dark.webp');
    expect(css).toContain('/assets/robo-os/carlink-hero-ribbon-light.webp');
    expect(css).toContain('/assets/robo-os/vinyl-disc-studio.webp');
    expect(css).toContain('/assets/robo-os/cast-portal-halo.webp');
    expect(css).toContain('/assets/robo-os/photoframe-sculpture.webp');
  });

  it('enforces 60fps WebView performance guardrails (content-visibility + offscreen animation pause)', () => {
    expect(css).toContain('content-visibility: auto;');
    expect(css).toContain('contain: layout paint style;');
    expect(css).toContain('animation-play-state: paused !important;');
    expect(css).toContain('body.route-away .cl-hero-ribbon');
    expect(css).toContain('body.page-hidden .vinyl-disc');
  });

  it('enforces v2.7.3 Liquid Atelier 60-30-10 color restraint, optical badges, compact drawer, and cinema stage', () => {
    expect(css).toContain('rgba(59, 43, 128, 0.065)');
    expect(css).toContain('.portal-app-badge::after');
    expect(css).toContain('.vd-context-bar');
    expect(css).toContain('.media-empty-stage');
    expect(css).toContain('.vinyl-idle-waves');
  });

  it('defines Surreal Pixel 3D (pixel3d) native theme with Daylight Magritte Force-Dark lock and pop-out 3D stack', () => {
    expect(css).toContain('body.pixel3d.pixel3d-day');
    expect(css).toContain('body.pixel3d.pixel3d-night');
    expect(css).toContain('/assets/pixel3d/bg-day-magritte.webp');
    expect(css).toContain('/assets/pixel3d/bg-night-dali.webp');
    expect(css).toContain('.px3d-pop-wrap');
    expect(css).toMatch(/body\.pixel3d\.pixel3d-day[\s\S]*color-scheme:\s*light only !important/);
  });
});
