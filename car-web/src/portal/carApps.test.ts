import { describe, expect, it } from 'vitest';
import type { LaunchableApp } from '../types';
import { MUSIC_WEB_APPS, sortAndFilterPhoneApps } from './carApps';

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

  it('provides curated music web apps including Soda Music, NetEase, QQ Music, and Apple Music', () => {
    const ids = MUSIC_WEB_APPS.map((m) => m.id);
    expect(ids).toContain('soda_music');
    expect(ids).toContain('netease_web');
    expect(ids).toContain('qqmusic_web');
    expect(ids).toContain('apple_music_web');
    const am = MUSIC_WEB_APPS.find((m) => m.id === 'apple_music_web');
    expect(am?.url).toBe('https://music.apple.com/cn/new');
    expect(am?.embeddable).toBe(false);
  });
});
