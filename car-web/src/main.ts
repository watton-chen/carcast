import './styles.css';
import './styles/jiyue-robo-os.css';
import { PortalView } from './portal';
import { cockpitStore, resolveInitialRoute, type CockpitRoute } from './store/cockpitStore';
import type { HostInfo, PortalConfig, WallpaperAlbumItem } from './types';
import { absorbPinFromUrl, authFetch, setSessionPin, WEB_APP_VERSION } from './utils/auth';
import { carAudioBridge } from './utils/carAudioBridge';
import { applyDockPosition, loadDockPosition } from './utils/dockPosition';
import { ensureIconGradientDefs, jyIcon } from './utils/icons';
import { enterBrowserFullscreen, isFullscreenActive, onFullscreenChange } from './utils/fullscreen';
import { closeOverlayAnimated, syncEdgeVignette } from './utils/motion';
import { ReconnectCapsule } from './utils/reconnectCapsule';
import { resetModalOpenState } from './utils/toast';
import {
  buildRecoveryCandidates,
  raceAlternativeHost,
  registerOfflineRecoverySw,
  rememberHostEndpoints,
  rememberReachableOrigin
} from './utils/smartConnect';
import { applyWebTheme, loadSavedWebTheme, startLtpoPixelShift, type WebTheme } from './utils/theme';
import { applyWallpaperState, registerAutoRotateHandler, setInteractiveHostMeta, setWallpaperAlbum } from './utils/wallpaper';
import { CarCastWsClient } from './utils/wsClient';

(window as unknown as { __JYCAST_BOOT_OK__?: boolean }).__JYCAST_BOOT_OK__ = true;
ensureIconGradientDefs();
registerOfflineRecoverySw();
rememberReachableOrigin(window.location.origin);

document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('page-hidden', document.visibilityState !== 'visible');
});

const appEl = document.getElementById('app') as HTMLElement;
const ws = new CarCastWsClient();

const SAFETY_ACK_KEY = 'carcast_driving_safety_ack_v1';
const AUTO_ARRIVAL_DONE_KEY = 'jycast_auto_arrival_done_v1';

// 双宿主槽位：portalHost 常驻保活（切去 /cast 不销毁 DOM，切回 0ms 零闪屏），routeHost 挂载 /cast 或 /media
const portalHost = document.createElement('div');
portalHost.id = 'portalHost';
portalHost.className = 'cos-route-host';
portalHost.style.display = 'none';

const routeHost = document.createElement('div');
routeHost.id = 'routeHost';
routeHost.className = 'cos-route-host';
routeHost.style.display = 'none';

appEl.innerHTML = '';
appEl.append(portalHost, routeHost);

let portalView: PortalView | null = null;
let transientView: { destroy: () => void } | null = null;
let routeMountSeq = 0;
let recoverySweepInFlight = false;
let currentRoute: CockpitRoute = resolveInitialRoute(window.location.pathname, window.location.search);
let currentMediaFilter: 'all' | 'video' | 'audio' = parseMediaFilter(window.location.search);

function normalizeRoute(pathname: string): CockpitRoute {
  if (pathname.startsWith('/carlink')) return '/carlink';
  if (pathname.startsWith('/cast')) return '/cast';
  if (pathname.startsWith('/media')) return '/media';
  return '/portal';
}

function parseMediaFilter(search: string): 'all' | 'video' | 'audio' {
  try {
    const f = new URLSearchParams(search).get('filter');
    if (f === 'video' || f === 'audio') return f;
  } catch { /* ignore */ }
  return 'all';
}

function navigate(path: string): void {
  const [pathname, searchPart = ''] = path.split('?');
  const next = normalizeRoute(pathname);
  // 投屏 / 独立副屏 / 原厂手车互联在用户点击同步栈内立即触发浏览器全屏
  if (next === '/cast' || next === '/carlink') {
    void enterBrowserFullscreen(document.documentElement);
  }
  currentMediaFilter = next === '/media' ? parseMediaFilter(searchPart ? `?${searchPart}` : '') : 'all';
  const fullUrl = searchPart ? `${next}?${searchPart}` : next;
  if (window.location.pathname + window.location.search !== fullUrl) {
    window.history.pushState({}, '', fullUrl);
  }
  currentRoute = next;
  cockpitStore.setRoute(next);
  mountRoute();
}

