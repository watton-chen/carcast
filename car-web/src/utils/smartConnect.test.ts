import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildRecoveryCandidates,
  loadKnownOrigins,
  normalizeOrigin,
  rememberReachableOrigin
} from './smartConnect';

describe('smartConnect resilient LAN discovery', () => {
  beforeEach(() => {
    const map = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k: string) => map.get(k) ?? null,
        setItem: (k: string, v: string) => map.set(k, v),
        removeItem: (k: string) => map.delete(k)
      },
      configurable: true
    });
  });

  it('normalizes origins and remembers up to 5 recent reachable hosts', () => {
    expect(normalizeOrigin('http://10.79.1.25:8889/portal')).toBe('http://10.79.1.25:8889');
    expect(normalizeOrigin('not-a-url')).toBeNull();

    rememberReachableOrigin('http://10.79.1.25:8889');
    rememberReachableOrigin('http://192.168.43.1:8889');
    rememberReachableOrigin('http://10.79.1.25:8889');
    expect(loadKnownOrigins()).toEqual(['http://10.79.1.25:8889', 'http://192.168.43.1:8889']);
  });

  it('builds deduplicated recovery candidates excluding current dead origin', () => {
    rememberReachableOrigin('http://10.79.1.25:8889');
    const list = buildRecoveryCandidates('http://10.79.1.25:8889', '8889');
    expect(list).not.toContain('http://10.79.1.25:8889');
    expect(list).toContain('http://jycast.local:8889');
    expect(list).toContain('http://172.20.10.1:8889');
    expect(list).toContain('http://192.168.43.1:8889');
  });
});
