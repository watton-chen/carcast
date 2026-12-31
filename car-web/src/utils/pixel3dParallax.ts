/**
 * 奇境像素 3D（pixel3d）裸眼 3D 视差引擎（60fps GPU-Only）
 * - 严格仅更新 CSS 自定义属性供 transform: translate3d / rotateX / rotateY 使用
 * - 严禁驱动 box-shadow 过渡动画；非 pixel3d 主题或页面隐藏时 0Hz 完全停转
 */

let active = false;
let rafId: number | null = null;
let targetX = 0;
let targetY = 0;
let curX = 0;
let curY = 0;
let lastPointerTs = 0;
let bound = false;

function applyVars(nx: number, ny: number): void {
  const root = document.documentElement.style;
  root.setProperty('--px3d-ox', `${(nx * 5.5).toFixed(2)}px`);
  root.setProperty('--px3d-oy', `${(ny * 4.0).toFixed(2)}px`);
  root.setProperty('--px3d-sx', `${(-nx * 4.5).toFixed(2)}px`);
  root.setProperty('--px3d-sy', `${(-ny * 3.5).toFixed(2)}px`);
  root.setProperty('--px3d-rx', `${(-ny * 5.5).toFixed(2)}deg`);
  root.setProperty('--px3d-ry', `${(nx * 6.5).toFixed(2)}deg`);
}

function resetVars(): void {
  applyVars(0, 0);
}

function onPointerMove(ev: PointerEvent): void {
  if (!active) return;
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  targetX = Math.max(-1, Math.min(1, (ev.clientX / w - 0.5) * 2));
  targetY = Math.max(-1, Math.min(1, (ev.clientY / h - 0.5) * 2));
  lastPointerTs = performance.now();
}

function onVisibilityChange(): void {
  if (document.hidden) {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  } else if (active && rafId === null) {
    rafId = window.requestAnimationFrame(tick);
  }
}

function tick(now: number): void {
  if (!active || document.hidden) {
    rafId = null;
    return;
  }
  // 指针静置超过 2.8s 后切换为极克制 0.25Hz 超现实呼吸浮空，始终保留裸眼立体感
  if (now - lastPointerTs > 2800) {
    const t = now * 0.0012;
    targetX = Math.sin(t) * 0.42;
    targetY = Math.cos(t * 0.78) * 0.32;
  }
  curX += (targetX - curX) * 0.10;
  curY += (targetY - curY) * 0.10;
  applyVars(curX, curY);
  rafId = window.requestAnimationFrame(tick);
}

export function setPixel3dParallaxActive(enabled: boolean): void {
  if (active === enabled) return;
  active = enabled;

  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (enabled) {
    if (!bound) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
      document.addEventListener('visibilitychange', onVisibilityChange);
      bound = true;
    }
    if (!document.hidden && rafId === null) {
      rafId = window.requestAnimationFrame(tick);
    }
  } else {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    targetX = 0;
    targetY = 0;
    curX = 0;
    curY = 0;
    resetVars();
  }
}
