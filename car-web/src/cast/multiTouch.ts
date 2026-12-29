import type { ControlMessage, TouchPointerPoint } from '../types';

interface ActiveSlot {
  pointerId: number;
  slotId: number;
  x: number;
  y: number;
}

/**
 * 车机多指触控状态机（支持 1–5 指）：
 * - 单指时输出兼容老版的 `touch`（零回归、支持无障碍主屏镜像）；
 * - 第 2 指按下起无缝升级为 Android 标准 `multi_touch`（`pointer_down` / `move` / `pointer_up` / `up`），
 *   原生支持高德/百度地图双指捏合缩放与旋转手势。
 */
export class MultiTouchTracker {
  private readonly maxPointers: number;
  private slots: ActiveSlot[] = [];
  private multiActive = false;

  constructor(maxPointers = 5) {
    this.maxPointers = Math.max(2, Math.min(10, maxPointers));
  }

  get activeCount(): number {
    return this.slots.length;
  }

  get isMultiTouchGesture(): boolean {
    return this.multiActive;
  }

  private allocateSlotId(): number {
    const used = new Set(this.slots.map((s) => s.slotId));
    for (let i = 0; i < this.maxPointers; i++) {
      if (!used.has(i)) return i;
    }
    return this.slots.length;
  }

  private snapshot(): TouchPointerPoint[] {
    return this.slots.map((s) => ({ id: s.slotId, x: s.x, y: s.y }));
  }

  onDown(pointerId: number, x: number, y: number): ControlMessage | null {
    const existingIdx = this.slots.findIndex((s) => s.pointerId === pointerId);
    if (existingIdx >= 0) {
      this.slots[existingIdx].x = x;
      this.slots[existingIdx].y = y;
      return null;
    }
    if (this.slots.length >= this.maxPointers) return null;

    const slot: ActiveSlot = {
      pointerId,
      slotId: this.allocateSlotId(),
      x,
      y
    };
    this.slots.push(slot);

    if (this.slots.length === 1) {
      this.multiActive = false;
      return { t: 'touch', action: 'down', x, y, id: slot.slotId };
    }

    this.multiActive = true;
    const actionIndex = this.slots.length - 1;
    return {
      t: 'multi_touch',
      action: 'pointer_down',
      actionIndex,
      pointers: this.snapshot()
    };
  }

  onMove(pointerId: number, x: number, y: number): ControlMessage | null {
    const idx = this.slots.findIndex((s) => s.pointerId === pointerId);
    if (idx < 0) return null;
    this.slots[idx].x = x;
    this.slots[idx].y = y;

    if (!this.multiActive && this.slots.length === 1) {
      return { t: 'touch', action: 'move', x, y, id: this.slots[0].slotId };
    }
    return {
      t: 'multi_touch',
      action: 'move',
      actionIndex: idx,
      pointers: this.snapshot()
    };
  }

  onUp(pointerId: number, x: number, y: number): ControlMessage | null {
    const idx = this.slots.findIndex((s) => s.pointerId === pointerId);
    if (idx < 0) return null;
    this.slots[idx].x = x;
    this.slots[idx].y = y;

    if (this.slots.length > 1) {
      const pointers = this.snapshot();
      this.slots.splice(idx, 1);
      return {
        t: 'multi_touch',
        action: 'pointer_up',
        actionIndex: idx,
        pointers
      };
    }

    const last = this.slots[0];
    const wasMulti = this.multiActive;
    this.slots = [];
    this.multiActive = false;

    if (wasMulti) {
      return {
        t: 'multi_touch',
        action: 'up',
        actionIndex: 0,
        pointers: [{ id: last.slotId, x: last.x, y: last.y }]
      };
    }
    return { t: 'touch', action: 'up', x: last.x, y: last.y, id: last.slotId };
  }

  onCancel(pointerId: number): ControlMessage | null {
    if (this.slots.length === 0) return null;
    const idx = this.slots.findIndex((s) => s.pointerId === pointerId);
    if (idx < 0) return null;
    const pointers = this.snapshot();
    const wasMulti = this.multiActive || pointers.length > 1;
    this.slots = [];
    this.multiActive = false;
    if (wasMulti) {
      return {
        t: 'multi_touch',
        action: 'cancel',
        actionIndex: Math.max(0, Math.min(idx, pointers.length - 1)),
        pointers
      };
    }
    return {
      t: 'touch',
      action: 'cancel',
      x: pointers[0].x,
      y: pointers[0].y,
      id: pointers[0].id
    };
  }

  reset(): void {
    this.slots = [];
    this.multiActive = false;
  }
}
