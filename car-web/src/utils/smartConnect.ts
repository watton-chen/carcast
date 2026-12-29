import { safeLocalStorage } from './storage';

const HISTORY_KEY = 'jycast_host_history_v1';
const MAX_HISTORY = 10;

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
 * 记住手机端上报的全部局域网网卡 IP 与固定域名（例如手机热点 IP + 车机热点 IP + jycast.local），
 * 切网断连时可立刻并发竞速探测所有已知地址，避免手工输 IP。
 */
export function rememberHostEndpoints(
  ips: string[] | undefined,
  port: number | string = 8889,
  mdnsHost = 'jycast.local'
): string[] {
  const p = String(port || '8889').replace(/[^0-9]/g, '') || '8889';
  const fresh: string[] = [];
  if (Array.isArray(ips)) {
    for (const rawIp of ips) {
      const ip = String(rawIp || '').trim();
      if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip) && ip !== '127.0.0.1' && ip !== '0.0.0.0') {
        fresh.push(`http://${ip}:${p}`);
      }
    }
  }
  if (mdnsHost && mdnsHost.trim()) {
    fresh.push(`http://${mdnsHost.trim()}:${p}`);
  }
  const merged = [...fresh, ...loadKnownOrigins()];
  const seen = new Set<string>();
  const next: string[] = [];
  for (const item of merged) {
    const norm = normalizeOrigin(item);
    if (!norm || seen.has(norm)) continue;
    seen.add(norm);
    next.push(norm);
    if (next.length >= MAX_HISTORY) break;
  }
  safeLocalStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  return next;
}

/**
 * 从当前已访问过的 IPv4 地址推导同子网 .1 网关（适配 Android 12+ 随机 10.x.y.1 / 192.168.x.1 热点网关）。
 */
export function deriveSubnetGatewayOrigin(rawOrigin: string, port = '8889'): string | null {
  try {
    const u = new URL(rawOrigin);
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(u.hostname);
    if (!m) return null;
    const p = /^\d+$/.test(port) ? port : u.port || '8889';
    return `http://${m[1]}.${m[2]}.${m[3]}.1:${p}`;
  } catch {
    return null;
  }
}

/**
 * 构建切网自愈并发探测候选列表：
 * 1. 已记录的历史可达地址与手机上报的多网卡 IP（最新优先）
 * 2. 当前地址及历史地址所在子网的 .1 网关
 * 3. 固定 mDNS 域名（jycast.local:<port>）
 * 4. iOS 热点网关（172.20.10.1）与主流 Android 热点网关（192.168.43.1 / 192.168.49.1 / 192.168.137.1）
 */
export function buildRecoveryCandidates(
  currentOrigin: string,
  port = '8889',
  includeCurrent = false
): string[] {
  const normCurrent = normalizeOrigin(currentOrigin);
  const p = /^\d+$/.test(port) ? port : '8889';
  const known = loadKnownOrigins();
  const subnetGateways: string[] = [];
  const gwSource = [currentOrigin, ...known];
  for (const s of gwSource) {
    const gw = deriveSubnetGatewayOrigin(s, p);
    if (gw) subnetGateways.push(gw);
  }
  const ordered = [
    ...(includeCurrent && normCurrent ? [normCurrent] : []),
    ...known,
    `http://jycast.local:${p}`,
    ...subnetGateways,
    `http://172.20.10.1:${p}`,
    `http://192.168.43.1:${p}`,
    `http://192.168.49.1:${p}`,
    `http://192.168.137.1:${p}`
  ];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of ordered) {
    const norm = normalizeOrigin(item);
    if (!norm || (!includeCurrent && norm === normCurrent) || seen.has(norm)) continue;
    seen.add(norm);
    out.push(norm);
  }
  return out;
}

export async function probeOrigin(origin: string, timeoutMs = 1100): Promise<string | null> {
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
export async function raceAlternativeHost(
  currentOrigin: string,
  port = '8889',
  includeCurrent = false
): Promise<string | null> {
  const candidates = buildRecoveryCandidates(currentOrigin, port, includeCurrent);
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
