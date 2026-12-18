import type { HostInfo, MediaListResponse, MediaRoot, PortalConfig } from '../types';

export async function getInfo(): Promise<HostInfo> {
  const res = await fetch('/api/info');
  return (await res.json()) as HostInfo;
}

export async function getConfig(): Promise<PortalConfig> {
  const res = await fetch('/api/config');
  return (await res.json()) as PortalConfig;
}

export async function listMediaRoots(): Promise<MediaRoot[]> {
  const res = await fetch('/api/media/roots');
  return (await res.json()) as MediaRoot[];
}

export async function listMedia(rootId: string, path = ''): Promise<MediaListResponse> {
  const q = new URLSearchParams({ rootId, path });
  const res = await fetch(`/api/media/list?${q.toString()}`);
  return (await res.json()) as MediaListResponse;
}

export function getMediaStreamUrl(rootId: string, path: string): string {
  const q = new URLSearchParams({ rootId, path });
  return `/api/media/stream?${q.toString()}`;
}

export function openCast(): void {
  window.location.href = '/cast';
}

export function openPortal(): void {
  window.location.href = '/portal';
}

export function openMedia(): void {
  window.location.href = '/media';
}
