import { safeLocalStorage } from './storage';

export type DockPosition = 'bottom' | 'left' | 'right';

export interface DockPositionMeta {
  id: DockPosition;
  label: string;
  shortLabel: string;
}

export const DOCK_POSITIONS: ReadonlyArray<DockPositionMeta> = [
  { id: 'bottom', label: '底部居中（默认）', shortLabel: '底部' },
  { id: 'left', label: '左侧（主驾）', shortLabel: '左侧' },
  { id: 'right', label: '右侧（副驾）', shortLabel: '右侧' }
];

const DOCK_POS_STORAGE_KEY = 'jycast_dock_position_v1';
const DRAG_THRESHOLD_PX = 28;

let currentDockPos: DockPosition = 'bottom';
const listeners = new Set<(pos: DockPosition) => void>();

export function normalizeDockPosition(raw: unknown): DockPosition {
  if (raw === 'left') return 'left';
  if (raw === 'right') return 'right';
  return 'bottom';
}

export function getDockPositionLabel(pos: DockPosition): string {
  return DOCK_POSITIONS.find((p) => p.id === pos)?.label || '底部居中（默认）';
}

export function loadDockPosition(): DockPosition {
  return normalizeDockPosition(safeLocalStorage.getItem(DOCK_POS_STORAGE_KEY));
}

export function saveDockPosition(pos: DockPosition): void {
  safeLocalStorage.setItem(DOCK_POS_STORAGE_KEY, normalizeDockPosition(pos));
}

export function getActiveDockPosition(): DockPosition {
  return currentDockPos;
}

export function applyDockPosition(pos: DockPosition, persist = false): DockPosition {
  const normalized = normalizeDockPosition(pos);
  currentDockPos = normalized;
  if (persist) saveDockPosition(normalized);
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.dockPos = normalized;
  }
  listeners.forEach((fn) => {
    try {
      fn(normalized);
    } catch {
      /* ignore subscriber errors */
    }
  });
  return normalized;
}

