import type { LaunchableApp } from '../types';

export type LaunchMode = 'auto' | 'fullscreen' | 'freeform';
export type PhoneAppFilter = 'car' | 'nav' | 'music' | 'video' | 'all';

export interface NavShortcuts {
  home: string;
  work: string;
  provider: 'auto' | 'amap' | 'baidu';
}

const PINNED_APPS_KEY = 'jycast_pinned_apps_v1';
const LAUNCH_MODE_KEY = 'jycast_launch_mode_v1';
const NAV_SHORTCUTS_KEY = 'jycast_nav_shortcuts_v1';

export function loadPinnedApps(): Set<string> {
  try {
    const raw = localStorage.getItem(PINNED_APPS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return new Set(arr.filter((x): x is string => typeof x === 'string'));
    }
  } catch { /* ignore */ }
  return new Set();
}

export function savePinnedApps(set: Set<string>): void {
  try {
    localStorage.setItem(PINNED_APPS_KEY, JSON.stringify(Array.from(set)));
  } catch { /* ignore */ }
}

export function loadLaunchMode(): LaunchMode {
  try {
    const v = localStorage.getItem(LAUNCH_MODE_KEY);
    if (v === 'auto' || v === 'fullscreen' || v === 'freeform') return v;
  } catch { /* ignore */ }
  return 'auto';
}

export function saveLaunchMode(mode: LaunchMode): void {
  try {
    localStorage.setItem(LAUNCH_MODE_KEY, mode);
  } catch { /* ignore */ }
}

export function loadNavShortcuts(): NavShortcuts {
  try {
    const raw = localStorage.getItem(NAV_SHORTCUTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<NavShortcuts>;
      return {
        home: typeof parsed.home === 'string' ? parsed.home.trim() : '',
        work: typeof parsed.work === 'string' ? parsed.work.trim() : '',
        provider: parsed.provider === 'amap' || parsed.provider === 'baidu' ? parsed.provider : 'auto'
      };
    }
  } catch { /* ignore */ }
  return { home: '', work: '', provider: 'auto' };
}

export function saveNavShortcuts(next: NavShortcuts): void {
  try {
    localStorage.setItem(NAV_SHORTCUTS_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
}

/**
 * 过滤并排序手机端可启动应用：
 * 1. 用户置顶（★）始终最前
 * 2. 车机版 / HD 平板版优先
 * 3. 在 'car' 优选模式下自动过滤纯竖屏手机 App（除非被用户显式置顶）
 */
export function sortAndFilterPhoneApps(
  apps: LaunchableApp[],
  filter: PhoneAppFilter,
  query: string,
  pinned: Set<string>
): LaunchableApp[] {
  const q = query.trim().toLowerCase();
  let list = apps.slice();
  if (q) {
    list = list.filter(
      (a) => a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
    );
  } else if (filter === 'car') {
    const preferred = list.filter((a) => pinned.has(a.packageName) || a.carEdition || a.landscapeFriendly);
    list = preferred.length > 0 ? preferred : list;
  } else if (filter !== 'all') {
    list = list.filter((a) => a.category === filter);
  }

  return list.sort((a, b) => {
    const pa = pinned.has(a.packageName) ? 0 : 1;
    const pb = pinned.has(b.packageName) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const ca = a.carEdition ? 0 : 1;
    const cb = b.carEdition ? 0 : 1;
    if (ca !== cb) return ca - cb;
    return 0;
  });
}
