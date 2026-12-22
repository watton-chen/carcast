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

export interface PopoverPlacement extends Point2D {
  maxHeight: number;
  origin: string;
}

export interface BarRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SnapResult extends BarRect {
  edge: DockEdge;
  ratio: number;
}

export function clamp(val: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(max, Math.max(min, val));
}

export function barSizeForEdge(edge: DockEdge, shortSide: number, longSide: number): { width: number; height: number } {
  return edge === 'top' || edge === 'bottom'
    ? { width: longSide, height: shortSide }
    : { width: shortSide, height: longSide };
}

/**
 * Given the center (cx, cy) of the floating control bar on release, snap to the nearest
 * of the 4 viewport edges (left, right, top, bottom) and auto-orient (vertical on L/R, horizontal on T/B).
 */
export function snapFabToNearestEdge(
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  shortSide: number,
  longSide: number = shortSide,
  edgeInset = 10,
  axisMargin = 20,
  bottomInset = 44
): SnapResult {
  const safeVw = Math.max(vw, longSide + axisMargin * 2);
  const safeVh = Math.max(vh, longSide + axisMargin * 2);
  const effBottomInset = Math.max(edgeInset, bottomInset);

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

  const { width, height } = barSizeForEdge(edge, shortSide, longSide);
  const minX = axisMargin;
  const maxX = Math.max(minX, safeVw - width - axisMargin);
  const minY = axisMargin;
  const maxY = Math.max(minY, safeVh - height - axisMargin);

  let x = edgeInset;
  let y = clamp(cy - height / 2, minY, maxY);
  let ratio = maxY > minY ? (y - minY) / (maxY - minY) : 0.5;

  if (edge === 'right') {
    x = safeVw - width - edgeInset;
    y = clamp(cy - height / 2, minY, maxY);
    ratio = maxY > minY ? (y - minY) / (maxY - minY) : 0.5;
  } else if (edge === 'top') {
    x = clamp(cx - width / 2, minX, maxX);
    y = edgeInset;
    ratio = maxX > minX ? (x - minX) / (maxX - minX) : 0.5;
  } else if (edge === 'bottom') {
    x = clamp(cx - width / 2, minX, maxX);
    y = safeVh - height - effBottomInset;
    ratio = maxX > minX ? (x - minX) / (maxX - minX) : 0.5;
  }

  return { edge, ratio: clamp(ratio, 0, 1), x, y, width, height };
}

/**
 * Convert a persisted { edge, ratio } dock state into pixel rect for the current viewport.
 */
export function resolveFabPosition(
  dock: FabDockState,
  vw: number,
  vh: number,
  shortSide: number,
  longSide: number = shortSide,
  edgeInset = 10,
  axisMargin = 20,
  bottomInset = 44
): BarRect {
  const safeVw = Math.max(vw, longSide + axisMargin * 2);
  const safeVh = Math.max(vh, longSide + axisMargin * 2);
  const effBottomInset = Math.max(edgeInset, bottomInset);
  const { width, height } = barSizeForEdge(dock.edge, shortSide, longSide);
  const minX = axisMargin;
  const maxX = Math.max(minX, safeVw - width - axisMargin);
  const minY = axisMargin;
  const maxY = Math.max(minY, safeVh - height - axisMargin);
  const r = clamp(dock.ratio, 0, 1);

  switch (dock.edge) {
    case 'left':
      return { x: edgeInset, y: minY + r * (maxY - minY), width, height };
    case 'right':
      return { x: safeVw - width - edgeInset, y: minY + r * (maxY - minY), width, height };
    case 'top':
      return { x: minX + r * (maxX - minX), y: edgeInset, width, height };
    case 'bottom':
      return { x: minX + r * (maxX - minX), y: safeVh - height - effBottomInset, width, height };
  }
}

/**
 * Place the "More" popover inward from whichever edge the floating bar is docked to,
 * clamping strictly within viewport bounds and computing a safe maxHeight so it never
 * overlaps the docked floating bar (especially on bottom/top edges).
 */
export function computePopoverPosition(
  edge: DockEdge,
  barX: number,
  barY: number,
  barW: number,
  barH: number,
  popW: number,
  popH: number,
  vw: number,
  vh: number,
  gap = 14,
  pad = 16
): PopoverPlacement {
  let x = pad;
  let y = pad;
  let maxHeight = Math.max(240, vh - pad * 2);
  let origin = 'center';

  if (edge === 'left') {
    x = barX + barW + gap;
    const effH = Math.min(popH, maxHeight);
    y = barY + barH / 2 - effH / 2;
    origin = 'left center';
  } else if (edge === 'right') {
    x = barX - popW - gap;
    const effH = Math.min(popH, maxHeight);
    y = barY + barH / 2 - effH / 2;
    origin = 'right center';
  } else if (edge === 'top') {
    const startY = barY + barH + gap;
    maxHeight = Math.max(220, vh - startY - pad);
    x = barX + barW / 2 - popW / 2;
    y = startY;
    origin = 'top center';
    return {
      x: clamp(x, pad, Math.max(pad, vw - popW - pad)),
      y: clamp(y, pad, Math.max(pad, vh - Math.min(popH, maxHeight) - pad)),
      maxHeight,
      origin
    };
  } else {
    maxHeight = Math.max(220, barY - gap - pad);
    const effH = Math.min(popH, maxHeight);
    x = barX + barW / 2 - popW / 2;
    y = barY - effH - gap;
    origin = 'bottom center';
    return {
      x: clamp(x, pad, Math.max(pad, vw - popW - pad)),
      y: clamp(y, pad, Math.max(pad, barY - effH - gap)),
      maxHeight,
      origin
    };
  }

  return {
    x: clamp(x, pad, Math.max(pad, vw - popW - pad)),
    y: clamp(y, pad, Math.max(pad, vh - Math.min(popH, maxHeight) - pad)),
    maxHeight,
    origin
  };
}
