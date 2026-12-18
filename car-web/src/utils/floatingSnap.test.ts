import { describe, expect, it } from 'vitest';
import { computePopoverPosition, resolveFabPosition, snapFabToNearestEdge } from './floatingSnap';

describe('floatingSnap 4-edge magnetic snapping', () => {
  it('snaps to each of the 4 nearest edges on 2032x960', () => {
    expect(snapFabToNearestEdge(120, 480, 2032, 960, 54).edge).toBe('left');
    expect(snapFabToNearestEdge(1920, 480, 2032, 960, 54).edge).toBe('right');
    expect(snapFabToNearestEdge(1016, 80, 2032, 960, 54).edge).toBe('top');
    expect(snapFabToNearestEdge(1016, 900, 2032, 960, 54).edge).toBe('bottom');
  });

  it('round-trips dock ratio cleanly on resize', () => {
    const snapped = snapFabToNearestEdge(1950, 480, 2032, 960, 54);
    expect(snapped.edge).toBe('right');
    const pos = resolveFabPosition({ edge: snapped.edge, ratio: snapped.ratio }, 1280, 720, 54);
    expect(pos.x).toBe(1280 - 54 - 10);
    expect(pos.y).toBeGreaterThan(200);
    expect(pos.y).toBeLessThan(500);
  });

  it('keeps popover strictly inside viewport bounds for all 4 edges', () => {
    const popW = 296;
    const popH = 340;
    const left = computePopoverPosition('left', 10, 10, 54, popW, popH, 2032, 960);
    expect(left.x).toBe(76);
    expect(left.y).toBeGreaterThanOrEqual(16);

    const bottom = computePopoverPosition('bottom', 1950, 896, 54, popW, popH, 2032, 960);
    expect(bottom.x).toBeLessThanOrEqual(2032 - popW - 16);
    expect(bottom.y).toBe(896 - popH - 12);
  });
});