function persistConfigToHost(cfg: PortalConfig): void {
  void authFetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cfg)
  }).catch(() => {});
}

function updateHostTheme(next: WebTheme): void {
  // 先更新 DOM 主题与 currentTheme，再通知 Store 订阅者补丁顶栏胶囊文案，避免读到旧主题名
  applyWebTheme(next, true);
  const changed = cockpitStore.setConfig({ theme: next });
  if (changed.length > 0) {
    applyWallpaperState(cockpitStore.getState().config, currentRoute === '/cast' || currentRoute === '/carlink');
    persistConfigToHost(cockpitStore.getState().config);
  }
}

function updateHostWallpaper(
  partial: Partial<Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId' | 'wallpaperDim' | 'wallpaperBurnInGuard'>>
): void {
  const changed = cockpitStore.setConfig(partial);
  if (changed.length > 0) {
    applyWallpaperState(cockpitStore.getState().config, currentRoute === '/cast' || currentRoute === '/carlink');
    persistConfigToHost(cockpitStore.getState().config);
  }
}

function updateHostWidgets(widgets: PortalConfig['widgets']): void {
  const changed = cockpitStore.setConfig({ widgets });
  if (changed.length > 0) {
    persistConfigToHost(cockpitStore.getState().config);
  }
}

function ensurePortalMounted(): PortalView {
  if (!portalView) {
    portalView = new PortalView({
      container: portalHost,
      ws,
      getConfig: () => cockpitStore.getState().config,
      getInfo: () => cockpitStore.getState().info,
      isWsConnected: () => cockpitStore.getState().wsConnected,
      onSelectTheme: updateHostTheme,
      onUpdateWallpaper: updateHostWallpaper,
      onUpdateWidgets: updateHostWidgets,
      navigate
    });
  }
  return portalView;
}

function playViewFadeIn(hostEl: HTMLElement): void {
  hostEl.classList.remove('cos-view-enter');
  void hostEl.offsetWidth;
  hostEl.classList.add('cos-view-enter');
  hostEl.addEventListener('animationend', () => hostEl.classList.remove('cos-view-enter'), { once: true });
}

function mountRoute(): void {
  const seq = ++routeMountSeq;
  const isVideoSurface = currentRoute === '/cast' || currentRoute === '/carlink';
  const cfg = cockpitStore.getState().config;
  document.body.classList.toggle('route-away', currentRoute !== '/portal');

  // 关键防闪时序：离开 /cast 或 /carlink 切回 /portal 或 /media 时，必须先恢复壁纸层与 body.has-wallpaper，
  // 再显示座舱 DOM，彻底杜绝首帧闪出默认纯色主题！
  if (!isVideoSurface) {
    applyWallpaperState(cfg, false);
    syncEdgeVignette(false);
  }

  if (transientView) {
    transientView.destroy();
    transientView = null;
    routeHost.innerHTML = '';
    resetModalOpenState();
  }

  if (currentRoute === '/portal') {
    routeHost.style.display = 'none';
    const pv = ensurePortalMounted();
    portalHost.style.display = 'block';
    pv.setActive(true);
    playViewFadeIn(portalHost);
    return;
  }

  // 切去 /cast、/carlink 或 /media：保活 portalHost DOM（仅隐藏并暂停轮询与动画），切回 0ms 瞬时显露
  if (portalView) {
    portalView.setActive(false);
  }
  portalHost.style.display = 'none';
  routeHost.style.display = 'block';

  // 路由级动态分包按需加载：首屏座舱 JS 体积减半，冷启动与 60fps 流畅度显著提升
  if (currentRoute === '/carlink') {
    applyWallpaperState(cfg, true);
    syncEdgeVignette(true);
    void import('./carlink').then(({ CarLinkView }) => {
      if (seq !== routeMountSeq || currentRoute !== '/carlink') return;
      transientView = new CarLinkView({
        container: routeHost,
        getInfo: () => cockpitStore.getState().info,
        navigate
      });
    });
  } else if (currentRoute === '/cast') {
    applyWallpaperState(cfg, true);
    syncEdgeVignette(true);
    void import('./cast').then(({ CastView }) => {
      if (seq !== routeMountSeq || currentRoute !== '/cast') return;
      transientView = new CastView({
        container: routeHost,
        ws,
        getInfo: () => cockpitStore.getState().info,
        navigate
      });
    });
  } else {
    void import('./media').then(({ MediaView }) => {
      if (seq !== routeMountSeq || currentRoute !== '/media') return;
      transientView = new MediaView({
        container: routeHost,
        navigate,
        initialFilter: currentMediaFilter
      });
      playViewFadeIn(routeHost);
    });
  }
}

