import { safeLocalStorage } from './storage';

const HISTORY_KEY = 'jycast_host_history_v1';
const MAX_HISTORY = 5;

export function normalizeOrigin(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    if (!u.hostname) return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

export function loadKnownOrigins(): string[] {
  try {
    const raw = safeLocalStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((x) => (typeof x === 'string' ? normalizeOrigin(x) : null))
      .filter((x): x is string => Boolean(x))
      .slice(0, MAX_HISTORY);
  } catch {
    return [];
  }
}

export function rememberReachableOrigin(origin: string): string[] {
  const norm = normalizeOrigin(origin);
  if (!norm) return loadKnownOrigins();
  const next = [norm, ...loadKnownOrigins().filter((x) => x !== norm)].slice(0, MAX_HISTORY);
  safeLocalStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  return next;
}

/**
 * 构建切网自愈并发探测候选列表：
 * 1. 已记录的历史可达地址（最新优先）
 * 2. 固定 mDNS 域名（jycast.local:<port>）
 * 3. iOS 个人热点固定网关（172.20.10.1:<port>）与主流 Android 热点网关（192.168.43.1:<port>）
 */
export function buildRecoveryCandidates(currentOrigin: string, port = '8889'): string[] {
  const normCurrent = normalizeOrigin(currentOrigin);
  const p = /^\d+$/.test(port) ? port : '8889';
  const ordered = [
    ...loadKnownOrigins(),
    `http://jycast.local:${p}`,
    `http://172.20.10.1:${p}`,
    `http://192.168.43.1:${p}`,
    `http://192.168.137.1:${p}`
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of ordered) {
    const norm = normalizeOrigin(item);
    if (!norm || norm === normCurrent || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

async function probeOrigin(origin: string, timeoutMs = 1100): Promise<string | null> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? window.setTimeout(() => ctrl.abort(), timeoutMs) : 0;
  try {
    const res = await fetch(`${origin}/api/auth/status`, {
      method: 'GET',
      cache: 'no-store',
      mode: 'cors',
      signal: ctrl?.signal
    });
    if (res.ok) return origin;
    return null;
  } catch {
    return null;
  } finally {
    if (timer) window.clearTimeout(timer);
  }
}

/**
 * 并发竞速探测所有候选地址，返回最快响应的可用手机服务 Origin（未找到返回 null）。
 */
export async function raceAlternativeHost(currentOrigin: string, port = '8889'): Promise<string | null> {
  const candidates = buildRecoveryCandidates(currentOrigin, port);
  if (candidates.length === 0) return null;
  return new Promise<string | null>((resolve) => {
    let pending = candidates.length;
    let settled = false;
    for (const c of candidates) {
      void probeOrigin(c).then((hit) => {
        if (settled) return;
        if (hit) {
          settled = true;
          resolve(hit);
          return;
        }
        pending -= 1;
        if (pending <= 0) resolve(null);
      });
    }
  });
}

/**
 * 注册轻量离线自愈 Service Worker（仅在安全上下文或 localhost/局域网允许时静默注册，失败无副作用）。
 */
export function registerOfflineRecoverySw(): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
  } catch { /* ignore */ }
}
