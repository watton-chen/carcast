export type DockEdge = 'left' | 'right' | 'top' | 'bottom';

export interface FabDockState {
  edge: DockEdge;
  /** Along-edge normalized ratio (0..1) so position adapts cleanly to resize/fullscreen */
  ratio: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface SnapResult {
  edge: DockEdge;
  ratio: number;
  x: number;
  y: number;
}

export function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, val));
}

/**
 * Given the center (cx, cy) of a floating button on release, snap to the nearest
 * of the 4 viewport edges (left, right, top, bottom) with safe margins.
 */
export function snapFabToNearestEdge(
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  fabSize: number,
  edgeInset = 10,
  axisMargin = 24
): SnapResult {
  const safeVw = Math.max(vw, fabSize + axisMargin * 2);
  const safeVh = Math.max(vh, fabSize + axisMargin * 2);

  const distLeft = Math.max(0, cx);
  const distRight = Math.max(0, safeVw - cx);
  const distTop = Math.max(0, cy);
  const distBottom = Math.max(0, safeVh - cy);

  const minDist = Math.min(distLeft, distRight, distTop, distBottom);
  let edge: DockEdge = 'left';
  if (minDist === distLeft) edge = 'left';
  else if (minDist === distRight) edge = 'right';
  else if (minDist === distTop) edge = 'top';
  else edge = 'bottom';

  const minX = axisMargin;
  const maxX = Math.max(minX, safeVw - fabSize - axisMargin);
  const minY = axisMargin;
  const maxY = Math.max(minY, safeVh - fabSize - axisMargin);

  let x = edgeInset;
  let y = clamp(cy - fabSize / 2, minY, maxY);
  let ratio = maxY > minY ? (y - minY) / (maxY - minY) : 0.5;

  if (edge === 'right') {
    x = safeVw - fabSize - edgeInset;
    y = clamp(cy - fabSize / 2, minY, maxY);
    ratio = maxY > minY ? (y - minY) / (maxY - minY) : 0.5;
  } else if (edge === 'top') {
    x = clamp(cx - fabSize / 2, minX, maxX);
    y = edgeInset;
    ratio = maxX > minX ? (x - minX) / (maxX - minX) : 0.5;
  } else if (edge === 'bottom') {
    x = clamp(cx - fabSize / 2, minX, maxX);
    y = safeVh - fabSize - edgeInset;
    ratio = maxX > minX ? (x - minX) / (maxX - minX) : 0.5;
  }

  return { edge, ratio: clamp(ratio, 0, 1), x, y };
}

/**
 * Convert a persisted { edge, ratio } dock state into pixel (x, y) coordinates for the current viewport.
 */
export function resolveFabPosition(
  dock: FabDockState,
  vw: number,
  vh: number,
  fabSize: number,
  edgeInset = 10,
  axisMargin = 24
): Point2D {
  const safeVw = Math.max(vw, fabSize + axisMargin * 2);
  const safeVh = Math.max(vh, fabSize + axisMargin * 2);
  const minX = axisMargin;
  const maxX = Math.max(minX, safeVw - fabSize - axisMargin);
  const minY = axisMargin;
  const maxY = Math.max(minY, safeVh - fabSize - axisMargin);
  const r = clamp(dock.ratio, 0, 1);

  switch (dock.edge) {
    case 'left':
      return { x: edgeInset, y: minY + r * (maxY - minY) };
    case 'right':
      return { x: safeVw - fabSize - edgeInset, y: minY + r * (maxY - minY) };
    case 'top':
      return { x: minX + r * (maxX - minX), y: edgeInset };
    case 'bottom':
      return { x: minX + r * (maxX - minX), y: safeVh - fabSize - edgeInset };
  }
}

/**
 * Place the hierarchical control popover inward from whichever edge the FAB is docked to,
 * clamping strictly within viewport bounds so it never clips off-screen.
 */
export function computePopoverPosition(
  edge: DockEdge,
  fabX: number,
  fabY: number,
  fabSize: number,
  popW: number,
  popH: number,
  vw: number,
  vh: number,
  gap = 12,
  pad = 16
): Point2D {
  let x = pad;
  let y = pad;

  if (edge === 'left') {
    x = fabX + fabSize + gap;
    y = fabY + fabSize / 2 - popH / 2;
  } else if (edge === 'right') {
    x = fabX - popW - gap;
    y = fabY + fabSize / 2 - popH / 2;
  } else if (edge === 'top') {
    x = fabX + fabSize / 2 - popW / 2;
    y = fabY + fabSize + gap;
  } else {
    x = fabX + fabSize / 2 - popW / 2;
    y = fabY - popH - gap;
  }

  return {
    x: clamp(x, pad, Math.max(pad, vw - popW - pad)),
    y: clamp(y, pad, Math.max(pad, vh - popH - pad))
  };
}