/**
 * JY Cast 车机大键 6 位安全码解锁面板（当宿主机开启 PIN 保护且尚未鉴权时显示）
 */
function promptPinUnlock(initialLockedSeconds = 0): Promise<void> {
  return new Promise((resolve) => {
    let digits = '';
    const overlay = document.createElement('div');
    overlay.className = 'cos-modal-backdrop';
    overlay.innerHTML = `
      <div class="cos-modal-card cos-pin-card">
        <div class="cos-modal-head">
          <div>
            <div class="cos-modal-title jy-inline-label">${jyIcon('lock', 20)}<span>输入访问安全码</span></div>
            <div class="cos-modal-sub">请输入手机上显示的 6 位数字</div>
          </div>
        </div>
        <div class="pin-dots" id="pinDots">
          ${Array.from({ length: 6 }).map(() => '<span class="pin-dot"></span>').join('')}
        </div>
        <div class="pin-error" id="pinErr">${initialLockedSeconds > 0 ? `尝试次数过多，请 ${initialLockedSeconds} 秒后再试` : ''}</div>
        <div class="pin-keypad" id="pinKeypad">
          ${['1', '2', '3', '4', '5', '6', '7', '8', '9', '清空', '0', '⌫']
            .map((k) => `<button class="pin-key" data-k="${k}">${k}</button>`)
            .join('')}
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    const dotsEl = overlay.querySelector('#pinDots') as HTMLElement;
    const errEl = overlay.querySelector('#pinErr') as HTMLElement;

    const renderDots = () => {
      const spans = dotsEl.querySelectorAll('.pin-dot');
      spans.forEach((sp, idx) => {
        sp.classList.toggle('filled', idx < digits.length);
      });
    };

    const submitPin = async () => {
      errEl.textContent = '验证中...';
      try {
        const res = await fetch('/api/auth/verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: digits })
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          remainingAttempts?: number;
          lockedSeconds?: number;
        };
        if (res.ok && data.ok) {
          setSessionPin(digits);
          closeOverlayAnimated(overlay, () => resolve());
          return;
        }
        digits = '';
        renderDots();
        if (res.status === 429 && data.lockedSeconds) {
          errEl.textContent = `尝试次数过多，请 ${data.lockedSeconds} 秒后再试`;
        } else if (typeof data.remainingAttempts === 'number') {
          errEl.textContent = `安全码错误，还可重试 ${data.remainingAttempts} 次`;
        } else {
          errEl.textContent = data.error || '安全码校验失败';
        }
      } catch {
        errEl.textContent = '连接手机失败，请检查热点或 Wi-Fi';
      }
    };

    overlay.querySelector('#pinKeypad')?.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest('button[data-k]') as HTMLButtonElement | null;
      if (!btn) return;
      const k = btn.dataset.k || '';
      if (k === '清空') {
        digits = '';
        errEl.textContent = '';
      } else if (k === '⌫') {
        digits = digits.slice(0, -1);
      } else if (digits.length < 6) {
        digits += k;
        errEl.textContent = '';
      }
      renderDots();
      if (digits.length === 6) {
        void submitPin();
      }
    });
  });
}

/**
 * 车机端首次连接欢迎礼遇（极简克制 + 收藏固定网址提示 + 行车安全确认，同意后不再重复打扰）
 */
function ensureDrivingSafetyNotice(): void {
  try {
    if (localStorage.getItem(SAFETY_ACK_KEY) === '1') return;
  } catch {
    return;
  }
  const info = cockpitStore.getState().info;
  const fixedHint = info?.fixedUrl
    ? `把 <code>${info.fixedUrl}</code> 加入浏览器收藏（务必使用 http://），下次上车直接点开。`
    : '把当前网址加入浏览器收藏（务必使用 http://），下次上车直接点开。';
  const overlay = document.createElement('div');
  overlay.className = 'cos-modal-backdrop';
  overlay.innerHTML = `
    <div class="cos-modal-card cos-welcome-card">
      <div class="cos-welcome-car-stage" aria-hidden="true">
        <div class="cos-welcome-car-sprite"></div>
        <img class="cos-welcome-car-hero" src="/assets/jiyue/jiyue_07.webp" alt="" />
      </div>
      <div class="cos-welcome-title">欢迎来到 JY Cast</div>
      <div class="cos-welcome-lead">把手机，自然融进车机大屏</div>
      <div class="cos-welcome-points">
        <div class="cos-welcome-point">${jyIcon('sparkle', 16)}<span>${fixedHint}</span></div>
        <div class="cos-welcome-point">${jyIcon('shield', 16)}<span>行车期间请勿操作屏幕，请由副驾或驻车时使用。</span></div>
      </div>
      <div class="cos-welcome-actions">
        <button class="cos-primary-btn cos-welcome-cta" id="safetyAckBtn">进入座舱</button>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  overlay.querySelector('#safetyAckBtn')?.addEventListener('click', () => {
    try { localStorage.setItem(SAFETY_ACK_KEY, '1'); } catch { /* ignore */ }
    closeOverlayAnimated(overlay);
  });
}

async function bootstrap(): Promise<void> {
  absorbPinFromUrl();
  applyDockPosition(loadDockPosition(), false);
  const syncFullscreenRoot = () => {
    document.documentElement.classList.toggle('is-fullscreen', isFullscreenActive());
  };
  syncFullscreenRoot();
  onFullscreenChange(syncFullscreenRoot);
  const savedTheme = loadSavedWebTheme();
  if (savedTheme) applyWebTheme(savedTheme, false);
  startLtpoPixelShift();

  // 1. 先检查宿主机是否开启了安全码保护
  try {
    const authRes = await authFetch('/api/auth/status');
    if (authRes.ok) {
      const auth = (await authRes.json()) as {
        pinRequired?: boolean;
        authenticated?: boolean;
        lockedSeconds?: number;
      };
      if (auth.pinRequired && !auth.authenticated) {
        await promptPinUnlock(auth.lockedSeconds || 0);
      }
    }
  } catch {
    // 离线降级
  }

  // 2. 拉取宿主状态、桌面配置与相册壁纸图集
  try {
    const [infoRes, cfgRes, albumRes] = await Promise.all([
      authFetch('/api/info'),
      authFetch('/api/config'),
      authFetch('/api/wallpapers').catch(() => null)
    ]);
    if (infoRes.ok) {
      const info = (await infoRes.json()) as HostInfo;
      cockpitStore.setInfo(info);
      rememberHostEndpoints(info.ips, info.port, info.mdnsHost);
      setInteractiveHostMeta({
        htmlConfigured: Boolean(info.interactiveHtmlConfigured),
        htmlVersion: info.interactiveHtmlVersion || 0,
        customCarModelConfigured: Boolean(info.customCarModelConfigured),
        customCarModelVersion: info.customCarModelVersion || 0
      });
    }
    if (albumRes && albumRes.ok) {
      const items = (await albumRes.json()) as WallpaperAlbumItem[];
      setWallpaperAlbum(items);
      cockpitStore.bumpAlbumRev();
    }
    if (cfgRes.ok) {
      const incoming = (await cfgRes.json()) as Partial<PortalConfig>;
      cockpitStore.setConfig(incoming);
      const cfg = cockpitStore.getState().config;
      applyWebTheme(cfg.theme, true);
      applyWallpaperState(cfg, currentRoute === '/cast');
    }
  } catch {
    const cfg = cockpitStore.getState().config;
    applyWebTheme(savedTheme ?? cfg.theme, false);
    applyWallpaperState(cfg, currentRoute === '/cast');
  }

  registerAutoRotateHandler((patch) => {
    updateHostWallpaper(patch);
  });

  // 3. 启动全局音频桥接器（跨 /cast ↔ /portal ↔ 息屏相框 无缝保活）
  carAudioBridge.attach(ws);

  ws.onJson((msg) => {
    if (msg.type === 'status' && msg.info) {
      const info = msg.info as HostInfo;
      cockpitStore.setInfo(info);
      rememberHostEndpoints(info.ips, info.port, info.mdnsHost);
      setInteractiveHostMeta({
        htmlConfigured: Boolean(info.interactiveHtmlConfigured),
        htmlVersion: info.interactiveHtmlVersion || 0,
        customCarModelConfigured: Boolean(info.customCarModelConfigured),
        customCarModelVersion: info.customCarModelVersion || 0
      });
    } else if (msg.type === 'config_updated' && msg.config) {
      if (Array.isArray(msg.album)) {
        setWallpaperAlbum(msg.album as WallpaperAlbumItem[]);
        cockpitStore.bumpAlbumRev();
        portalView?.onAlbumUpdated();
      } else {
        void authFetch('/api/wallpapers')
          .then((r) => (r.ok ? (r.json() as Promise<WallpaperAlbumItem[]>) : null))
          .then((items) => {
            if (items) {
              setWallpaperAlbum(items);
              cockpitStore.bumpAlbumRev();
              portalView?.onAlbumUpdated();
            }
          })
          .catch(() => {});
      }
      const changed = cockpitStore.setConfig(msg.config as Partial<PortalConfig>);
      // Diff Guard：仅当远端配置确实与本地不同时才应用主题/壁纸，绝不因自身 PUT 回声触发重绘闪屏
      if (changed.length > 0) {
        const cfg = cockpitStore.getState().config;
        if (changed.includes('theme')) {
          applyWebTheme(cfg.theme, true);
        }
        if (changed.includes('theme') || changed.includes('wallpaper')) {
          applyWallpaperState(cfg, currentRoute === '/cast');
        }
        portalView?.onAlbumUpdated();
      }
    } else if (msg.type === 'photo_frame_cmd' && typeof msg.action === 'string') {
      const act = msg.action;
      if (act === 'enter' && currentRoute !== '/portal') {
        navigate('/portal');
      }
      if (currentRoute === '/portal') {
        ensurePortalMounted().handlePhotoFrameCommand(act);
      }
    }
  });

  const jumpToOrigin = (targetOrigin: string) => {
    const targetUrl = `${targetOrigin}${window.location.pathname}${window.location.search}`;
    if (targetOrigin === window.location.origin) {
      ws.reconnectNow();
      return;
    }
    window.location.replace(targetUrl);
  };

  const reconnectCapsule = new ReconnectCapsule({
    onReconnectNow: () => {
      ws.reconnectNow();
      void runRecoverySweep(true);
    },
    onSelectOrigin: (origin) => jumpToOrigin(origin)
  });

  // 全站 Esc 快捷键：优先收起切址面板或任意打开中的抽屉/弹窗
  window.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (reconnectCapsule.isSheetOpen()) {
      ev.preventDefault();
      reconnectCapsule.closeSheet();
      return;
    }
    const closeBtn = document.querySelector<HTMLButtonElement>(
      '#castAppsModal[style*="flex"] #appsCloseBtn, #castTextModal[style*="flex"] #textCloseBtn, .cos-modal-backdrop .cos-modal-close, .cos-modal-backdrop [data-modal-close]'
    );
    if (closeBtn) {
      ev.preventDefault();
      closeBtn.click();
    }
  });

  let disconnectRecoveryTimer: number | null = null;
  let disconnectCapsuleTimer: number | null = null;
  let hasEverConnected = false;

  const clearRecoveryTimers = () => {
    if (disconnectRecoveryTimer != null) {
      window.clearTimeout(disconnectRecoveryTimer);
      disconnectRecoveryTimer = null;
    }
    if (disconnectCapsuleTimer != null) {
      window.clearTimeout(disconnectCapsuleTimer);
      disconnectCapsuleTimer = null;
    }
  };

  const runRecoverySweep = async (includeCurrent = false): Promise<void> => {
    if (cockpitStore.getState().wsConnected || recoverySweepInFlight) return;
    const port = window.location.port || '8889';
    const candidates = buildRecoveryCandidates(window.location.origin, port, includeCurrent);
    recoverySweepInFlight = true;
    try {
      const hit = await raceAlternativeHost(window.location.origin, port, includeCurrent);
      if (hit && !cockpitStore.getState().wsConnected) {
        if (hit !== window.location.origin) {
          reconnectCapsule.updateStatus(`已发现手机 ${hit.replace(/^https?:\/\//, '')}，正在秒连…`);
          jumpToOrigin(hit);
          return;
        }
        ws.reconnectNow();
      }
    } catch {
      // ignore probe errors
    } finally {
      recoverySweepInFlight = false;
      if (!cockpitStore.getState().wsConnected) {
        reconnectCapsule.show(candidates.length);
        disconnectRecoveryTimer = window.setTimeout(() => {
          disconnectRecoveryTimer = null;
          void runRecoverySweep(false);
        }, 3000);
      }
    }
  };

  ws.onState((connected) => {
    cockpitStore.setWsConnected(connected);
    if (connected) {
      hasEverConnected = true;
      rememberReachableOrigin(window.location.origin);
      clearRecoveryTimers();
      reconnectCapsule.hide();
      return;
    }
    // 刚打开页面首帧建立连接中不闪烁胶囊，仅在断连或超过 2.5s 未连上时温柔浮现
    if (disconnectRecoveryTimer == null && !recoverySweepInFlight) {
      disconnectRecoveryTimer = window.setTimeout(() => {
        disconnectRecoveryTimer = null;
        void runRecoverySweep(false);
      }, 2000);
    }
    if (disconnectCapsuleTimer == null) {
      disconnectCapsuleTimer = window.setTimeout(() => {
        disconnectCapsuleTimer = null;
        if (!cockpitStore.getState().wsConnected) {
          const cnt = buildRecoveryCandidates(window.location.origin, window.location.port || '8889', true).length;
          reconnectCapsule.show(cnt);
        }
      }, hasEverConnected ? 2500 : 3200);
    }
  });

  // 上车直达（仅在全新车机浏览器会话且位于默认座舱页时触发一次；手动点回座舱绝不重复跳走）
  const maybeApplyAutoArrival = () => {
    if (currentRoute !== '/portal') return;
    try {
      if (sessionStorage.getItem(AUTO_ARRIVAL_DONE_KEY) === '1') return;
    } catch { /* ignore */ }
    const info = cockpitStore.getState().info;
    const mode = info?.autoArrivalMode;
    if (!mode || mode === 'portal') return;
    try { sessionStorage.setItem(AUTO_ARRIVAL_DONE_KEY, '1'); } catch { /* ignore */ }
    if (mode === 'carlink' && info?.supportsCarLink) {
      if (!info.carLinkActive) {
        void authFetch('/api/carlink/start', { method: 'POST' }).catch(() => {});
      }
      navigate('/carlink');
    } else if (mode === 'virtual_cast' && info?.shizukuReady) {
      if (!info.casting) {
        void authFetch('/api/shizuku/start-virtual', { method: 'POST' }).catch(() => {});
      }
      navigate('/cast');
    }
  };

  ws.connect();
  if (currentRoute === '/portal' && window.location.pathname !== '/' && window.location.pathname !== '/portal') {
    try {
      window.history.replaceState({}, '', '/portal');
    } catch { /* ignore */ }
  }
  cockpitStore.setRoute(currentRoute);
  mountRoute();
  ensureDrivingSafetyNotice();
  maybeApplyAutoArrival();

  window.addEventListener('popstate', () => {
    currentRoute = normalizeRoute(window.location.pathname);
    currentMediaFilter = currentRoute === '/media' ? parseMediaFilter(window.location.search) : 'all';
    cockpitStore.setRoute(currentRoute);
    mountRoute();
  });
}

void bootstrap();
