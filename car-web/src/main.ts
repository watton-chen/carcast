import './styles.css';
import { CastView } from './cast';
import { MediaView } from './media';
import { PortalView } from './portal';
import type { HostInfo, PortalConfig } from './types';
import { DEFAULT_PORTAL_CONFIG, normalizeConfig } from './utils/config';
import { CarCastWsClient } from './utils/wsClient';

const appEl = document.getElementById('app') as HTMLElement;
const ws = new CarCastWsClient();

let currentConfig: PortalConfig = structuredClone(DEFAULT_PORTAL_CONFIG);
let currentInfo: HostInfo | null = null;
let activeView: { destroy: () => void; render?: () => void } | null = null;
let currentRoute = normalizeRoute(window.location.pathname);

function normalizeRoute(pathname: string): '/portal' | '/cast' | '/media' {
  if (pathname.startsWith('/cast')) return '/cast';
  if (pathname.startsWith('/media')) return '/media';
  return '/portal';
}

function navigate(path: string): void {
  const next = normalizeRoute(path);
  if (window.location.pathname !== next) {
    window.history.pushState({}, '', next);
  }
  currentRoute = next;
  mountRoute();
}

function mountRoute(): void {
  activeView?.destroy();
  activeView = null;

  if (currentRoute === '/cast') {
    activeView = new CastView({
      container: appEl,
      ws,
      getInfo: () => currentInfo,
      navigate
    });
  } else if (currentRoute === '/media') {
    activeView = new MediaView({
      container: appEl,
      navigate
    });
  } else {
    activeView = new PortalView({
      container: appEl,
      getConfig: () => currentConfig,
      getInfo: () => currentInfo,
      isWsConnected: () => ws.isConnected(),
      navigate
    });
  }
}

async function bootstrap(): Promise<void> {
  try {
    const [infoRes, cfgRes] = await Promise.all([fetch('/api/info'), fetch('/api/config')]);
    if (infoRes.ok) currentInfo = (await infoRes.json()) as HostInfo;
    if (cfgRes.ok) currentConfig = normalizeConfig((await cfgRes.json()) as Partial<PortalConfig>);
  } catch {
    // 离线降级为默认配置
  }

  ws.onJson((msg) => {
    if (msg.type === 'status' && msg.info) {
      currentInfo = msg.info as HostInfo;
      if (currentRoute === '/portal') activeView?.render?.();
    } else if (msg.type === 'config_updated' && msg.config) {
      currentConfig = normalizeConfig(msg.config as Partial<PortalConfig>);
      if (currentRoute === '/portal') activeView?.render?.();
    }
  });

  ws.onState(() => {
    if (currentRoute === '/portal') activeView?.render?.();
  });

  window.addEventListener('popstate', () => {
    currentRoute = normalizeRoute(window.location.pathname);
    mountRoute();
  });

  ws.connect();
  mountRoute();
}

bootstrap();
