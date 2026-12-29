import type { LaunchableApp, WidgetOpenMode } from '../types';
import type { JiyueIconName } from '../utils/icons';

export type LaunchMode = 'auto' | 'fullscreen' | 'freeform';
export type PhoneAppFilter = 'car' | 'nav' | 'music' | 'video' | 'all';

export interface NavShortcuts {
  home: string;
  work: string;
  provider: 'auto' | 'amap' | 'baidu';
}

export interface PluginTemplate {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  icon: JiyueIconName;
  color: string;
  openMode: WidgetOpenMode;
}

/**
 * 仅在用户主动打开「+ 添加扩展 / 插件」时供快捷填入的可选模板（绝不预装到桌面）。
 */
export const OPTIONAL_PLUGIN_TEMPLATES: readonly PluginTemplate[] = [
  {
    id: 'tpl_jellyfin',
    title: 'Jellyfin 影院',
    subtitle: '自建媒体服务器',
    url: 'http://192.168.1.2:8096',
    icon: 'film',
    color: '#6b21d9',
    openMode: 'embed'
  },
  {
    id: 'tpl_emby',
    title: 'Emby 影院',
    subtitle: '自建家庭影音库',
    url: 'http://192.168.1.2:8096',
    icon: 'film',
    color: '#10b981',
    openMode: 'embed'
  },
  {
    id: 'tpl_alist',
    title: 'AList 网盘',
    subtitle: '私有云盘直连',
    url: 'http://192.168.1.2:5244',
    icon: 'folder',
    color: '#0284c7',
    openMode: 'embed'
  },
  {
    id: 'tpl_netease',
    title: '网易云音乐',
    subtitle: 'music.163.com',
    url: 'https://music.163.com/',
    icon: 'music',
    color: '#e11d48',
    openMode: 'embed'
  },
  {
    id: 'tpl_qqmusic',
    title: 'QQ音乐',
    subtitle: 'y.qq.com',
    url: 'https://y.qq.com/',
    icon: 'musicWave',
    color: '#16a34a',
    openMode: 'embed'
  },
  {
    id: 'tpl_apple_music',
    title: 'Apple Music',
    subtitle: 'music.apple.com',
    url: 'https://music.apple.com/cn/new',
    icon: 'musicDouble',
    color: '#fa243c',
    openMode: 'tab'
  },
  {
    id: 'tpl_bili',
    title: '哔哩哔哩',
    subtitle: 'm.bilibili.com',
    url: 'https://m.bilibili.com/',
    icon: 'film',
    color: '#db2777',
    openMode: 'tab'
  },
  {
    id: 'tpl_ximalaya',
    title: '喜马拉雅',
    subtitle: 'www.ximalaya.com',
    url: 'https://www.ximalaya.com/',
    icon: 'radio',
    color: '#ea580c',
    openMode: 'tab'
  }
];

const PINNED_APPS_KEY = 'jycast_pinned_apps_v1';
const LAUNCH_MODE_KEY = 'jycast_launch_mode_v1';
const NAV_SHORTCUTS_KEY = 'jycast_nav_shortcuts_v1';
const NAV_RECENT_DESTS_KEY = 'jycast_nav_recent_dests_v1';
const MAX_RECENT_NAV_DESTS = 3;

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
  return 'fullscreen';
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

export function loadRecentNavDests(): string[] {
  try {
    const raw = localStorage.getItem(NAV_RECENT_DESTS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return arr
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .slice(0, MAX_RECENT_NAV_DESTS);
      }
    }
  } catch { /* ignore */ }
  return [];
}

export function pushRecentNavDest(dest: string): string[] {
  const clean = dest.trim();
  const prev = loadRecentNavDests();
  if (!clean) return prev;
  const next = [clean, ...prev.filter((d) => d !== clean)].slice(0, MAX_RECENT_NAV_DESTS);
  try {
    localStorage.setItem(NAV_RECENT_DESTS_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
  return next;
}

/**
 * 过滤并排序手机应用列表：
 * - `car` 标签严格限定车机版 / HD 版原生大屏应用
 * - `all` 标签或主动搜索时开放全部已安装手机应用（含微信、小红书、抖音等，支持右窗竖屏分屏）
 * - 用户置顶（★）始终最前，其次汽水音乐车载版与车机/HD 优先
 */
export function sortAndFilterPhoneApps(
  apps: LaunchableApp[],
  filter: PhoneAppFilter,
  query: string,
  pinned: Set<string>
): LaunchableApp[] {
  const q = query.trim().toLowerCase();
  let list = filter === 'all' || q.length > 0 ? [...apps] : apps.filter((a) => Boolean(a.carEdition));
  if (q) {
    list = list.filter(
      (a) => a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q)
    );
  } else if (filter !== 'car' && filter !== 'all') {
    list = list.filter((a) => a.category === filter);
  }

  return list.sort((a, b) => {
    const pa = pinned.has(a.packageName) ? 0 : 1;
    const pb = pinned.has(b.packageName) ? 0 : 1;
    if (pa !== pb) return pa - pb;
    const sa = a.packageName === 'com.luna.music.car' ? 0 : 1;
    const sb = b.packageName === 'com.luna.music.car' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    const ca = a.carEdition ? 0 : 1;
    const cb = b.carEdition ? 0 : 1;
    if (ca !== cb) return ca - cb;
    return a.label.localeCompare(b.label, 'zh-CN');
  });
}
