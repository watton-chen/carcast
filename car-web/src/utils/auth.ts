import { safeSessionStorage } from './storage';

const PIN_STORAGE_KEY = 'carcast_session_pin_v1';

export const WEB_APP_VERSION = '1.15.1';

export function absorbPinFromUrl(): string | null {
  try {
    const url = new URL(window.location.href);
    const pin = url.searchParams.get('pin')?.trim();
    if (pin) {
      setSessionPin(pin);
      url.searchParams.delete('pin');
      window.history.replaceState({}, '', url.pathname + url.search + url.hash);
      return pin;
    }
  } catch { /* ignore */ }
  return getSessionPin();
}

export function getSessionPin(): string | null {
  const val = safeSessionStorage.getItem(PIN_STORAGE_KEY)?.trim();
  return val ? val : null;
}

export function setSessionPin(pin: string | null): void {
  if (pin && pin.trim()) {
    safeSessionStorage.setItem(PIN_STORAGE_KEY, pin.trim());
  } else {
    safeSessionStorage.removeItem(PIN_STORAGE_KEY);
  }
}

export function appendPinQuery(url: string): string {
  const pin = getSessionPin();
  if (!pin) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}pin=${encodeURIComponent(pin)}`;
}

export function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const pin = getSessionPin();
  const headers = new Headers(init.headers || {});
  if (pin) {
    headers.set('X-CarCast-Pin', pin);
  }
  return fetch(input, { ...init, headers });
}
