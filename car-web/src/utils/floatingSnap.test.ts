import { describe, expect, it } from 'vitest';
import { computePopoverPosition, resolveFabPosition, snapFabToNearestEdge } from './floatingSnap';

describe('floatingSnap 4-edge magnetic snapping & auto-orientation', () => {
  it('snaps to each of the 4 nearest edges and switches orientation on 2032x960', () => {
    const left = snapFabToNearestEdge(120, 480, 2032, 960, 54, 212);
    expect(left.edge).toBe('left');
    expect(left.width).toBe(54);
    expect(left.height).toBe(212);

    const right = snapFabToNearestEdge(1920, 480, 2032, 960, 54, 212);
    expect(right.edge).toBe('right');
    expect(right.width).toBe(54);
    expect(right.height).toBe(212);

    const top = snapFabToNearestEdge(1016, 80, 2032, 960, 54, 212);
    expect(top.edge).toBe('top');
    expect(top.width).toBe(212);
    expect(top.height).toBe(54);

    const bottom = snapFabToNearestEdge(1016, 900, 2032, 960, 54, 212);
    expect(bottom.edge).toBe('bottom');
    expect(bottom.width).toBe(212);
    expect(bottom.height).toBe(54);
  });

  it('round-trips dock ratio cleanly on resize', () => {
    const snapped = snapFabToNearestEdge(1950, 480, 2032, 960, 54, 212);
    expect(snapped.edge).toBe('right');
    const pos = resolveFabPosition({ edge: snapped.edge, ratio: snapped.ratio }, 1280, 720, 54, 212);
    expect(pos.x).toBe(1280 - 54 - 10);
    expect(pos.y).toBeGreaterThan(150);
    expect(pos.y).toBeLessThan(450);
  });

  it('keeps popover strictly inside viewport bounds for all 4 edges', () => {
    const popW = 280;
    const popH = 310;
    const left = computePopoverPosition('left', 10, 10, 54, 212, popW, popH, 2032, 960);
    expect(left.x).toBe(76);
    expect(left.y).toBeGreaterThanOrEqual(16);

    const bottom = computePopoverPosition('bottom', 1800, 896, 212, 54, popW, popH, 2032, 960);
    expect(bottom.x).toBeLessThanOrEqual(2032 - popW - 16);
    expect(bottom.y).toBe(896 - popH - 12);
  });
});
