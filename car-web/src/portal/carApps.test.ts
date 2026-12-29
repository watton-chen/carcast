import { describe, expect, it } from 'vitest';
import type { LaunchableApp } from '../types';
import { OPTIONAL_PLUGIN_TEMPLATES, loadRecentNavDests, pushRecentNavDest, sortAndFilterPhoneApps } from './carApps';

const sampleApps: LaunchableApp[] = [
  {
    packageName: 'com.tencent.qqmusic',
    activityName: '.AppStarterActivity',
    label: 'QQ音乐',
    color: '#10B981',
    category: 'music',
    categoryLabel: '音乐',
    landscapeFriendly: false,
    portraitLocked: true,
    carEdition: false
  },
  {
    packageName: 'com.autonavi.amapauto',
    activityName: '.Main',
    label: '高德地图车机版',
    color: '#0284C7',
    category: 'nav',
    categoryLabel: '车机导航',
    landscapeFriendly: true,
    portraitLocked: false,
    carEdition: true
  },
  {
    packageName: 'com.luna.music.car',
    activityName: '.MainActivity',
    label: '汽水音乐车载版',
    color: '#10B981',
    category: 'music',
    categoryLabel: '汽水车载',
    landscapeFriendly: true,
    portraitLocked: false,
    carEdition: true
  }
];

describe('sortAndFilterPhoneApps (strict Car/HD mode)', () => {
  it('excludes non-Car/HD portrait phone apps and prioritizes Soda Music Car edition', () => {
    const out = sortAndFilterPhoneApps(sampleApps, 'car', '', new Set());
    expect(out.map((a) => a.packageName)).toEqual([
      'com.luna.music.car',
      'com.autonavi.amapauto'
    ]);
  });

  it('keeps user-pinned Car/HD app at the very top', () => {
    const out = sortAndFilterPhoneApps(sampleApps, 'car', '', new Set(['com.autonavi.amapauto']));
    expect(out[0].packageName).toBe('com.autonavi.amapauto');
    expect(out[1].packageName).toBe('com.luna.music.car');
  });

  it('unlocks all installed phone apps under "all" filter while ranking Car/HD first', () => {
    const out = sortAndFilterPhoneApps(sampleApps, 'all', '', new Set());
    expect(out.map((a) => a.packageName)).toEqual([
      'com.luna.music.car',
      'com.autonavi.amapauto',
      'com.tencent.qqmusic'
    ]);
  });

  it('keeps third-party templates strictly optional (not pre-installed on desktop)', () => {
    expect(OPTIONAL_PLUGIN_TEMPLATES.length).toBeGreaterThan(0);
    for (const tpl of OPTIONAL_PLUGIN_TEMPLATES) {
      expect(tpl.url).toMatch(/^https?:\/\//);
      expect(['embed', 'tab']).toContain(tpl.openMode);
    }
  });

  it('stores up to 3 deduplicated recent navigation destinations in MRU order', () => {
    const store = new Map<string, string>();
    const orig = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => { store.set(k, v); }
      }
    });
    try {
      pushRecentNavDest('万象城');
      pushRecentNavDest('虹桥机场');
      pushRecentNavDest('陆家嘴');
      pushRecentNavDest('静安寺');
      expect(loadRecentNavDests()).toEqual(['静安寺', '陆家嘴', '虹桥机场']);
      // Re-pushing existing item moves it to front without duplicating
      expect(pushRecentNavDest('虹桥机场')).toEqual(['虹桥机场', '静安寺', '陆家嘴']);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: orig });
    }
  });
});
