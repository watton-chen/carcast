export type GlobalToastTone = 'info' | 'success' | 'warn';

let toastEl: HTMLElement | null = null;
let toastDotEl: HTMLElement | null = null;
let toastTextEl: HTMLElement | null = null;
let toastTimer: number | null = null;
let modalOpenCount = 0;

function ensureToastMounted(): void {
  if (toastEl || typeof document === 'undefined') return;
  const el = document.createElement('div');
  el.id = 'jyGlobalToast';
  el.className = 'jy-global-toast';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = `<span class="jy-global-toast-dot" aria-hidden="true"></span><span class="jy-global-toast-txt"></span>`;
  document.body.appendChild(el);
  toastEl = el;
  toastDotEl = el.querySelector('.jy-global-toast-dot');
  toastTextEl = el.querySelector('.jy-global-toast-txt');
}

/**
 * 全站统一车机悬浮轻反馈：
 * 居中偏下安全区上方弹出，瞬时覆盖不排队，自动适配深浅双色主题。
 */
export function showGlobalToast(message: string, tone: GlobalToastTone = 'info', durationMs = 2200): void {
  const clean = message.trim();
  if (!clean || typeof document === 'undefined') return;
  ensureToastMounted();
  if (!toastEl || !toastTextEl || !toastDotEl) return;

  toastTextEl.textContent = clean;
  toastDotEl.dataset.tone = tone;
  toastEl.classList.add('open');

  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
  }
  toastTimer = window.setTimeout(() => {
    toastEl?.classList.remove('open');
    toastTimer = null;
  }, Math.max(1200, durationMs));
}

export function hideGlobalToast(): void {
  if (toastTimer !== null) {
    window.clearTimeout(toastTimer);
    toastTimer = null;
  }
  toastEl?.classList.remove('open');
}

/**
 * 统一模态框/抽屉打开态计数：
 * 只要任意抽屉或弹窗打开，即挂载 `body.modal-open`，让顶部重连胶囊自动淡出让位，彻底杜绝遮挡标题栏。
 */
export function setModalOpenState(open: boolean): void {
  if (typeof document === 'undefined') return;
  modalOpenCount = Math.max(0, modalOpenCount + (open ? 1 : -1));
  document.body.classList.toggle('modal-open', modalOpenCount > 0);
}

export function resetModalOpenState(): void {
  modalOpenCount = 0;
  if (typeof document !== 'undefined') {
    document.body.classList.remove('modal-open');
  }
}
