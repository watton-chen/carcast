import type { LaunchableApp } from '../types';
import type { JiyueIconName } from '../utils/icons';

export type LaunchMode = 'auto' | 'fullscreen' | 'freeform';
export type PhoneAppFilter = 'car' | 'nav' | 'music' | 'video' | 'all';

export interface NavShortcuts {
  home: string;
  work: string;
  provider: 'auto' | 'amap' | 'baidu';
}

export interface MusicWebApp {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  icon: JiyueIconName;
  color: string;
  tag: string;
  embeddable: boolean;
  isSoda?: boolean;
}

/**
 * 经 2032×960 车机分辨率实测核验的音乐网页版清单：
 * - 网易云 / QQ 音乐：无 X-Frame-Options 限制，支持座舱内嵌全屏壳（带返回座舱栏）或独立打开
 * - 酷狗 / 喜马拉雅：服务端返回 X-Frame-Options: SAMEORIGIN，需车机浏览器直接全屏打开
 * - 汽水音乐：字节官方网页目前为客户端下载页（含官方「车载版」APK），优先直连手机端「汽水音乐车载版」com.luna.music.car
 */
export const MUSIC_WEB_APPS: MusicWebApp[] = [
  {
    id: 'soda_music',
    title: '汽水音乐',
    subtitle: '推荐手机车载版收听',
    url: 'https://music.douyin.com/qishui',
    icon: 'soda',
    color: '#00c896',
    tag: '',
    embeddable: false,
    isSoda: true
  },
  {
    id: 'netease_web',
    title: '网易云音乐',
    subtitle: '歌单与每日推荐',
    url: 'https://music.163.com/',
    icon: 'music',
    color: '#e11d48',
    tag: '',
    embeddable: true
  },
  {
    id: 'qqmusic_web',
    title: 'QQ音乐',
    subtitle: '扫码同步个人曲库',
    url: 'https://y.qq.com/',
    icon: 'musicWave',
    color: '#16a34a',
    tag: '',
    embeddable: true
  },
  {
    id: 'apple_music_web',
    title: 'Apple Music',
    subtitle: '资料库与电台',
    url: 'https://music.apple.com/cn/new',
    icon: 'musicDouble',
    color: '#fa243c',
    tag: '',
    embeddable: false
  },
  {
    id: 'kugou_web',
    title: '酷狗音乐',
    subtitle: '在线听歌与热榜',
    url: 'https://www.kugou.com/',
    icon: 'headphones',
    color: '#0284c7',
    tag: '',
    embeddable: false
  },
  {
    id: 'ximalaya_web',
    title: '喜马拉雅',
    subtitle: 'www.ximalaya.com · 听书播客广播',
    url: 'https://www.ximalaya.com/',
    icon: 'radio',
    color: '#ea580c',
    tag: '听书电台',
    embeddable: false
  }
];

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

/**
 * 过滤并排序手机端原生大屏应用（严格限定仅车机版 / HD 版）：
 * 1. 仅保留 carEdition === true 的应用
 * 2. 用户置顶（★）始终最前，其次汽水音乐车载版（com.luna.music.car）置顶
 */
export function sortAndFilterPhoneApps(
  apps: LaunchableApp[],
  filter: PhoneAppFilter,
  query: string,
  pinned: Set<string>
): LaunchableApp[] {
  const q = query.trim().toLowerCase();
  let list = apps.filter((a) => Boolean(a.carEdition));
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
    return 0;
  });
}
