import { describe, expect, it } from 'vitest';
import { MultiTouchTracker } from './multiTouch';

describe('MultiTouchTracker', () => {
  it('emits legacy single-finger touch events when only one pointer is active', () => {
    const tracker = new MultiTouchTracker();
    expect(tracker.onDown(11, 0.2, 0.3)).toEqual({ t: 'touch', action: 'down', x: 0.2, y: 0.3, id: 0 });
    expect(tracker.onMove(11, 0.25, 0.35)).toEqual({ t: 'touch', action: 'move', x: 0.25, y: 0.35, id: 0 });
    expect(tracker.onUp(11, 0.3, 0.4)).toEqual({ t: 'touch', action: 'up', x: 0.3, y: 0.4, id: 0 });
    expect(tracker.activeCount).toBe(0);
  });

  it('upgrades to multi_touch on second finger down for pinch-zoom and cleanly releases both fingers', () => {
    const tracker = new MultiTouchTracker();
    const d1 = tracker.onDown(101, 0.4, 0.5);
    expect(d1?.t).toBe('touch');

    const d2 = tracker.onDown(202, 0.6, 0.5);
    expect(d2).toEqual({
      t: 'multi_touch',
      action: 'pointer_down',
      actionIndex: 1,
      pointers: [
        { id: 0, x: 0.4, y: 0.5 },
        { id: 1, x: 0.6, y: 0.5 }
      ]
    });

    const m2 = tracker.onMove(202, 0.75, 0.55);
    expect(m2).toEqual({
      t: 'multi_touch',
      action: 'move',
      actionIndex: 1,
      pointers: [
        { id: 0, x: 0.4, y: 0.5 },
        { id: 1, x: 0.75, y: 0.55 }
      ]
    });

    // Lift first finger while second remains down
    const u1 = tracker.onUp(101, 0.35, 0.5);
    expect(u1).toEqual({
      t: 'multi_touch',
      action: 'pointer_up',
      actionIndex: 0,
      pointers: [
        { id: 0, x: 0.35, y: 0.5 },
        { id: 1, x: 0.75, y: 0.55 }
      ]
    });

    // Lift last finger -> closes gesture with multi_touch up
    const u2 = tracker.onUp(202, 0.75, 0.55);
    expect(u2).toEqual({
      t: 'multi_touch',
      action: 'up',
      actionIndex: 0,
      pointers: [{ id: 1, x: 0.75, y: 0.55 }]
    });
    expect(tracker.activeCount).toBe(0);
    expect(tracker.isMultiTouchGesture).toBe(false);
  });

  it('resets state cleanly on cancel', () => {
    const tracker = new MultiTouchTracker();
    tracker.onDown(1, 0.1, 0.1);
    tracker.onDown(2, 0.9, 0.9);
    const c = tracker.onCancel(1);
    expect(c?.t).toBe('multi_touch');
    expect(c && c.t === 'multi_touch' ? c.action : '').toBe('cancel');
    expect(tracker.activeCount).toBe(0);
  });
});
