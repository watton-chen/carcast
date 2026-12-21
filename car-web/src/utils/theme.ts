import { syncAllLottieMicroGuards } from './lottieMicro';
import { safeLocalStorage } from './storage';

export type WebTheme = 'frost' | 'light' | 'dark' | 'amoled';

export interface WebThemeMeta {
  id: WebTheme;
  label: string;
  shortDesc: string;
}

export const WEB_THEMES: ReadonlyArray<WebThemeMeta> = [
  { id: 'frost', label: '雾影琉璃', shortDesc: '息屏相框同款高透烟熏毛玻璃 · 壁纸直透' },
  { id: 'light', label: '冰透凝霜', shortDesc: '昼间冰蓝釉面双层玻璃 · 清透高对比' },
  { id: 'dark', label: '曜夜光场', shortDesc: '夜间深海冰曜玻璃 · 低眩光护眼' },
  { id: 'amoled', label: '纯黑 LTPO', shortDesc: '95%+ 纯黑省电像素 · 极致防烧屏' }
];

const THEME_STORAGE_KEY = 'jycast_web_theme_v1';

// 9-point micro pixel-shift cycle (±1..2px) for LTPO OLED burn-in protection
const PIXEL_SHIFT_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
  [-1, -1],
  [0, -1],
  [1, -1]
];

let currentTheme: WebTheme = 'dark';
let shiftIdx = 0;
let shiftTimer: number | null = null;

export function normalizeWebTheme(value: unknown): WebTheme {
  if (value === 'frost') return 'frost';
  if (value === 'light') return 'light';
  if (value === 'amoled') return 'amoled';
  return 'dark';
}

export function getWebThemeLabel(theme: WebTheme): string {
  return WEB_THEMES.find((t) => t.id === theme)?.label || '曜夜光场';
}

export function loadSavedWebTheme(): WebTheme | null {
  const raw = safeLocalStorage.getItem(THEME_STORAGE_KEY);
  if (raw === 'frost' || raw === 'dark' || raw === 'light' || raw === 'amoled') return raw;
  return null;
}

export function saveWebTheme(theme: WebTheme): void {
  safeLocalStorage.setItem(THEME_STORAGE_KEY, theme);
}

export function getActiveWebTheme(): WebTheme {
  return currentTheme;
}

/**
 * Apply theme to BOTH <html> and <body> with explicit color-scheme override
 * so Android 12L car browsers never forcibly invert Light Mode back to Dark.
 */
export function applyWebTheme(theme: WebTheme, persist = false): void {
  const normalized = normalizeWebTheme(theme);
  currentTheme = normalized;
  if (persist) saveWebTheme(normalized);

  const html = document.documentElement;
  const body = document.body;

  html.classList.toggle('theme-frost', normalized === 'frost');
  html.classList.toggle('theme-light', normalized === 'light');
  html.classList.toggle('theme-amoled', normalized === 'amoled');
  html.classList.toggle('theme-dark', normalized === 'dark');

  body.classList.toggle('frost', normalized === 'frost');
  body.classList.toggle('light', normalized === 'light');
  body.classList.toggle('amoled', normalized === 'amoled');

  // Critical for Android 12L WebView / Chrome / TBS Force-Dark bypass
  const scheme = normalized === 'light' ? 'light only' : 'dark only';
  html.style.colorScheme = scheme;
  body.style.colorScheme = scheme;

  const metaColor = document.getElementById('metaThemeColor') as HTMLMetaElement | null;
  if (metaColor) {
    metaColor.content =
      normalized === 'light'
        ? '#e7f0fa'
        : normalized === 'amoled'
          ? '#000000'
          : normalized === 'frost'
            ? '#0a0e18'
            : '#080b12';
  }
  syncAllLottieMicroGuards();
}

export function cycleWebTheme(from: WebTheme = currentTheme): WebTheme {
  if (from === 'frost') return 'light';
  if (from === 'light') return 'dark';
  if (from === 'dark') return 'amoled';
  return 'frost';
}

/**
 * LTPO OLED anti burn-in micro pixel-shift:
 * Shifts static chrome containers by ±1px every 3 minutes — completely invisible
 * at 2032x960 while protecting static dock/clock/border OLED subpixels.
 */
export function startLtpoPixelShift(): void {
  if (shiftTimer !== null) return;
  const applyShift = () => {
    const [dx, dy] = PIXEL_SHIFT_POINTS[shiftIdx % PIXEL_SHIFT_POINTS.length];
    document.documentElement.style.setProperty('--ltpo-shift-x', `${dx}px`);
    document.documentElement.style.setProperty('--ltpo-shift-y', `${dy}px`);
    shiftIdx = (shiftIdx + 1) % PIXEL_SHIFT_POINTS.length;
  };
  applyShift();
  shiftTimer = window.setInterval(applyShift, 180_000);
}
