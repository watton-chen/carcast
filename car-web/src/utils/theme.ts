export type WebTheme = 'dark' | 'light' | 'amoled';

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
  if (value === 'light') return 'light';
  if (value === 'amoled') return 'amoled';
  return 'dark';
}

export function loadSavedWebTheme(): WebTheme | null {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === 'dark' || raw === 'light' || raw === 'amoled') return raw;
  } catch { /* ignore */ }
  return null;
}

export function saveWebTheme(theme: WebTheme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch { /* ignore */ }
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

  html.classList.toggle('theme-light', normalized === 'light');
  html.classList.toggle('theme-amoled', normalized === 'amoled');
  html.classList.toggle('theme-dark', normalized === 'dark');

  body.classList.toggle('light', normalized === 'light');
  body.classList.toggle('amoled', normalized === 'amoled');

  // Critical for Android 12L WebView / Chrome / TBS Force-Dark bypass
  const scheme = normalized === 'light' ? 'light only' : 'dark only';
  html.style.colorScheme = scheme;
  body.style.colorScheme = scheme;

  const metaColor = document.getElementById('metaThemeColor') as HTMLMetaElement | null;
  if (metaColor) {
    metaColor.content = normalized === 'light' ? '#f4f6fb' : normalized === 'amoled' ? '#000000' : '#080b12';
  }
}

export function cycleWebTheme(from: WebTheme = currentTheme): WebTheme {
  if (from === 'dark') return 'amoled';
  if (from === 'amoled') return 'light';
  return 'dark';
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
