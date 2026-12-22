import { describe, expect, it } from 'vitest';
import { computePopoverPosition, resolveFabPosition, snapFabToNearestEdge } from './floatingSnap';

describe('floatingSnap 4-edge magnetic snapping & auto-orientation', () => {
  it('snaps to each of the 4 nearest edges and switches orientation on 2032x960 for 6-key bar', () => {
    const left = snapFabToNearestEdge(120, 480, 2032, 960, 72, 404);
    expect(left.edge).toBe('left');
    expect(left.width).toBe(72);
    expect(left.height).toBe(404);

    const right = snapFabToNearestEdge(1920, 480, 2032, 960, 72, 404);
    expect(right.edge).toBe('right');
    expect(right.width).toBe(72);
    expect(right.height).toBe(404);

    const top = snapFabToNearestEdge(1016, 80, 2032, 960, 72, 404);
    expect(top.edge).toBe('top');
    expect(top.width).toBe(404);
    expect(top.height).toBe(72);

    const bottom = snapFabToNearestEdge(1016, 900, 2032, 960, 72, 404);
    expect(bottom.edge).toBe('bottom');
    expect(bottom.width).toBe(404);
    expect(bottom.height).toBe(72);
    expect(bottom.y).toBe(960 - 72 - 44);
  });

  it('round-trips dock ratio cleanly on resize and preserves bottom safe clearance', () => {
    const snapped = snapFabToNearestEdge(1950, 480, 2032, 960, 72, 404);
    expect(snapped.edge).toBe('right');
    const pos = resolveFabPosition({ edge: snapped.edge, ratio: snapped.ratio }, 1280, 720, 72, 404);
    expect(pos.x).toBe(1280 - 72 - 10);
    expect(pos.y).toBeGreaterThan(80);
    expect(pos.y).toBeLessThan(320);

    const bottomPos = resolveFabPosition({ edge: 'bottom', ratio: 0.5 }, 2032, 960, 72, 404);
    expect(bottomPos.y).toBe(960 - 72 - 44);
  });

  it('keeps popover strictly inside viewport bounds and never overlapping bottom/top dock bars', () => {
    const popW = 420;
    const popH = 540;
    const left = computePopoverPosition('left', 10, 10, 72, 404, popW, popH, 2032, 960);
    expect(left.x).toBe(96);
    expect(left.y).toBeGreaterThanOrEqual(16);
    expect(left.origin).toBe('left center');

    // Bottom docked bar at y=878 (960 - 72 - 10): popover must stay strictly above 878 - 14 = 864
    const bottom = computePopoverPosition('bottom', 1600, 878, 404, 72, popW, popH, 2032, 960);
    expect(bottom.x).toBeLessThanOrEqual(2032 - popW - 16);
    expect(bottom.y + Math.min(popH, bottom.maxHeight)).toBeLessThanOrEqual(878 - 14);
    expect(bottom.origin).toBe('bottom center');

    // Even when popover content is taller than available height (e.g. 920px), maxHeight prevents overlap!
    const tallBottom = computePopoverPosition('bottom', 1600, 878, 404, 72, popW, 920, 2032, 960);
    expect(tallBottom.maxHeight).toBe(878 - 14 - 16);
    expect(tallBottom.y).toBe(16);
    expect(tallBottom.y + tallBottom.maxHeight).toBe(878 - 14);
  });

  it('snaps compact 3-key bar (72x212) cleanly in Virtual Display and Standby modes', () => {
    const leftCompact = snapFabToNearestEdge(100, 480, 2032, 960, 72, 212);
    expect(leftCompact.edge).toBe('left');
    expect(leftCompact.width).toBe(72);
    expect(leftCompact.height).toBe(212);

    const bottomCompact = snapFabToNearestEdge(1016, 920, 2032, 960, 72, 212);
    expect(bottomCompact.edge).toBe('bottom');
    expect(bottomCompact.width).toBe(212);
    expect(bottomCompact.height).toBe(72);

    const pop = computePopoverPosition('bottom', bottomCompact.x, bottomCompact.y, 212, 72, 420, 480, 2032, 960);
    expect(pop.y + Math.min(480, pop.maxHeight)).toBeLessThanOrEqual(bottomCompact.y - 14);
  });
});
