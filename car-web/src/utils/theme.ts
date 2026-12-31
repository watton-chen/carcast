import { syncAllLottieMicroGuards } from './lottieMicro';
import { setPixel3dParallaxActive } from './pixel3dParallax';
import { safeLocalStorage } from './storage';

export type WebTheme = 'frost' | 'light' | 'dark' | 'amoled' | 'pixel3d';
export type Pixel3dMood = 'day' | 'night';

export interface WebThemeMeta {
  id: WebTheme;
  label: string;
  shortDesc: string;
}

export const WEB_THEMES: ReadonlyArray<WebThemeMeta> = [
  { id: 'frost', label: '雾影琉璃', shortDesc: '高透烟熏毛玻璃，壁纸自然透出' },
  { id: 'light', label: '冰透凝霜', shortDesc: '昼间清透浅色玻璃，阳光下清晰' },
  { id: 'dark', label: '曜夜光场', shortDesc: '夜间静谧深色玻璃，柔和不刺眼' },
  { id: 'amoled', label: '纯黑省电', shortDesc: '纯粹深黑底色，夜间护眼省电' },
  { id: 'pixel3d', label: '奇境像素', shortDesc: '像素台阶磁贴 × 破框裸眼 3D 超现实座舱' }
];

const THEME_STORAGE_KEY = 'jycast_web_theme_v1';
const PIXEL3D_MOOD_KEY = 'jycast_pixel3d_mood_v1';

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
let currentPixel3dMood: Pixel3dMood = 'day';
let shiftIdx = 0;
let shiftTimer: number | null = null;

export function normalizeWebTheme(value: unknown): WebTheme {
  if (value === 'frost') return 'frost';
  if (value === 'light') return 'light';
  if (value === 'amoled') return 'amoled';
  if (value === 'pixel3d') return 'pixel3d';
  return 'dark';
}

export function getWebThemeLabel(theme: WebTheme): string {
  return WEB_THEMES.find((t) => t.id === theme)?.label || '曜夜光场';
}

export function loadSavedWebTheme(): WebTheme | null {
  const raw = safeLocalStorage.getItem(THEME_STORAGE_KEY);
  if (raw === 'frost' || raw === 'dark' || raw === 'light' || raw === 'amoled' || raw === 'pixel3d') return raw;
  return null;
}

export function loadPixel3dMood(): Pixel3dMood {
  const raw = safeLocalStorage.getItem(PIXEL3D_MOOD_KEY);
  if (raw === 'night' || raw === 'day') {
    currentPixel3dMood = raw;
  }
  return currentPixel3dMood;
}

export function setPixel3dMood(mood: Pixel3dMood, persist = true): void {
  currentPixel3dMood = mood;
  if (persist) safeLocalStorage.setItem(PIXEL3D_MOOD_KEY, mood);
  if (currentTheme === 'pixel3d') {
    applyWebTheme('pixel3d', false);
  }
}

export function togglePixel3dMood(): Pixel3dMood {
  const next: Pixel3dMood = currentPixel3dMood === 'day' ? 'night' : 'day';
  setPixel3dMood(next, true);
  return next;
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
  const mood = loadPixel3dMood();
  const isPixel3d = normalized === 'pixel3d';
  const isPixelDay = isPixel3d && mood === 'day';
  const isPixelNight = isPixel3d && mood === 'night';

  html.classList.toggle('theme-frost', normalized === 'frost');
  html.classList.toggle('theme-light', normalized === 'light' || isPixelDay);
  html.classList.toggle('theme-amoled', normalized === 'amoled');
  html.classList.toggle('theme-dark', normalized === 'dark');
  html.classList.toggle('theme-pixel3d', isPixel3d);
  html.classList.toggle('pixel3d-day', isPixelDay);
  html.classList.toggle('pixel3d-night', isPixelNight);

  body.classList.toggle('frost', normalized === 'frost');
  body.classList.toggle('light', normalized === 'light' || isPixelDay);
  body.classList.toggle('amoled', normalized === 'amoled');
  body.classList.toggle('pixel3d', isPixel3d);
  body.classList.toggle('pixel3d-day', isPixelDay);
  body.classList.toggle('pixel3d-night', isPixelNight);

  // Critical for Android 12L WebView / Chrome / TBS Force-Dark bypass
  const scheme = normalized === 'light' || isPixelDay ? 'light only' : 'dark only';
  html.style.colorScheme = scheme;
  body.style.colorScheme = scheme;

  const metaColor = document.getElementById('metaThemeColor') as HTMLMetaElement | null;
  if (metaColor) {
    metaColor.content =
      normalized === 'light'
        ? '#f4f5f9'
        : isPixelDay
          ? '#3b78d8'
          : isPixelNight
            ? '#0a0d22'
            : normalized === 'amoled'
              ? '#000000'
              : normalized === 'frost'
                ? '#0b0e16'
                : '#0a0b0f';
  }
  setPixel3dParallaxActive(isPixel3d);
  syncAllLottieMicroGuards();
}

export function cycleWebTheme(from: WebTheme = currentTheme): WebTheme {
  if (from === 'frost') return 'light';
  if (from === 'light') return 'dark';
  if (from === 'dark') return 'amoled';
  if (from === 'amoled') return 'pixel3d';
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
