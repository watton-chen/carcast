/**
 * Car-browser-safe Storage wrapper.
 * Some embedded automotive WebViews disable localStorage / sessionStorage
 * (throwing SecurityError or QuotaExceededError) even though WebRTC works.
 * Automatically falls back to an in-memory Map so the app never white-screens.
 */
export interface SafeStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  readonly isMemoryFallback: boolean;
}

export function createSafeStorage(getter: () => Storage | undefined): SafeStorageLike {
  const mem = new Map<string, string>();
  let native: Storage | null = null;
  try {
    const s = getter();
    if (s) {
      const probe = '__jycast_storage_probe__';
      s.setItem(probe, '1');
      s.removeItem(probe);
      native = s;
    }
  } catch {
    native = null;
  }

  return {
    get isMemoryFallback() {
      return native === null;
    },
    getItem(key: string): string | null {
      if (native) {
        try {
          return native.getItem(key);
        } catch {
          // fallback below
        }
      }
      return mem.has(key) ? (mem.get(key) as string) : null;
    },
    setItem(key: string, value: string): void {
      if (native) {
        try {
          native.setItem(key, value);
          return;
        } catch {
          // fallback below
        }
      }
      mem.set(key, String(value));
    },
    removeItem(key: string): void {
      if (native) {
        try {
          native.removeItem(key);
          return;
        } catch {
          // fallback below
        }
      }
      mem.delete(key);
    }
  };
}

export const safeLocalStorage: SafeStorageLike = createSafeStorage(() =>
  typeof window !== 'undefined' ? window.localStorage : undefined
);

export const safeSessionStorage: SafeStorageLike = createSafeStorage(() =>
  typeof window !== 'undefined' ? window.sessionStorage : undefined
);
