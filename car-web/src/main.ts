import './styles.css';
import { CastView } from './cast';
import { MediaView } from './media';
import { PortalView } from './portal';
import type { HostInfo, PortalConfig, WallpaperAlbumItem } from './types';
import { absorbPinFromUrl, authFetch, setSessionPin, WEB_APP_VERSION } from './utils/auth';
import { DEFAULT_PORTAL_CONFIG, normalizeConfig } from './utils/config';
import { jyIcon } from './utils/icons';
import { closeOverlayAnimated, syncEdgeVignette } from './utils/motion';
import { applyWebTheme, loadSavedWebTheme, startLtpoPixelShift, type WebTheme } from './utils/theme';
import { applyWallpaperState, registerAutoRotateHandler, setInteractiveHostMeta, setWallpaperAlbum } from './utils/wallpaper';
import { CarCastWsClient } from './utils/wsClient';

(window as unknown as { __JYCAST_BOOT_OK__?: boolean }).__JYCAST_BOOT_OK__ = true;

const appEl = document.getElementById('app') as HTMLElement;
const ws = new CarCastWsClient();

const SAFETY_ACK_KEY = 'carcast_driving_safety_ack_v1';

let currentConfig: PortalConfig = structuredClone(DEFAULT_PORTAL_CONFIG);
let currentInfo: HostInfo | null = null;
let activeView: {
  destroy: () => void;
  render?: () => void;
  patchStatus?: () => void;
  handlePhotoFrameCommand?: (action: string) => void;
  onAlbumUpdated?: () => void;
} | null = null;
let currentRoute = normalizeRoute(window.location.pathname);
let currentMediaFilter: 'all' | 'video' | 'audio' = parseMediaFilter(window.location.search);

function normalizeRoute(pathname: string): '/portal' | '/cast' | '/media' {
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
  currentMediaFilter = next === '/media' ? parseMediaFilter(searchPart ? `?${searchPart}` : '') : 'all';
  const fullUrl = searchPart ? `${next}?${searchPart}` : next;
  if (window.location.pathname + window.location.search !== fullUrl) {
    window.history.pushState({}, '', fullUrl);
  }
  currentRoute = next;
  mountRoute();
}

function updateHostTheme(next: WebTheme): void {
  currentConfig = { ...currentConfig, theme: next };
  applyWebTheme(next, true);
  applyWallpaperState(currentConfig, currentRoute === '/cast');
  if (currentRoute === '/portal') activeView?.render?.();
  void authFetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(currentConfig)
  }).catch(() => {});
}

