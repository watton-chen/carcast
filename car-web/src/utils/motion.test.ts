import { describe, expect, it } from 'vitest';
import {
  MAX_STAGGER_ITEMS,
  resolveTabSwapDirection,
  STAGGER_STEP_MS
} from './motion';

describe('motion & edge-softening utils', () => {
  it('computes directional tab swap based on tab order', () => {
    const order = ['featured', 'music', 'phone', 'web'] as const;
    expect(resolveTabSwapDirection(order, 'featured', 'music')).toBe('right');
    expect(resolveTabSwapDirection(order, 'music', 'web')).toBe('right');
    expect(resolveTabSwapDirection(order, 'web', 'featured')).toBe('left');
    expect(resolveTabSwapDirection(order, 'phone', 'music')).toBe('left');
  });

  it('caps stagger reveal parameters to keep car browser transitions crisp', () => {
    expect(MAX_STAGGER_ITEMS).toBeLessThanOrEqual(6);
    expect(STAGGER_STEP_MS).toBeGreaterThanOrEqual(12);
    expect(STAGGER_STEP_MS).toBeLessThanOrEqual(24);
  });
});