export function subscribeDockPosition(fn: (pos: DockPosition) => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Resolve nearest magnetic dock edge ('bottom' | 'left' | 'right') from pointer release coordinates.
 * Tuned for both ultrawide 2032×960 car screens and compact 1564×666 non-fullscreen viewports.
 */
export function resolveNearestDockPosition(
  clientX: number,
  clientY: number,
  viewportW: number,
  viewportH: number
): DockPosition {
  const w = Math.max(1, viewportW);
  const h = Math.max(1, viewportH);
  const sideZone = Math.min(280, w * 0.22);
  const bottomZone = Math.min(240, h * 0.34);

  const distLeft = Math.max(0, clientX);
  const distRight = Math.max(0, w - clientX);
  const distBottom = Math.max(0, h - clientY);

  if (distLeft <= sideZone && distLeft <= distRight && distLeft <= distBottom * 1.15) {
    return 'left';
  }
  if (distRight <= sideZone && distRight < distLeft && distRight <= distBottom * 1.15) {
    return 'right';
  }
  if (distBottom <= bottomZone) {
    return 'bottom';
  }

  const sideDist = Math.min(distLeft, distRight);
  if (sideDist < distBottom * 1.1) {
    return distLeft <= distRight ? 'left' : 'right';
  }
  return 'bottom';
}

/**
 * Enable 60fps spatial drag-and-snap on any .cos-dock element:
 * - Zero getBoundingClientRect() during pointermove (cached on pointerdown)
 * - Coalesces transform writes inside requestAnimationFrame
 * - Suppresses stray click after a real drag while preserving instant tap responsiveness
 */
export function bindDockDragSnap(
  dockEl: HTMLElement,
  onChanged?: (pos: DockPosition) => void
): () => void {
  let activePointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let viewportW = 1280;
  let viewportH = 720;
  let isDragging = false;
  let rafId: number | null = null;
  let previewEdge: DockPosition = getActiveDockPosition();
  let guideEl: HTMLElement | null = null;
  let suppressNextClick = false;

  const ensureGuide = (): HTMLElement => {
    if (!guideEl) {
      guideEl = document.createElement('div');
      guideEl.className = 'jy-dock-snap-guide';
      guideEl.setAttribute('aria-hidden', 'true');
      document.body.appendChild(guideEl);
    }
    return guideEl;
  };

  const removeGuide = () => {
    guideEl?.remove();
    guideEl = null;
  };

  const flushDragFrame = () => {
    rafId = null;
    if (!isDragging) return;
    const dx = lastX - startX;
    const dy = lastY - startY;
    const baseTx = currentDockPos === 'bottom' ? '-50%' : '0px';
    const baseTy = currentDockPos === 'bottom' ? '0px' : '-50%';
    dockEl.style.transform = `translate3d(calc(${baseTx} + ${dx.toFixed(1)}px), calc(${baseTy} + ${dy.toFixed(1)}px), 0) scale(0.97)`;
    const nextEdge = resolveNearestDockPosition(lastX, lastY, viewportW, viewportH);
    if (nextEdge !== previewEdge) {
      previewEdge = nextEdge;
      ensureGuide().dataset.edge = nextEdge;
    }
  };

  const onPointerDown = (ev: PointerEvent) => {
    if (ev.button !== 0 && ev.pointerType === 'mouse') return;
    activePointerId = ev.pointerId;
    startX = ev.clientX;
    startY = ev.clientY;
    lastX = ev.clientX;
    lastY = ev.clientY;
    viewportW = window.innerWidth || 1280;
    viewportH = window.innerHeight || 720;
    isDragging = false;
    previewEdge = getActiveDockPosition();
  };

  const onPointerMove = (ev: PointerEvent) => {
    if (activePointerId === null || ev.pointerId !== activePointerId) return;
    lastX = ev.clientX;
    lastY = ev.clientY;
    if (!isDragging) {
      const dist = Math.hypot(lastX - startX, lastY - startY);
      if (dist < DRAG_THRESHOLD_PX) return;
      isDragging = true;
      suppressNextClick = true;
      dockEl.classList.add('is-dragging');
      try {
        dockEl.setPointerCapture(ev.pointerId);
      } catch {
        /* ignore */
      }
      const guide = ensureGuide();
      guide.dataset.edge = previewEdge;
    }
    if (rafId === null) {
      rafId = window.requestAnimationFrame(flushDragFrame);
    }
  };

  const finishDrag = (ev: PointerEvent, cancelled: boolean) => {
    if (activePointerId === null || ev.pointerId !== activePointerId) return;
    activePointerId = null;
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (!isDragging) return;
    isDragging = false;
    dockEl.classList.remove('is-dragging');
    dockEl.style.transform = '';
    removeGuide();
    try {
      if (dockEl.hasPointerCapture(ev.pointerId)) {
        dockEl.releasePointerCapture(ev.pointerId);
      }
    } catch {
      /* ignore */
    }
    window.setTimeout(() => {
      suppressNextClick = false;
    }, 80);

    if (!cancelled) {
      const prev = getActiveDockPosition();
      const target = resolveNearestDockPosition(ev.clientX, ev.clientY, viewportW, viewportH);
      applyDockPosition(target, true);
      if (target !== prev) {
        onChanged?.(target);
      }
    }
  };

  const onPointerUp = (ev: PointerEvent) => finishDrag(ev, false);
  const onPointerCancel = (ev: PointerEvent) => finishDrag(ev, true);
  const onClickCapture = (ev: MouseEvent) => {
    if (!suppressNextClick) return;
    ev.preventDefault();
    ev.stopPropagation();
    suppressNextClick = false;
  };

  dockEl.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerCancel, { passive: true });
  dockEl.addEventListener('click', onClickCapture, true);

  return () => {
    if (rafId !== null) window.cancelAnimationFrame(rafId);
    removeGuide();
    dockEl.classList.remove('is-dragging');
    dockEl.style.transform = '';
    dockEl.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    dockEl.removeEventListener('click', onClickCapture, true);
  };
}