function updateHostWallpaper(
  partial: Partial<Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId' | 'wallpaperDim' | 'wallpaperBurnInGuard'>>
): void {
  currentConfig = normalizeConfig({ ...currentConfig, ...partial });
  applyWallpaperState(currentConfig, currentRoute === '/cast');
  if (currentRoute === '/portal') activeView?.render?.();
  void authFetch('/api/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(currentConfig)
  }).catch(() => {});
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
      navigate,
      initialFilter: currentMediaFilter
    });
  } else {
    activeView = new PortalView({
      container: appEl,
      ws,
      getConfig: () => currentConfig,
      getInfo: () => currentInfo,
      isWsConnected: () => ws.isConnected(),
      onSelectTheme: updateHostTheme,
      onUpdateWallpaper: updateHostWallpaper,
      navigate
    });
  }

  applyWallpaperState(currentConfig, currentRoute === '/cast');
  syncEdgeVignette(currentRoute === '/cast');

  // 严格禁止在 /cast 投屏容器上挂载 transform 过渡动画：
  // Android 12L 车机 WebView / Chromium 中，animation-fill-mode: both 保留的 transform 层会破坏硬解 <video> 合成导致黑屏无画面
  if (currentRoute !== '/cast') {
    const rootChild = appEl.firstElementChild as HTMLElement | null;
    if (rootChild) {
      rootChild.classList.remove('cos-view-enter');
      void rootChild.offsetWidth;
      rootChild.classList.add('cos-view-enter');
      rootChild.addEventListener(
        'animationend',
        () => rootChild.classList.remove('cos-view-enter'),
        { once: true }
      );
    }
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
            <div class="cos-modal-title jy-inline-label">${jyIcon('lock', 20)}<span>局域网安全验证</span></div>
            <div class="cos-modal-sub">对方手机已开启 6 位访问安全码保护，请输入手机上显示的安全码</div>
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
 * 车机端首次访问「行车安全须知」确认（同意后本地记住，不重复打扰）
 */
function ensureDrivingSafetyNotice(): void {
  try {
    if (localStorage.getItem(SAFETY_ACK_KEY) === '1') return;
  } catch {
    return;
  }
  const overlay = document.createElement('div');
  overlay.className = 'cos-modal-backdrop';
  overlay.innerHTML = `
    <div class="cos-modal-card">
      <div class="cos-modal-title jy-inline-label">${jyIcon('shield', 20)}<span>行车安全与隐私须知</span></div>
      <div class="cos-modal-body">
        <p><strong>安全驾驶红线：</strong>车辆行驶期间，驾驶员严禁操作投屏、触摸反控、浏览网页或观看视频。请在<strong>安全驻车（P 挡）</strong>状态下，或由副驾驶/后排乘客操作。</p>
        <p><strong>隐私保护声明：</strong>JY Cast v${WEB_APP_VERSION} 采用 100% 本地局域网点对点直连，零云端服务器、零个人数据上传。</p>
      </div>
      <div class="cos-modal-actions">
        <button class="cos-primary-btn" id="safetyAckBtn" style="height:46px;padding:0 26px;font-size:15px;">我已了解并遵守安全规范</button>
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
  // 首帧立即应用已保存主题，避免闪屏；同时开启 LTPO 防烧屏微位移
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
      currentInfo = (await infoRes.json()) as HostInfo;
      setInteractiveHostMeta({
        htmlConfigured: Boolean(currentInfo.interactiveHtmlConfigured),
        htmlVersion: currentInfo.interactiveHtmlVersion || 0,
        customCarModelConfigured: Boolean(currentInfo.customCarModelConfigured),
        customCarModelVersion: currentInfo.customCarModelVersion || 0
      });
    }
    if (albumRes && albumRes.ok) {
      const items = (await albumRes.json()) as WallpaperAlbumItem[];
      setWallpaperAlbum(items);
    }
    if (cfgRes.ok) {
      currentConfig = normalizeConfig((await cfgRes.json()) as Partial<PortalConfig>);
      applyWebTheme(currentConfig.theme, true);
      applyWallpaperState(currentConfig, currentRoute === '/cast');
    }
  } catch {
    // 离线降级为默认或已缓存配置
    applyWebTheme(savedTheme ?? currentConfig.theme, false);
    applyWallpaperState(currentConfig, currentRoute === '/cast');
  }

  registerAutoRotateHandler((patch) => {
    updateHostWallpaper(patch);
  });

  ws.onJson((msg) => {
    if (msg.type === 'status' && msg.info) {
      currentInfo = msg.info as HostInfo;
      setInteractiveHostMeta({
        htmlConfigured: Boolean(currentInfo.interactiveHtmlConfigured),
        htmlVersion: currentInfo.interactiveHtmlVersion || 0,
        customCarModelConfigured: Boolean(currentInfo.customCarModelConfigured),
        customCarModelVersion: currentInfo.customCarModelVersion || 0
      });
      if (currentRoute === '/portal') {
        if (activeView?.patchStatus) activeView.patchStatus();
        else activeView?.render?.();
      }
    } else if (msg.type === 'config_updated' && msg.config) {
      if (Array.isArray(msg.album)) {
        setWallpaperAlbum(msg.album as WallpaperAlbumItem[]);
      } else {
        void authFetch('/api/wallpapers')
          .then((r) => (r.ok ? (r.json() as Promise<WallpaperAlbumItem[]>) : null))
          .then((items) => {
            if (items) {
              setWallpaperAlbum(items);
              activeView?.onAlbumUpdated?.();
            }
          })
          .catch(() => {});
      }
      currentConfig = normalizeConfig(msg.config as Partial<PortalConfig>);
      applyWebTheme(currentConfig.theme, true);
      applyWallpaperState(currentConfig, currentRoute === '/cast');
      activeView?.onAlbumUpdated?.();
      if (currentRoute === '/portal') activeView?.render?.();
    } else if (msg.type === 'photo_frame_cmd' && typeof msg.action === 'string') {
      const act = msg.action;
      if (act === 'enter' && currentRoute !== '/portal') {
        navigate('/portal');
      }
      if (currentRoute === '/portal') {
        activeView?.handlePhotoFrameCommand?.(act);
      }
    }
  });

  ws.onState(() => {
    if (currentRoute === '/portal') {
      if (activeView?.patchStatus) activeView.patchStatus();
      else activeView?.render?.();
    }
  });

  window.addEventListener('popstate', () => {
    currentRoute = normalizeRoute(window.location.pathname);
    currentMediaFilter = parseMediaFilter(window.location.search);
    mountRoute();
  });

  ws.connect();
  mountRoute();
  ensureDrivingSafetyNotice();
}

bootstrap();
