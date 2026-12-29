import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildRecoveryCandidates,
  deriveSubnetGatewayOrigin,
  loadKnownOrigins,
  normalizeOrigin,
  rememberHostEndpoints,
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

  it('normalizes origins and remembers recent reachable hosts', () => {
    expect(normalizeOrigin('http://10.79.1.25:8889/portal')).toBe('http://10.79.1.25:8889');
    expect(normalizeOrigin('not-a-url')).toBeNull();

    rememberReachableOrigin('http://10.79.1.25:8889');
    rememberReachableOrigin('http://192.168.43.1:8889');
    rememberReachableOrigin('http://10.79.1.25:8889');
    expect(loadKnownOrigins()).toEqual(['http://10.79.1.25:8889', 'http://192.168.43.1:8889']);
  });

  it('remembers all multi-interface phone IPs and derives .1 subnet gateways', () => {
    rememberHostEndpoints(['10.79.1.25', '192.168.43.1', '127.0.0.1'], 8889, 'jycast.local');
    expect(loadKnownOrigins()).toEqual([
      'http://10.79.1.25:8889',
      'http://192.168.43.1:8889',
      'http://jycast.local:8889'
    ]);
    expect(deriveSubnetGatewayOrigin('http://10.79.1.25:8889', '8889')).toBe('http://10.79.1.1:8889');
    expect(deriveSubnetGatewayOrigin('http://jycast.local:8889', '8889')).toBeNull();
  });

  it('builds deduplicated recovery candidates including derived subnet gateway and hotspot defaults', () => {
    rememberReachableOrigin('http://10.79.1.25:8889');
    const list = buildRecoveryCandidates('http://10.79.1.25:8889', '8889');
    expect(list).not.toContain('http://10.79.1.25:8889');
    expect(list).toContain('http://jycast.local:8889');
    expect(list).toContain('http://10.79.1.1:8889');
    expect(list).toContain('http://172.20.10.1:8889');
    expect(list).toContain('http://192.168.43.1:8889');
    expect(list).toContain('http://192.168.49.1:8889');
  });
});
