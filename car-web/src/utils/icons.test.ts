import { describe, expect, it } from 'vitest';
import { buildIconSquircleStyle, hexToRgba, jyIcon, softenAccentForDark } from './icons';

describe('mobile-unified Jiyue SVG icon kit', () => {
  it('renders crisp monoline SVG with rounded caps matching Android JiyueLineIcon', () => {
    const svg = jyIcon('musicDouble', 24);
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain('stroke="currentColor"');
    expect(svg).toContain('stroke-width="1.92"');
    expect(svg).toContain('stroke-linecap="round"');
  });

  it('computes rgba tints and dual-theme squircle CSS variables safely', () => {
    expect(hexToRgba('#6b21d9', 0.2)).toBe('rgba(107, 33, 217, 0.2)');
    expect(softenAccentForDark('#6b21d9')).toContain('rgb(');
    const style = buildIconSquircleStyle('#fa243c');
    expect(style).toContain('--icon-bg-dark:rgba(250, 36, 60, 0.2)');
    expect(style).toContain('--icon-fg-light:#fa243c');
  });
});
