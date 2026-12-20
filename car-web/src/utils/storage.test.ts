import { describe, expect, it } from 'vitest';
import { createSafeStorage } from './storage';

describe('safeStorage automotive browser fallback', () => {
  it('falls back to in-memory Map when native storage throws SecurityError', () => {
    const s = createSafeStorage(() => {
      throw new Error('SecurityError: storage disabled');
    });
    expect(s.isMemoryFallback).toBe(true);
    expect(s.getItem('pin')).toBeNull();
    s.setItem('pin', '123456');
    expect(s.getItem('pin')).toBe('123456');
    s.removeItem('pin');
    expect(s.getItem('pin')).toBeNull();
  });

  it('uses native storage when available and falls back cleanly if setItem throws later', () => {
    const backing = new Map<string, string>();
    let failWrites = false;
    const fakeNative = {
      getItem: (k: string) => backing.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (failWrites) throw new Error('QuotaExceededError');
        backing.set(k, v);
      },
      removeItem: (k: string) => {
        backing.delete(k);
      },
      clear: () => backing.clear(),
      key: () => null,
      get length() {
        return backing.size;
      }
    } as Storage;

    const s = createSafeStorage(() => fakeNative);
    expect(s.isMemoryFallback).toBe(false);
    s.setItem('theme', 'light');
    expect(s.getItem('theme')).toBe('light');

    failWrites = true;
    expect(() => s.setItem('extra', 'val')).not.toThrow();
  });
});
