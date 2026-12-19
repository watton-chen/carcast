/**
 * JY Cast 车机端轻量动效与边缘柔化生命周期工具
 * - 严守 /cast 零覆盖层与零 transform 硬不变量（防 Android 12L 硬解视频黑屏）
 * - 动画结束后自动清理 class 与内联延迟，保持 LTPO OLED 1Hz 静置省电
 */

const EDGE_VIGNETTE_ID = 'cosEdgeVignette';
export const MAX_STAGGER_ITEMS = 6;
export const STAGGER_STEP_MS = 18;

/**
 * 同步管理四边柔和羽化层（#cosEdgeVignette）：
 * 仅在 /portal 与 /media 展示，使 Web 座舱边缘自然融入车机原生边框；
 * 进入 /cast 投屏页后严格隐藏（/cast 本身纯黑铺底且绝不干扰硬解视频合成）。
 */
export function syncEdgeVignette(isCastRoute: boolean): HTMLElement | null {
  if (typeof document === 'undefined' || !document.body) return null;
  let el = document.getElementById(EDGE_VIGNETTE_ID);
  if (!el) {
    el = document.createElement('div');
    el.id = EDGE_VIGNETTE_ID;
    el.className = 'cos-edge-vignette';
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
  }
  el.style.display = isCastRoute ? 'none' : 'block';
  return el;
}

/**
 * 计算 Tab 切换方向（用于方向感知微滑入动效）
 */
export function resolveTabSwapDirection(
  order: readonly string[],
  fromTab: string,
  toTab: string
): 'left' | 'right' {
  const fromIdx = order.indexOf(fromTab);
  const toIdx = order.indexOf(toTab);
  if (fromIdx < 0 || toIdx < 0 || toIdx >= fromIdx) return 'right';
  return 'left';
}

/**
 * 为新渲染的卡片列表添加克制的错峰微浮现（最多前 6 张，18ms 步进），
 * 动画结束后立即移除 class 释放 GPU 合成层，保障 LTPO 1Hz 静置。
 */
export function applyStaggerReveal(container: HTMLElement, selector: string): void {
  const nodes = container.querySelectorAll<HTMLElement>(selector);
  const count = Math.min(nodes.length, MAX_STAGGER_ITEMS);
  for (let i = 0; i < count; i++) {
    const el = nodes[i];
    el.style.animationDelay = `${i * STAGGER_STEP_MS}ms`;
    el.classList.add('cos-stagger-in');
    el.addEventListener(
      'animationend',
      () => {
        el.classList.remove('cos-stagger-in');
        el.style.animationDelay = '';
      },
      { once: true }
    );
  }
}

/**
 * 统一弹窗 / 全屏遮罩的 170ms 双向柔和退场，防止瞬间闪消。
 */
export function closeOverlayAnimated(
  overlay: HTMLElement | null | undefined,
  onRemoved?: () => void
): void {
  if (!overlay) {
    onRemoved?.();
    return;
  }
  if (overlay.dataset.closing === '1') return;
  overlay.dataset.closing = '1';
  overlay.classList.add('cos-modal-closing');
  window.setTimeout(() => {
    overlay.remove();
    onRemoved?.();
  }, 170);
}
