import { describe, expect, it } from 'vitest';
import type { LaunchableApp } from '../types';
import { sortAndFilterPhoneApps } from './carApps';

const sampleApps: LaunchableApp[] = [
  {
    packageName: 'com.tencent.mm',
    activityName: '.ui.LauncherUI',
    label: '微信',
    color: '#10B981',
    category: 'other',
    categoryLabel: '竖屏应用',
    landscapeFriendly: false,
    portraitLocked: true,
    carEdition: false
  },
  {
    packageName: 'com.autonavi.minimap',
    activityName: '.Splash',
    label: '高德地图',
    color: '#0284C7',
    category: 'nav',
    categoryLabel: '导航',
    landscapeFriendly: true,
    portraitLocked: false,
    carEdition: false
  },
  {
    packageName: 'com.autonavi.amapauto',
    activityName: '.Main',
    label: '高德地图车机版',
    color: '#0284C7',
    category: 'nav',
    categoryLabel: '车机/HD',
    landscapeFriendly: true,
    portraitLocked: false,
    carEdition: true
  }
];

describe('sortAndFilterPhoneApps', () => {
  it('filters out portrait-only apps in car tab and prioritizes carEdition', () => {
    const out = sortAndFilterPhoneApps(sampleApps, 'car', '', new Set());
    expect(out.map((a) => a.packageName)).toEqual([
      'com.autonavi.amapauto',
      'com.autonavi.minimap'
    ]);
  });

  it('keeps user-pinned portrait apps at the very top', () => {
    const out = sortAndFilterPhoneApps(sampleApps, 'car', '', new Set(['com.tencent.mm']));
    expect(out[0].packageName).toBe('com.tencent.mm');
    expect(out[1].packageName).toBe('com.autonavi.amapauto');
  });

  it('finds all matching apps via search query regardless of tab', () => {
    const out = sortAndFilterPhoneApps(sampleApps, 'car', '微信', new Set());
    expect(out).toHaveLength(1);
    expect(out[0].packageName).toBe('com.tencent.mm');
  });
});
