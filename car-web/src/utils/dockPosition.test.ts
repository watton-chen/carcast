import { describe, expect, it } from 'vitest';
import {
  getDockPositionLabel,
  normalizeDockPosition,
  resolveNearestDockPosition
} from './dockPosition';

describe('ROBO OS customizable floating dock position', () => {
  it('normalizes valid and invalid dock positions with bottom default', () => {
    expect(normalizeDockPosition('bottom')).toBe('bottom');
    expect(normalizeDockPosition('left')).toBe('left');
    expect(normalizeDockPosition('right')).toBe('right');
    expect(normalizeDockPosition('top')).toBe('bottom');
    expect(normalizeDockPosition(null)).toBe('bottom');
    expect(getDockPositionLabel('bottom')).toContain('底部');
    expect(getDockPositionLabel('left')).toContain('左侧');
    expect(getDockPositionLabel('right')).toContain('右侧');
  });

  it('snaps cleanly to bottom, left, or right on ultrawide 2032x960 screens', () => {
    expect(resolveNearestDockPosition(1016, 900, 2032, 960)).toBe('bottom');
    expect(resolveNearestDockPosition(90, 480, 2032, 960)).toBe('left');
    expect(resolveNearestDockPosition(1940, 480, 2032, 960)).toBe('right');
    expect(resolveNearestDockPosition(1016, 700, 2032, 960)).toBe('bottom');
  });

  it('snaps cleanly on non-fullscreen 1564x666 car viewports', () => {
    expect(resolveNearestDockPosition(782, 620, 1564, 666)).toBe('bottom');
    expect(resolveNearestDockPosition(72, 330, 1564, 666)).toBe('left');
    expect(resolveNearestDockPosition(1490, 330, 1564, 666)).toBe('right');
  });
});
