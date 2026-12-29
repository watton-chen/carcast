import { cockpitStore } from '../store/cockpitStore';
import type { ControlMessage, HostInfo, LaunchableApp } from '../types';
import {
  loadLaunchMode,
  loadPinnedApps,
  saveLaunchMode,
  savePinnedApps,
  sortAndFilterPhoneApps,
  type LaunchMode,
  type PhoneAppFilter
} from '../portal/carApps';
import { appendPinQuery, authFetch } from '../utils/auth';
import { carAudioBridge } from '../utils/carAudioBridge';
import { CastRecoveryTracker } from '../utils/castRecovery';
import { mapClientToNormalizedVideo } from '../utils/coord';
import {
  barSizeForEdge,
  clamp,
  computePopoverPosition,
  resolveFabPosition,
  snapFabToNearestEdge,
  type FabDockState
} from '../utils/floatingSnap';
import { enterBrowserFullscreen, isFullscreenActive, onFullscreenChange, toggleBrowserFullscreen } from '../utils/fullscreen';
import { Fmp4StreamPlayer, isFmp4Packet } from '../utils/fmp4Player';
import { jyIcon } from '../utils/icons';
import { mountLottieMicro, type LottieMicroHandle } from '../utils/lottieMicro';
import { safeLocalStorage } from '../utils/storage';
import { setModalOpenState, showGlobalToast } from '../utils/toast';
import type { CarCastWsClient } from '../utils/wsClient';
import { MultiTouchTracker } from './multiTouch';
import { VirtualDesktopDeck } from './virtualDesktopPanel';

export interface CastViewOptions {
  container: HTMLElement;
  ws: CarCastWsClient;
  getInfo: () => HostInfo | null;
  navigate: (path: string) => void;
}

const BAR_SHORT = 82;
const BAR_LONG_MIRROR = 424;
const BAR_LONG_COMPACT = 218;
const CAST_BOTTOM_SAFE = 58;
const FAB_STORAGE_KEY = 'carcast_fab_dock_v2';

const BRAND_WING_SVG = `<svg viewBox="0 0 1024 1024" width="100%" height="100%" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 352 308 Q 512 214 672 308" stroke="#FFFFFF" stroke-opacity="0.6" stroke-width="34" stroke-linecap="round"/><path d="M 424 374 Q 512 318 600 374" stroke="#FFFFFF" stroke-opacity="0.92" stroke-width="30" stroke-linecap="round"/><path d="M 216 446 L 434 446 L 512 586 L 590 446 L 808 446 L 732 544 L 626 544 L 512 746 L 398 544 L 292 544 Z" fill="#FFFFFF"/><circle cx="512" cy="456" r="28" fill="#FFFFFF"/></svg>`;

const ICON_BACK = `<svg class="jy-svg jy-tone-cyan" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg>`;
const ICON_HOME = `<svg class="jy-svg jy-tone-violet" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="7"/></svg>`;
const ICON_RECENTS = `<svg class="jy-svg jy-tone-mint" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="5" y="5" width="14" height="14" rx="3"/></svg>`;
const ICON_PORTAL = `<svg class="jy-svg jy-tone-violet" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>`;
const ICON_APPS_SPLIT = `<svg class="jy-svg jy-tone-cyan" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><line x1="13" y1="4" x2="13" y2="20"/></svg>`;
const ICON_FULLSCREEN = `<svg class="jy-svg jy-tone-violet" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"/></svg>`;
const ICON_EXIT_FULLSCREEN = `<svg class="jy-svg jy-tone-violet" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>`;
const ICON_MORE = `<svg class="jy-svg jy-tone-cyan jy-svg-dots" width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="none"><circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/></svg>`;

export class CastView {
  private readonly opts: CastViewOptions;
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private activeSessionId = 0;
  private remoteDescReady = false;
  private pendingIceCandidates: RTCIceCandidateInit[] = [];
  private lastJoinSentAtMs = 0;

  private videoEl!: HTMLVideoElement;
  private placeholderEl!: HTMLElement;
  private placeholderTitleEl!: HTMLElement;
  private placeholderDescEl!: HTMLElement;
  private playOverlayBtn!: HTMLButtonElement;
  private compatFallbackBtn!: HTMLButtonElement;
  private takeoverBtn!: HTMLButtonElement;
  private hudShieldEl!: HTMLElement;
  private hudViewportLabelEl!: HTMLElement;
  private statsEl!: HTMLElement;
  private barEl!: HTMLElement;
  private dockAppsBtnEl!: HTMLButtonElement;
  private dockFsBtnEl!: HTMLButtonElement;
  private moreBtnEl!: HTMLButtonElement;
  private virtualDeck!: VirtualDesktopDeck;
  private readonly multiTouch = new MultiTouchTracker(5);
  private currentFocusPkg = '';
  private modalCountActive = false;
  private hudEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private controlBtn!: HTMLButtonElement;
  private fitBtn!: HTMLButtonElement;
  private fsBtn!: HTMLButtonElement;
  private statsBtn!: HTMLButtonElement;
  private proSectionEl!: HTMLElement;
  private virtualRowsEl!: HTMLElement;
  private textBtn!: HTMLButtonElement;
  private screenBtn!: HTMLButtonElement;
  private dpiBtn!: HTMLButtonElement;
  private landscapeBtn!: HTMLButtonElement;
  private stopVirtualBtn!: HTMLButtonElement;
  private toastEl!: HTMLElement;
  private appsModalEl!: HTMLElement;
  private appsGridEl!: HTMLElement;
  private appsSearchEl!: HTMLInputElement;
  private appsDpiBarEl!: HTMLElement;
  private textModalEl!: HTMLElement;
  private textInputEl!: HTMLInputElement;

  private objectFit: 'contain' | 'cover' = 'contain';
  private controlActive = true;
  private autoplayBlocked = false;
  private preemptedByPeer = false;
  private showStats = false;
  private hudOpen = false;
  private hudTimer: number | null = null;
  private dockIdleTimer: number | null = null;
  private statsTimer: number | null = null;
  private healthTimer: number | null = null;
  private reconnectTimer: number | null = null;
  private viewportTimer: number | null = null;
  private toastTimer: number | null = null;
  private lastViewportKey = '';
  private userExitedFullscreen = false;
  private lastPresentedAtMs: number | null = null;
  private lastPacketsReceived = 0;
  private lastFramesDecoded = 0;
  private rvfcActiveSession = 0;
  private readonly recovery = new CastRecoveryTracker();
  private cachedApps: LaunchableApp[] = [];
  private pinnedPkgs: Set<string> = loadPinnedApps();
  private launchMode: LaunchMode = loadLaunchMode();
  private activeAppTab: PhoneAppFilter = 'car';
  private currentScreenOff = false;
  private currentVirtualDpi = 200;
  private forceLandscapeOn = true;
  private placeholderLottie: LottieMicroHandle | null = null;

  private dockState: FabDockState = loadDockState();
  private isMirrorNavMode = false;
  private barX = 10;
  private barY = 360;
  private barW = BAR_SHORT;
  private barH = BAR_LONG_COMPACT;

  private lastFrames = 0;
  private lastStatsTs = performance.now();
  private lastBytesReceived = 0;
  private lastBytesTs = performance.now();
  private activeCodec = '';
  private activeBitrateMbps = '';
  private lastMoveSentTs = 0;
  private pointerDown = false;
  private cachedVideoRect: DOMRect | null = null;
  private dragRafId: number | null = null;

  private unsubJson: (() => void) | null = null;
  private unsubBinary: (() => void) | null = null;
  private unsubState: (() => void) | null = null;
  private unsubFs: (() => void) | null = null;
  private unsubAudioStore: (() => void) | null = null;
  private readonly fmp4Player = new Fmp4StreamPlayer();
  private resizeObserver: ResizeObserver | null = null;
  private readonly handleResizeBound = () => {
    this.cachedVideoRect = null;
    this.applyDockedPosition(false);
    this.scheduleViewportReport();
  };
  private readonly handleBlurBound = () => {
    if (this.multiTouch.activeCount > 0) {
      this.multiTouch.reset();
      this.pointerDown = false;
      this.cachedVideoRect = null;
    }
  };
  private readonly handleVisibilityBound = () => {
    if (document.visibilityState !== 'visible') return;
    this.scheduleViewportReport();
    if (this.preemptedByPeer) return;
    const info = this.opts.getInfo();
    if (!info?.casting) return;
    const state = this.pc?.connectionState;
    if (!this.fmp4Player.isActive() && (!this.pc || state === 'failed' || state === 'disconnected' || state === 'closed')) {
      this.joinIfReady();
    } else if (this.videoEl.paused) {
      this.videoEl.play().catch(() => {});
    }
  };
  private readonly handlePageHideBound = () => {
    this.opts.ws.sendJson({ type: 'rtc_leave' });
    try {
      void fetch(appendPinQuery('/api/cast/release'), {
        method: 'POST',
        keepalive: true
      }).catch(() => {});
    } catch { /* ignore */ }
  };

  constructor(opts: CastViewOptions) {
    this.opts = opts;
    this.buildDom();
    this.placeholderLottie = mountLottieMicro(document.getElementById('castPlaceholderLottie'), 'cast_live', {
      active: true,
      speed: 0.9
    });
    this.bindEvents();
    this.syncHostCapabilities(this.opts.getInfo());
    this.applyDockedPosition(false);
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('openDrawer') === '1') {
        window.setTimeout(() => {
          void this.openAppsDrawer();
        }, 120);
      }
    } catch { /* ignore */ }
  }

  private currentBarLong(): number {
    return this.isMirrorNavMode ? BAR_LONG_MIRROR : BAR_LONG_COMPACT;
  }

  private buildDom(): void {
    this.opts.container.innerHTML = `
      <div class="cast-shell" id="castShell">
        <video class="cast-video" id="castVideo" autoplay playsinline muted></video>
        <div class="cast-touch-layer" id="castTouchLayer"></div>

        <div class="cast-placeholder" id="castPlaceholder">
          <div class="cast-placeholder-orb">
            <div class="cast-placeholder-lottie" id="castPlaceholderLottie" aria-hidden="true"></div>
            <div class="cast-placeholder-logo">${BRAND_WING_SVG}</div>
          </div>
          <h2 id="castPlaceholderTitle">等待手机投屏</h2>
          <p id="castPlaceholderDesc">在手机打开 JY Cast 开始投屏，或返回座舱听歌看片</p>
          <div class="cast-placeholder-actions">
            <button class="btn primary" id="castPlayOverlayBtn" style="display:none;">播放画面</button>
            <button class="btn primary" id="castTakeoverBtn" style="display:none;">在此页观看</button>
            <button class="btn warn" id="castCompatBtn" style="display:none;">切换兼容模式</button>
            <button class="btn primary" id="castBackHomeBtn">返回座舱</button>
          </div>
        </div>

        <div class="cast-stats-badge" id="castStats" style="display:none;">等待视频流...</div>
        <div class="cast-toast" id="castToast" style="display:none;"></div>

        <!-- 菜单展开时的全屏透明挡板：防止点击空白收起气泡时误穿透到底层手机画面 -->
        <div class="cast-hud-shield" id="castHudShield" style="display:none;" aria-hidden="true"></div>

        <!-- 自由拖动 + 四边自动磁吸悬浮控制条：统一极越 ROBO OS 悬浮 Dock 设计语言 + 独立防误触拖动区 -->
        <div class="cast-dock-bar" id="castDockBar" data-edge="left" data-mode="compact">
          <div class="cast-dock-inner">
            <div class="jy-dock-drag-handle" data-drag-handle="1" title="按住拖动位置" aria-label="按住拖动控制栏">
              <span class="jy-drag-grip" aria-hidden="true"></span>
            </div>
            <button class="cast-dock-btn cast-nav-only" data-nav="BACK" title="返回" aria-label="返回">${ICON_BACK}<span class="cast-dock-lbl">返回</span></button>
            <button class="cast-dock-btn cast-nav-only" data-nav="HOME" title="手机桌面" aria-label="手机桌面">${ICON_HOME}<span class="cast-dock-lbl">主页</span></button>
            <button class="cast-dock-btn cast-nav-only" data-nav="RECENTS" title="多任务" aria-label="多任务">${ICON_RECENTS}<span class="cast-dock-lbl">任务</span></button>
            <span class="cast-dock-sep" aria-hidden="true"></span>
            <button class="cast-dock-btn cast-dock-apps" id="castDockAppsBtn" data-action="apps" title="应用与分屏" aria-label="应用与分屏" style="display:none;">${ICON_APPS_SPLIT}<span class="cast-dock-lbl">应用</span></button>
            <button class="cast-dock-btn cast-dock-portal" id="castPortalBtn" data-action="portal" title="切回座舱主屏" aria-label="切回座舱主屏">${ICON_PORTAL}<span class="cast-dock-lbl">座舱</span></button>
            <button class="cast-dock-btn cast-dock-fs" id="castFsBtn" data-action="fullscreen" title="全屏显示" aria-label="全屏显示">${ICON_FULLSCREEN}<span class="cast-dock-lbl">全屏</span></button>
            <button class="cast-dock-btn cast-dock-more" id="castMoreBtn" data-action="more" title="更多控制" aria-label="更多控制">${ICON_MORE}<span class="cast-dock-lbl">更多</span></button>
          </div>
        </div>

        <!-- 点击三点「更多」展开的宽屏大触控控制气泡 -->
        <div class="cast-popover dim" id="castHud">
          <div class="cast-pop-head">
            <div class="cast-pop-title-wrap">
              <span class="cast-pop-dot"></span>
              <span class="cast-pop-title">更多控制</span>
              <span class="cast-pop-vp" id="hudViewportLabel"></span>
            </div>
            <button class="cast-pop-close" id="hudCloseBtn" aria-label="收起">✕</button>
          </div>

          <div class="cast-primary-grid">
            <button class="cast-tile-btn warn" id="hudMuteBtn">
              <span class="tile-ico">${jyIcon('volMute', 20)}</span>
              <span class="tile-txt">手机 / 蓝牙</span>
            </button>
            <button class="cast-tile-btn ok" id="hudControlBtn">
              <span class="tile-ico">${jyIcon('touch', 20)}</span>
              <span class="tile-txt">触控手机: 开</span>
            </button>
            <button class="cast-tile-btn" id="hudFitBtn">
              <span class="tile-ico">${jyIcon('cast', 20)}</span>
              <span class="tile-txt quick-val">完整显示</span>
            </button>
            <button class="cast-tile-btn" id="hudFsBtn">
              <span class="tile-ico">${jyIcon('fullscreen', 20)}</span>
              <span class="tile-txt quick-val">进入全屏</span>
            </button>
          </div>

          <button class="cast-adv-toggle" id="hudAdvancedToggleBtn" type="button">
            <span>更多选项</span>
            <span class="cast-adv-arrow" id="hudAdvancedArrow">▾</span>
          </button>

          <div class="cast-adv-body" id="hudAdvancedBody" style="display:none;">
            <!-- UID 2000 增强区（内置引擎就绪时显示） -->
            <div class="cast-pro-section" id="castProSection" style="display:none;">
              <div class="cast-tier-label">媒体切歌与快捷控制</div>
              <div class="cast-media-bar">
                <button class="cast-media-btn" data-media="VOL_DOWN" title="音量减">${jyIcon('volDown', 18)}</button>
                <button class="cast-media-btn" data-media="VOL_UP" title="音量加">${jyIcon('volUp', 18)}</button>
                <button class="cast-media-btn" data-media="MUTE" title="静音">${jyIcon('volMute', 18)}</button>
                <button class="cast-media-btn" data-media="MEDIA_PREV" title="上一曲">${jyIcon('prev', 18)}</button>
                <button class="cast-media-btn" data-media="MEDIA_PLAY_PAUSE" title="播放/暂停">${jyIcon('playPause', 18)}</button>
                <button class="cast-media-btn" data-media="MEDIA_NEXT" title="下一曲">${jyIcon('next', 18)}</button>
              </div>
              <div class="cast-pro-grid">
                <button class="cast-pro-btn" id="hudAppsBtn">${jyIcon('portal', 15)}<span>应用抽屉</span></button>
                <button class="cast-pro-btn" id="hudTextBtn">${jyIcon('keyboard', 15)}<span>发文字</span></button>
                <button class="cast-pro-btn" id="hudScreenBtn">${jyIcon('moon', 15)}<span>熄灭手机屏</span></button>
              </div>
              <div class="cast-more-body" id="castVirtualRows" style="display:none;">
                <div class="cast-sub-row">
                  <span class="sub-label">副屏操作</span>
                  <button class="cast-pill-btn" id="hudVirtualBackBtn">返回上一级</button>
                </div>
                <div class="cast-sub-row">
                  <span class="sub-label">画面大小</span>
                  <button class="cast-pill-btn" id="hudDpiBtn">标准</button>
                </div>
                <div class="cast-sub-row">
                  <span class="sub-label">锁定横屏</span>
                  <button class="cast-pill-btn active" id="hudLandscapeBtn">已锁定</button>
                </div>
              </div>
            </div>

            <div class="cast-quick-grid">
              <button class="cast-quick-btn" id="hudStatsBtn">
                <span class="quick-lbl">画面信息</span>
                <strong class="quick-val">关闭</strong>
              </button>
              <button class="cast-quick-btn" id="hudResetDockBtn">
                <span class="quick-lbl">悬浮条复位</span>
                <strong class="quick-val">回到左侧</strong>
              </button>
              <button class="cast-quick-btn" id="hudCompatModeBtn">
                <span class="quick-lbl">画面异常兜底</span>
                <strong class="quick-val">兼容模式</strong>
              </button>
            </div>
          </div>

          <button class="cast-exit-btn" id="hudReturnPortalBtn">${jyIcon('portal', 16)}<span>返回座舱主页</span></button>
          <button class="cast-exit-btn danger" id="hudStopVirtualBtn" style="display:none;">${jyIcon('stop', 16)}<span>返回主屏并关闭副屏省电</span></button>
        </div>

        <!-- 车机端「应用与分屏中控抽屉」（极简车机风：1 步直达手机接力 + 双窗分屏 + 全手机应用） -->
        <div class="cast-modal-overlay" id="castAppsModal" style="display:none;">
          <div class="cast-modal-card cast-apps-card">
            <div class="cast-pop-head">
              <div class="cast-pop-title-wrap">
                <span class="cast-pop-dot"></span>
                <span class="cast-pop-title">应用与分屏</span>
                <span class="cast-pop-sub">支持无损流转、双窗分屏与全部手机应用</span>
              </div>
              <button class="cast-pop-close" id="appsCloseBtn" aria-label="关闭">✕</button>
            </div>

            <div class="vd-pro-deck" id="castVirtualProDeck" style="display:none;"></div>

            <div class="cast-drawer-toolbar">
              <div class="cast-tab-pills" id="appsTabPills">
                <button class="cast-tab-pill active" data-app-tab="car">${jyIcon('car', 15)}<span>车机/HD</span></button>
                <button class="cast-tab-pill" data-app-tab="all">${jyIcon('portal', 15)}<span>全部应用</span></button>
                <button class="cast-tab-pill" data-app-tab="nav">${jyIcon('compass', 15)}<span>导航</span></button>
                <button class="cast-tab-pill" data-app-tab="music">${jyIcon('music', 15)}<span>音乐</span></button>
                <button class="cast-tab-pill" data-app-tab="video">${jyIcon('film', 15)}<span>影音</span></button>
              </div>
            </div>

            <div class="cast-drawer-search-row">
              <input class="cast-text-input" id="appsSearchInput" type="search" placeholder="搜索全部手机应用（点 ★ 置顶，点放左/放右一键双窗分屏）..." autocomplete="off" />
              <div class="cast-dpi-quick" id="appsDpiBar" style="display:none;">
                <span class="cast-dpi-label">缩放:</span>
                <button class="cast-dpi-chip" data-quick-dpi="180">紧凑</button>
                <button class="cast-dpi-chip" data-quick-dpi="200">标准</button>
                <button class="cast-dpi-chip" data-quick-dpi="240">大字</button>
                <button class="cast-dpi-chip vd-save-dpi-chip" id="appsSaveDpiBtn" title="记住当前应用专属缩放">记住</button>
              </div>
            </div>

            <div class="cast-app-grid" id="castAppsGrid"></div>
          </div>
        </div>

        <!-- 车机向手机发送中文文字 / 剪贴板粘贴弹窗 -->
        <div class="cast-modal-overlay" id="castTextModal" style="display:none;">
          <div class="cast-modal-card cast-text-card">
            <div class="cast-pop-head">
              <div class="cast-pop-title-wrap">
                <span class="cast-pop-dot"></span>
                <span class="cast-pop-title">发送文字到手机</span>
              </div>
              <button class="cast-pop-close" id="textCloseBtn" aria-label="关闭">✕</button>
            </div>
            <p class="cast-modal-hint">支持中文与 Emoji：请先在投屏画面点击目标输入框，再点下方「发送并粘贴」。</p>
            <input class="cast-text-input" id="castTextInput" type="text" placeholder="输入地址、歌名或消息内容..." autocomplete="off" />
            <div class="cast-modal-actions">
              <button class="cast-pill-btn" id="textCopyOnlyBtn">仅写入剪贴板</button>
              <button class="cast-pill-btn active" id="textSendPasteBtn">发送并粘贴</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.videoEl = document.getElementById('castVideo') as HTMLVideoElement;
    this.placeholderEl = document.getElementById('castPlaceholder') as HTMLElement;
    this.placeholderTitleEl = document.getElementById('castPlaceholderTitle') as HTMLElement;
    this.placeholderDescEl = document.getElementById('castPlaceholderDesc') as HTMLElement;
    this.playOverlayBtn = document.getElementById('castPlayOverlayBtn') as HTMLButtonElement;
    this.compatFallbackBtn = document.getElementById('castCompatBtn') as HTMLButtonElement;
    this.takeoverBtn = document.getElementById('castTakeoverBtn') as HTMLButtonElement;
    this.hudShieldEl = document.getElementById('castHudShield') as HTMLElement;
    this.hudViewportLabelEl = document.getElementById('hudViewportLabel') as HTMLElement;
    this.statsEl = document.getElementById('castStats') as HTMLElement;
    this.barEl = document.getElementById('castDockBar') as HTMLElement;
    this.dockAppsBtnEl = document.getElementById('castDockAppsBtn') as HTMLButtonElement;
    this.dockFsBtnEl = document.getElementById('castFsBtn') as HTMLButtonElement;
    this.moreBtnEl = document.getElementById('castMoreBtn') as HTMLButtonElement;
    this.virtualDeck = new VirtualDesktopDeck(
      document.getElementById('castVirtualProDeck') as HTMLElement,
      {
        onShowToast: (msg) => this.showToast(msg),
        onCloseDrawer: () => this.closeModals(),
        onStateUpdated: (st) => {
          if (st.leftPkg) this.currentFocusPkg = st.leftPkg;
          else if (st.virtualTasks[0]?.packageName) this.currentFocusPkg = st.virtualTasks[0].packageName;
        }
      }
    );
    this.hudEl = document.getElementById('castHud') as HTMLElement;
    this.muteBtn = document.getElementById('hudMuteBtn') as HTMLButtonElement;
    this.controlBtn = document.getElementById('hudControlBtn') as HTMLButtonElement;
    this.fitBtn = document.getElementById('hudFitBtn') as HTMLButtonElement;
    this.fsBtn = document.getElementById('hudFsBtn') as HTMLButtonElement;
    this.statsBtn = document.getElementById('hudStatsBtn') as HTMLButtonElement;
    this.proSectionEl = document.getElementById('castProSection') as HTMLElement;
    this.virtualRowsEl = document.getElementById('castVirtualRows') as HTMLElement;
    this.textBtn = document.getElementById('hudTextBtn') as HTMLButtonElement;
    this.screenBtn = document.getElementById('hudScreenBtn') as HTMLButtonElement;
    this.dpiBtn = document.getElementById('hudDpiBtn') as HTMLButtonElement;
    this.landscapeBtn = document.getElementById('hudLandscapeBtn') as HTMLButtonElement;
    this.stopVirtualBtn = document.getElementById('hudStopVirtualBtn') as HTMLButtonElement;
    this.toastEl = document.getElementById('castToast') as HTMLElement;
    this.appsModalEl = document.getElementById('castAppsModal') as HTMLElement;
    this.appsGridEl = document.getElementById('castAppsGrid') as HTMLElement;
    this.appsSearchEl = document.getElementById('appsSearchInput') as HTMLInputElement;
    this.appsDpiBarEl = document.getElementById('appsDpiBar') as HTMLElement;
    this.textModalEl = document.getElementById('castTextModal') as HTMLElement;
    this.textInputEl = document.getElementById('castTextInput') as HTMLInputElement;
  }

  private returnToPortal(stopVirtual = false): void {
    this.setHudOpen(false);
    this.closeModals();
    if (stopVirtual) {
      void authFetch('/api/shizuku/stop-virtual', {
        method: 'POST',
        keepalive: true
      }).catch(() => {});
    }
    this.opts.navigate('/portal');
  }

  private bindEvents(): void {
    document.getElementById('castBackHomeBtn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.returnToPortal(false);
    });
    document.getElementById('hudReturnPortalBtn')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.returnToPortal(false);
    });
    document.getElementById('hudVirtualBackBtn')?.addEventListener('click', () => {
      this.sendControl({ t: 'key', code: 'BACK' });
      this.bumpHud();
    });
    this.stopVirtualBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.returnToPortal(true);
    });
    document.getElementById('hudCloseBtn')?.addEventListener('click', () => this.setHudOpen(false));

    // 全屏透明防穿透挡板：拦截 pointerdown，直到 click 才收起气泡，防止误点底层手机画面
    this.hudShieldEl.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
    });
    this.hudShieldEl.addEventListener('click', (ev) => {
      ev.stopPropagation();
      ev.preventDefault();
      this.setHudOpen(false);
    });

    this.playOverlayBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.autoplayBlocked = false;
      this.playOverlayBtn.style.display = 'none';
      this.videoEl.muted = true;
      this.videoEl.play().then(() => {
        this.placeholderEl.style.display = 'none';
      }).catch(() => {});
      if (carAudioBridge.getRoute() === 'car') {
        void carAudioBridge.unlock();
      }
    });

    this.takeoverBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      this.preemptedByPeer = false;
      this.takeoverBtn.style.display = 'none';
      this.joinIfReady(true);
    });

    const openCompatPage = () => {
      window.location.href = appendPinQuery('/compat.html');
    };
    this.compatFallbackBtn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      openCompatPage();
    });
    document.getElementById('hudCompatModeBtn')?.addEventListener('click', () => {
      openCompatPage();
    });

    // 极简 2 态音频直切：「车机出声」↔「手机 / 蓝牙」（与全局 CarAudioBridge & 手机端实时双向同步）
    this.muteBtn.addEventListener('click', async () => {
      const { route, blocked } = await carAudioBridge.toggleRoute();
      const info = this.opts.getInfo();
      if (route === 'car') {
        if (blocked) {
          this.showToast('已切到车机出声，请再轻点画面解锁音频');
        } else if (!info?.shizukuReady && !info?.virtualMode) {
          this.showToast('已切到车机出声（如手机同步发声，可开启独立副屏引擎或改走蓝牙）');
        } else {
          this.showToast('已切换：车机网页出声（切回主页不中断）');
        }
      } else {
        this.showToast('已切换：手机 / 车载蓝牙输出');
      }
      this.syncAudioButtons();
      this.bumpHud();
    });

    this.controlBtn.addEventListener('click', () => {
      this.controlActive = !this.controlActive;
      this.controlBtn.className = this.controlActive ? 'cast-tile-btn ok' : 'cast-tile-btn';
      this.controlBtn.innerHTML = this.controlActive
        ? `<span class="tile-ico">${jyIcon('touch', 20)}</span><span class="tile-txt">触控手机: 开</span>`
        : `<span class="tile-ico">${jyIcon('lock', 20)}</span><span class="tile-txt">触控手机: 关</span>`;
      this.bumpHud();
    });

    this.fitBtn.addEventListener('click', () => {
      this.objectFit = this.objectFit === 'contain' ? 'cover' : 'contain';
      this.cachedVideoRect = null;
      this.videoEl.classList.toggle('cover', this.objectFit === 'cover');
      const valEl = this.fitBtn.querySelector('.quick-val');
      if (valEl) valEl.textContent = this.objectFit === 'contain' ? '完整显示' : '铺满画面';
      this.fitBtn.classList.toggle('active', this.objectFit === 'cover');
      this.bumpHud();
    });

    this.fsBtn.addEventListener('click', () => {
      void this.handleToggleFullscreen();
      this.bumpHud();
    });

    this.statsBtn.addEventListener('click', () => {
      this.showStats = !this.showStats;
      this.statsEl.style.display = this.showStats ? 'block' : 'none';
      const valEl = this.statsBtn.querySelector('.quick-val');
      if (valEl) valEl.textContent = this.showStats ? '已开启' : '关闭';
      this.statsBtn.classList.toggle('active', this.showStats);
      this.bumpHud();
    });

    document.getElementById('hudCompatModeBtn')?.blur();

    const advToggleBtn = document.getElementById('hudAdvancedToggleBtn');
    const advBodyEl = document.getElementById('hudAdvancedBody');
    const advArrowEl = document.getElementById('hudAdvancedArrow');
    advToggleBtn?.addEventListener('click', () => {
      if (!advBodyEl) return;
      const nextOpen = advBodyEl.style.display === 'none';
      advBodyEl.style.display = nextOpen ? 'flex' : 'none';
      if (advArrowEl) advArrowEl.textContent = nextOpen ? '▴' : '▾';
      advToggleBtn.classList.toggle('open', nextOpen);
      this.applyDockedPosition(false);
      this.bumpHud();
    });

    document.getElementById('hudResetDockBtn')?.addEventListener('click', () => {
      this.dockState = { edge: 'left', ratio: 0.5 };
      saveDockState(this.dockState);
      this.applyDockedPosition(true);
      this.showToast('悬浮控制条已回到左侧默认位置');
      this.bumpHud();
    });

    this.proSectionEl.querySelectorAll<HTMLButtonElement>('[data-media]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.dataset.media as ControlMessage extends { t: 'key'; code: infer C } ? C : never;
        if (code) this.sendControl({ t: 'key', code });
        this.bumpHud();
      });
    });

    document.getElementById('hudAppsBtn')?.addEventListener('click', () => {
      this.setHudOpen(false);
      void this.openAppsDrawer();
    });

    document.getElementById('hudTextBtn')?.addEventListener('click', () => {
      this.setHudOpen(false);
      this.openTextModal();
    });

    this.screenBtn.addEventListener('click', () => {
      void this.toggleRemoteScreenPower();
    });

    this.dpiBtn.addEventListener('click', () => {
      void this.cycleVirtualDpi();
    });

    this.landscapeBtn.addEventListener('click', () => {
      void this.toggleForceLandscape();
    });

    document.getElementById('appsCloseBtn')?.addEventListener('click', () => this.closeModals());
    document.getElementById('textCloseBtn')?.addEventListener('click', () => this.closeModals());
    this.appsModalEl.addEventListener('click', (ev) => {
      if (ev.target === this.appsModalEl) this.closeModals();
    });
    this.textModalEl.addEventListener('click', (ev) => {
      if (ev.target === this.textModalEl) this.closeModals();
    });
    this.appsSearchEl.addEventListener('input', () => this.renderAppsGrid(this.appsSearchEl.value));
    document.querySelectorAll<HTMLButtonElement>('[data-app-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.dataset.appTab as PhoneAppFilter | undefined;
        if (!t) return;
        this.activeAppTab = t;
        this.syncDrawerToolbar();
        this.renderAppsGrid(this.appsSearchEl.value);
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-launch-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const m = btn.dataset.launchMode as LaunchMode | undefined;
        if (!m) return;
        this.launchMode = m;
        saveLaunchMode(m);
        this.syncDrawerToolbar();
        this.renderAppsGrid(this.appsSearchEl.value);
        const tip =
          m === 'auto'
            ? '智能适配：横屏 App 全屏铺满，竖屏 App 浮窗打开'
            : m === 'fullscreen'
              ? '强制横屏：所有 App 强制拉伸铺满车机宽屏'
              : '自由浮窗：所有 App 以独立浮窗打开，可与导航同屏';
        this.showToast(tip);
      });
    });
    document.querySelectorAll<HTMLButtonElement>('[data-quick-dpi]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const dpi = Number(btn.dataset.quickDpi || 200);
        void this.applyVirtualDpi(dpi);
      });
    });
    document.getElementById('appsSaveDpiBtn')?.addEventListener('click', () => {
      void this.saveCurrentAppDpi();
    });
    this.syncDrawerToolbar();
    document.getElementById('textCopyOnlyBtn')?.addEventListener('click', () => void this.submitRemoteText(false));
    document.getElementById('textSendPasteBtn')?.addEventListener('click', () => void this.submitRemoteText(true));
    this.textInputEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        void this.submitRemoteText(true);
      }
    });

    this.hudEl.addEventListener('pointerdown', () => this.bumpHud());
    this.bindDraggableDockBar();
    this.bindTouchControl();
    if (!this.userExitedFullscreen && !isFullscreenActive()) {
      void enterBrowserFullscreen(document.documentElement);
    }
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('blur', this.handleBlurBound);
    window.addEventListener('pagehide', this.handlePageHideBound);
    this.videoEl.addEventListener('resize', () => {
      this.cachedVideoRect = null;
    });
    document.addEventListener('visibilitychange', this.handleVisibilityBound);
    if (typeof ResizeObserver !== 'undefined') {
      const shell = document.getElementById('castShell');
      if (shell) {
        this.resizeObserver = new ResizeObserver(() => this.scheduleViewportReport());
        this.resizeObserver.observe(shell);
      }
    }
    this.unsubFs = onFullscreenChange(() => {
      this.cachedVideoRect = null;
      this.syncFullscreenButtons();
      this.applyDockedPosition(false);
      this.scheduleViewportReport();
    });
    this.syncFullscreenButtons();
    this.syncAudioButtons();
    this.unsubAudioStore = cockpitStore.subscribe('audio', () => this.syncAudioButtons());

    this.unsubJson = this.opts.ws.onJson((msg) => this.handleWsMessage(msg));
    this.unsubBinary = this.opts.ws.onBinary((buf) => {
      if (!isFmp4Packet(buf)) return;
      if (!this.fmp4Player.isActive()) {
        this.attachFmp4Player();
      }
      if (this.fmp4Player.pushPacket(buf)) {
        this.lastPacketsReceived += 1;
        if (this.videoEl.readyState >= 2) {
          this.lastPresentedAtMs = performance.now();
          this.lastFramesDecoded += 1;
        }
      }
    });
    this.unsubState = this.opts.ws.onState((connected) => {
      if (connected) {
        this.lastViewportKey = '';
        this.scheduleViewportReport(true);
        if (!this.preemptedByPeer) this.joinIfReady();
      }
    });

    this.statsTimer = window.setInterval(() => { void this.updateStats(); }, 1500);
    this.healthTimer = window.setInterval(() => { void this.pollStreamHealth(); }, 500);
    this.setHudOpen(false);
    this.scheduleDockIdleDim();
    if (!this.opts.ws.isConnected()) {
      this.refreshViewportLabel();
    }
  }

  private syncAudioButtons(): void {
    const route = carAudioBridge.getRoute();
    const blocked = carAudioBridge.isBlocked();
    if (route === 'car') {
      this.muteBtn.className = 'cast-tile-btn ok';
      this.muteBtn.innerHTML = `<span class="tile-ico">${jyIcon('volUp', 20)}</span><span class="tile-txt">${blocked ? '点此恢复车机声' : '车机出声'}</span>`;
    } else {
      this.muteBtn.className = 'cast-tile-btn';
      this.muteBtn.innerHTML = `<span class="tile-ico">${jyIcon('volMute', 20)}</span><span class="tile-txt">手机 / 蓝牙</span>`;
    }
  }

  private refreshViewportLabel(): { physW: number; physH: number; cssW: number; cssH: number; dpr: number } {
    const dpr = Math.max(1, Math.min(4, window.devicePixelRatio || 1));
    const cssW = Math.max(320, Math.round(window.innerWidth));
    const cssH = Math.max(240, Math.round(window.innerHeight));
    const physW = Math.round((cssW * dpr) / 2) * 2;
    const physH = Math.round((cssH * dpr) / 2) * 2;
    this.hudViewportLabelEl.textContent = `${physW}×${physH}`;
    return { physW, physH, cssW, cssH, dpr };
  }

  private scheduleViewportReport(immediate = false): void {
    if (this.viewportTimer !== null) {
      window.clearTimeout(this.viewportTimer);
      this.viewportTimer = null;
    }
    const emit = () => {
      const { physW, physH, cssW, cssH, dpr } = this.refreshViewportLabel();
      const key = `${physW}x${physH}@${dpr.toFixed(2)}`;
      if (!immediate && key === this.lastViewportKey) return;
      const sent = this.opts.ws.sendJson({
        type: 'client_viewport',
        width: physW,
        height: physH,
        cssWidth: cssW,
        cssHeight: cssH,
        dpr
      });
      if (sent) {
        this.lastViewportKey = key;
      }
    };
    if (immediate) emit();
    else this.viewportTimer = window.setTimeout(emit, 320);
  }

  private async pollStreamHealth(): Promise<void> {
    if (this.preemptedByPeer) return;
    const info = this.opts.getInfo();
    const casting = Boolean(info?.casting);

    if (this.pc) {
      try {
        const reports = await this.pc.getStats();
        reports.forEach((stat) => {
          if (stat.type === 'inbound-rtp' && (stat.kind === 'video' || stat.mediaType === 'video')) {
            const rec = stat as unknown as Record<string, unknown>;
            const pkts = Number(rec['packetsReceived'] || 0);
            const dec = Number(rec['framesDecoded'] || 0);
            if (Number.isFinite(pkts)) this.lastPacketsReceived = pkts;
            if (Number.isFinite(dec)) this.lastFramesDecoded = dec;
          }
        });
      } catch { /* ignore */ }
    }

    const decision = this.recovery.evaluate({
      nowMs: performance.now(),
      casting,
      pageVisible: document.visibilityState === 'visible',
      wsConnected: this.opts.ws.isConnected(),
      packetsReceived: this.lastPacketsReceived,
      framesDecoded: this.lastFramesDecoded,
      lastPresentedAtMs: this.lastPresentedAtMs,
      videoReadyState: this.videoEl.readyState,
      videoPaused: this.videoEl.paused,
      autoplayBlocked: this.autoplayBlocked
    });

    if (decision.status === 'ready') {
      if (this.placeholderEl.style.display !== 'none') {
        this.placeholderEl.style.display = 'none';
      }
      this.playOverlayBtn.style.display = 'none';
      this.compatFallbackBtn.style.display = 'none';
      return;
    }

    if (casting && decision.status !== 'idle') {
      this.placeholderTitleEl.textContent = decision.headline;
      this.placeholderDescEl.textContent = decision.detail;
      this.playOverlayBtn.style.display = decision.status === 'autoplay_blocked' ? 'inline-flex' : 'none';
      this.compatFallbackBtn.style.display = decision.status === 'suggest_compat' ? 'inline-flex' : 'none';
      if (this.lastPresentedAtMs === null || decision.status === 'suggest_compat' || decision.status === 'autoplay_blocked') {
        this.placeholderEl.style.display = 'flex';
      }
    } else if (!casting) {
      this.placeholderTitleEl.textContent = '等待手机开始投屏';
      this.placeholderDescEl.textContent = '请在手机 JY Cast 中开始投屏，或返回座舱主屏使用音乐与本地影院';
      this.playOverlayBtn.style.display = 'none';
      this.compatFallbackBtn.style.display = 'none';
    }

    if (decision.action === 'request_idr') {
      this.opts.ws.sendJson({ type: 'rtc_recover_video', sessionId: this.activeSessionId });
      this.showToast('检测到画面卡顿，正在自动刷新关键帧…');
    }
  }

  private wakeDockBar(): void {
    this.barEl.classList.remove('idle-dim');
    this.scheduleDockIdleDim();
  }

  private scheduleDockIdleDim(): void {
    if (this.dockIdleTimer !== null) window.clearTimeout(this.dockIdleTimer);
    if (this.hudOpen) return;
    this.dockIdleTimer = window.setTimeout(() => {
      if (!this.hudOpen && !this.barEl.classList.contains('dragging')) {
        this.barEl.classList.add('idle-dim');
      }
    }, 4_500);
  }

  /**
   * 可自由拖动并自动磁吸四边的悬浮控制条：
   * - 移动 < 18px 时不捕获指针，走浏览器原生 click，确保车机宽指触控 100% 稳定触发按钮；
   * - 移动 >= 18px 时进入 rAF 60fps 拖动模式并在松手后弹性吸附四边。
   */
  private bindDraggableDockBar(): void {
    let dragging = false;
    let moved = false;
    let startedOnHandle = false;
    let suppressNextClick = false;
    let startClientX = 0;
    let startClientY = 0;
    let originX = 0;
    let originY = 0;

    this.barEl.addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (suppressNextClick) {
        suppressNextClick = false;
        return;
      }
      if ((ev.target as HTMLElement).closest('[data-drag-handle="1"]')) return;
      const btn = (ev.target as HTMLElement).closest('button') as HTMLButtonElement | null;
      this.wakeDockBar();
      this.handleBarButtonClick(btn);
    });

    this.barEl.addEventListener('pointerdown', (ev) => {
      ev.stopPropagation();
      this.wakeDockBar();
      dragging = true;
      moved = false;
      startedOnHandle = Boolean((ev.target as HTMLElement).closest('[data-drag-handle="1"]'));
      suppressNextClick = false;
      startClientX = ev.clientX;
      startClientY = ev.clientY;
      this.barW = this.barEl.offsetWidth || this.barW;
      this.barH = this.barEl.offsetHeight || this.barH;
      originX = this.barX;
      originY = this.barY;
      this.barEl.classList.remove('snapping');
    });

    this.barEl.addEventListener('pointermove', (ev) => {
      if (!dragging) return;
      const dx = ev.clientX - startClientX;
      const dy = ev.clientY - startClientY;
      const threshold = startedOnHandle ? 4 : 18;
      if (!moved && Math.hypot(dx, dy) >= threshold) {
        moved = true;
        suppressNextClick = true;
        this.barEl.setPointerCapture?.(ev.pointerId);
        this.barEl.classList.add('dragging');
        if (this.hudOpen) this.setHudOpen(false);
      }
      if (!moved) return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      this.barX = clamp(originX + dx, 4, Math.max(4, vw - this.barW - 4));
      this.barY = clamp(originY + dy, 4, Math.max(4, vh - this.barH - 4));
      if (this.dragRafId === null) {
        this.dragRafId = window.requestAnimationFrame(() => {
          this.dragRafId = null;
          this.barEl.style.transform = `translate3d(${this.barX}px, ${this.barY}px, 0)`;
        });
      }
    });

    const endDrag = (ev: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (this.dragRafId !== null) {
        window.cancelAnimationFrame(this.dragRafId);
        this.dragRafId = null;
      }
      this.barEl.classList.remove('dragging');
      if (moved) {
        try { this.barEl.releasePointerCapture?.(ev.pointerId); } catch { /* ignore */ }
      } else {
        return;
      }

      const cx = this.barX + this.barW / 2;
      const cy = this.barY + this.barH / 2;
      const probe = snapFabToNearestEdge(cx, cy, window.innerWidth, window.innerHeight, BAR_SHORT, this.currentBarLong(), 12, 20, CAST_BOTTOM_SAFE);
      this.dockState = { edge: probe.edge, ratio: probe.ratio };
      saveDockState(this.dockState);
      this.applyDockedPosition(true);
      window.setTimeout(() => { suppressNextClick = false; }, 120);
    };

    this.barEl.addEventListener('pointerup', endDrag);
    this.barEl.addEventListener('pointercancel', endDrag);
  }

  private handleBarButtonClick(btn: HTMLButtonElement | null): void {
    if (!btn) return;
    if (btn.dataset.action === 'apps') {
      this.setHudOpen(false);
      void this.openAppsDrawer();
      return;
    }
    if (btn.dataset.action === 'more') {
      this.setHudOpen(!this.hudOpen);
      return;
    }
    if (btn.dataset.action === 'portal') {
      this.returnToPortal(false);
      return;
    }
    if (btn.dataset.action === 'fullscreen') {
      void this.handleToggleFullscreen();
      return;
    }
    const nav = btn.dataset.nav;
    if (!nav) return;
    if (nav === 'PORTAL') {
      this.returnToPortal(false);
      return;
    }
    const code = nav as ControlMessage extends { t: 'key'; code: infer C } ? C : never;
    this.sendControl({ t: 'key', code });
  }

  private async handleToggleFullscreen(): Promise<void> {
    const wasActive = isFullscreenActive();
    // 使用 document.documentElement 作为全屏宿主，避免切换回 /portal 销毁 #castShell 引发车机 WebView 全屏卡死
    const nowActive = await toggleBrowserFullscreen(document.documentElement);
    this.userExitedFullscreen = wasActive && !nowActive;
    this.syncFullscreenButtons();
  }

  private syncFullscreenButtons(): void {
    const active = isFullscreenActive();
    this.dockFsBtnEl.classList.toggle('active', active);
    this.dockFsBtnEl.innerHTML = `${active ? ICON_EXIT_FULLSCREEN : ICON_FULLSCREEN}<span class="cast-dock-lbl">${active ? '退出' : '全屏'}</span>`;
    this.dockFsBtnEl.title = active ? '退出全屏' : '全屏显示';
    const valEl = this.fsBtn.querySelector('.quick-val');
    if (valEl) valEl.textContent = active ? '退出全屏' : '进入全屏';
    this.fsBtn.classList.toggle('active', active);
  }

  private applyDockedPosition(animate: boolean): void {
    // 先切换 data-edge 再读取真实 offsetWidth/offsetHeight，彻底杜绝横竖向尺寸误差导致溢出或偏移
    this.barEl.dataset.edge = this.dockState.edge;
    const measuredW = this.barEl.offsetWidth;
    const measuredH = this.barEl.offsetHeight;
    const isHoriz = this.dockState.edge === 'top' || this.dockState.edge === 'bottom';
    const shortSide = isHoriz
      ? (measuredH > 0 ? measuredH : BAR_SHORT)
      : (measuredW > 0 ? measuredW : BAR_SHORT);
    const longSide = isHoriz
      ? (measuredW > 0 ? measuredW : this.currentBarLong())
      : (measuredH > 0 ? measuredH : this.currentBarLong());
    const rect = resolveFabPosition(this.dockState, window.innerWidth, window.innerHeight, shortSide, longSide, 12, 20, CAST_BOTTOM_SAFE);
    this.barX = rect.x;
    this.barY = rect.y;
    const sz = barSizeForEdge(this.dockState.edge, shortSide, longSide);
    this.barW = sz.width;
    this.barH = sz.height;
    this.barEl.classList.toggle('snapping', animate);
    this.barEl.style.transform = `translate3d(${this.barX}px, ${this.barY}px, 0)`;
    if (this.hudOpen) {
      this.positionPopover();
    }
  }

  private positionPopover(): void {
    // 使用 offsetWidth / offsetHeight 读取未受 scale(0.9) 过渡动画影响的真实布局尺寸，避免底边贴靠时算偏重叠
    this.hudEl.style.maxHeight = '';
    const popW = this.hudEl.offsetWidth > 60 ? this.hudEl.offsetWidth : 420;
    const popH = this.hudEl.offsetHeight > 60 ? this.hudEl.offsetHeight : 460;
    const pos = computePopoverPosition(
      this.dockState.edge,
      this.barX,
      this.barY,
      this.barW,
      this.barH,
      popW,
      popH,
      window.innerWidth,
      window.innerHeight
    );
    this.hudEl.style.maxHeight = `${pos.maxHeight}px`;
    this.hudEl.style.transformOrigin = pos.origin;
    this.hudEl.style.left = `${pos.x}px`;
    this.hudEl.style.top = `${pos.y}px`;
  }

  private bindTouchControl(): void {
    const layer = document.getElementById('castTouchLayer') as HTMLElement;

    const mapPointer = (ev: PointerEvent) => {
      const rect = this.cachedVideoRect ?? this.videoEl.getBoundingClientRect();
      return mapClientToNormalizedVideo(
        ev.clientX,
        ev.clientY,
        rect,
        this.videoEl.videoWidth,
        this.videoEl.videoHeight,
        this.objectFit
      );
    };

    layer.addEventListener('pointerdown', (ev) => {
      if (!this.userExitedFullscreen && !isFullscreenActive()) {
        void enterBrowserFullscreen(document.documentElement);
      }
      if (this.hudOpen) this.setHudOpen(false);
      if (!this.controlActive) return;
      if (this.multiTouch.activeCount === 0) {
        this.cachedVideoRect = this.videoEl.getBoundingClientRect();
      }
      const mapped = mapPointer(ev);
      if (!mapped.inside && this.multiTouch.activeCount === 0) return;
      this.pointerDown = true;
      try { layer.setPointerCapture?.(ev.pointerId); } catch { /* ignore */ }
      const msg = this.multiTouch.onDown(ev.pointerId, mapped.x, mapped.y);
      if (msg) this.sendControl(msg);
    });

    layer.addEventListener('pointermove', (ev) => {
      if (!this.pointerDown || !this.controlActive) return;
      const now = performance.now();
      const minGap = this.multiTouch.isMultiTouchGesture ? 12 : 10;
      if (now - this.lastMoveSentTs < minGap) return;
      this.lastMoveSentTs = now;
      const mapped = mapPointer(ev);
      const msg = this.multiTouch.onMove(ev.pointerId, mapped.x, mapped.y);
      if (msg) this.sendControl(msg);
    });

    layer.addEventListener('pointerup', (ev) => {
      if (!this.pointerDown) return;
      const mapped = mapPointer(ev);
      const msg = this.multiTouch.onUp(ev.pointerId, mapped.x, mapped.y);
      if (msg && this.controlActive) this.sendControl(msg);
      if (this.multiTouch.activeCount === 0) {
        this.pointerDown = false;
        this.cachedVideoRect = null;
      }
    });

    layer.addEventListener('pointercancel', (ev) => {
      if (!this.pointerDown) return;
      const msg = this.multiTouch.onCancel(ev.pointerId);
      if (msg && this.controlActive) this.sendControl(msg);
      if (this.multiTouch.activeCount === 0) {
        this.pointerDown = false;
        this.cachedVideoRect = null;
      }
    });

    layer.addEventListener(
      'wheel',
      (ev) => {
        if (!this.controlActive) return;
        ev.preventDefault();
        const rect = this.videoEl.getBoundingClientRect();
        const mapped = mapClientToNormalizedVideo(
          ev.clientX,
          ev.clientY,
          rect,
          this.videoEl.videoWidth,
          this.videoEl.videoHeight,
          this.objectFit
        );
        if (!mapped.inside) return;
        this.sendControl({ t: 'wheel', dx: ev.deltaX, dy: ev.deltaY, x: mapped.x, y: mapped.y });
      },
      { passive: false }
    );
  }

  private sendControl(msg: ControlMessage): void {
    const raw = JSON.stringify(msg);
    if (this.dc && this.dc.readyState === 'open') {
      this.dc.send(raw);
    } else {
      this.opts.ws.sendJson({ type: 'control', payload: msg });
    }
  }

  private joinIfReady(forceTakeover = false): void {
    if (!this.opts.ws.isConnected()) return;
    const now = performance.now();
    if (!forceTakeover && this.lastJoinSentAtMs > 0 && now - this.lastJoinSentAtMs < 350) {
      return;
    }
    this.lastJoinSentAtMs = now;
    this.opts.ws.sendJson({
      type: 'rtc_join',
      wantAudio: carAudioBridge.getRoute() === 'car',
      forceTakeover
    });
  }

  private async handleWsMessage(msg: Record<string, unknown>): Promise<void> {
    const type = msg.type;
    if (type === 'status') {
      const info = msg.info as HostInfo | undefined;
      this.syncHostCapabilities(info ?? null);
      if (info?.casting && !this.pc && !this.fmp4Player.isActive() && !this.preemptedByPeer) {
        this.joinIfReady();
      } else if (info && !info.casting) {
        this.preemptedByPeer = false;
        this.takeoverBtn.style.display = 'none';
        this.closePeer();
      }
      return;
    }

    if (type === 'fmp4_init') {
      this.preemptedByPeer = false;
      this.takeoverBtn.style.display = 'none';
      this.compatFallbackBtn.style.display = 'none';
      const codec = typeof msg.codec === 'string' ? msg.codec : undefined;
      this.attachFmp4Player(codec);
      return;
    }

    if (type === 'rtc_preempted') {
      this.preemptedByPeer = true;
      this.closePeer();
      this.placeholderEl.style.display = 'flex';
      this.placeholderTitleEl.textContent = '已在其他车机标签页接管投屏';
      this.placeholderDescEl.textContent = '为避免多标签页争抢局域网带宽导致卡顿，当前页已暂停接收';
      this.takeoverBtn.style.display = 'inline-flex';
      this.compatFallbackBtn.style.display = 'none';
      return;
    }

    if (type === 'rtc_offer') {
      this.preemptedByPeer = false;
      this.takeoverBtn.style.display = 'none';
      const sessionId = Number(msg.sessionId || 0);
      const sdp = msg.sdp as RTCSessionDescriptionInit | undefined;
      if (!sdp) return;
      await this.acceptOffer(sessionId, sdp);
      return;
    }

    if (type === 'rtc_ice') {
      const sessionId = Number(msg.sessionId || 0);
      const cand = msg.candidate as RTCIceCandidateInit | undefined;
      if (sessionId === this.activeSessionId && cand) {
        if (this.pc && this.remoteDescReady) {
          this.pc.addIceCandidate(cand).catch(() => {});
        } else {
          this.pendingIceCandidates.push(cand);
        }
      }
      return;
    }

    if (type === 'rtc_closed') {
      this.closePeer();
    }
  }

  private async acceptOffer(sessionId: number, offerSdp: RTCSessionDescriptionInit): Promise<void> {
    this.closePeer();
    this.activeSessionId = sessionId;
    this.remoteDescReady = false;
    this.pendingIceCandidates = [];
    const pc = new RTCPeerConnection({ iceServers: [] });
    this.pc = pc;
    let answerSent = false;
    const localCandidateOutbox: RTCIceCandidate[] = [];

    pc.ondatachannel = (ev) => {
      if (ev.channel.label === 'control') this.dc = ev.channel;
    };

    pc.ontrack = (ev) => {
      const receiver = ev.receiver as RTCRtpReceiver & {
        playoutDelayHint?: number;
        jitterBufferTarget?: number;
      };
      if (receiver) {
        try { receiver.playoutDelayHint = 0; } catch { /* ignore */ }
        try {
          if ('jitterBufferTarget' in receiver) receiver.jitterBufferTarget = 0;
        } catch { /* ignore */ }
      }
      try {
        if ('contentHint' in ev.track) ev.track.contentHint = 'motion';
      } catch { /* ignore */ }
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
      const hidePlaceholderOnce = () => {
        if (pc !== this.pc) return;
        this.lastPresentedAtMs = performance.now();
        this.autoplayBlocked = false;
        this.playOverlayBtn.style.display = 'none';
        this.compatFallbackBtn.style.display = 'none';
        this.placeholderEl.style.display = 'none';
      };
      const tryPlay = () => {
        const p = this.videoEl.play();
        if (p && typeof p.catch === 'function') {
          p.catch((err: unknown) => {
            const name = (err as { name?: string } | null)?.name;
            if (name === 'NotAllowedError') {
              this.videoEl.muted = true;
              this.videoEl.play().catch(() => {
                this.autoplayBlocked = true;
                this.playOverlayBtn.style.display = 'inline-flex';
                this.placeholderEl.style.display = 'flex';
              });
            }
          });
        }
      };
      this.videoEl.srcObject = stream;
      // 音频统一由全局 CarAudioBridge (48kHz IMA-ADPCM) 输出，video 元素恒定 muted 保证 100% 自动播放无回音
      this.videoEl.muted = true;
      this.videoEl.disablePictureInPicture = true;
      this.videoEl.onloadedmetadata = tryPlay;
      this.videoEl.onplaying = hidePlaceholderOnce;
      ev.track.onunmute = tryPlay;
      const vidWithRvfc = this.videoEl as HTMLVideoElement & {
        requestVideoFrameCallback?: (cb: () => void) => number;
      };
      if (typeof vidWithRvfc.requestVideoFrameCallback === 'function') {
        const mySess = sessionId;
        this.rvfcActiveSession = mySess;
        const watchFrame = () => {
          if (pc !== this.pc || this.rvfcActiveSession !== mySess) return;
          try {
            vidWithRvfc.requestVideoFrameCallback!(() => {
              if (pc !== this.pc || this.rvfcActiveSession !== mySess) return;
              this.lastPresentedAtMs = performance.now();
              if (this.placeholderEl.style.display !== 'none') {
                this.placeholderEl.style.display = 'none';
              }
              watchFrame();
            });
          } catch {
            hidePlaceholderOnce();
          }
        };
        watchFrame();
      }
      tryPlay();
      this.setHudOpen(false);
    };

    pc.onicecandidate = (ev) => {
      if (!ev.candidate) return;
      if (answerSent) {
        this.opts.ws.sendJson({ type: 'rtc_ice', sessionId, candidate: ev.candidate });
      } else {
        localCandidateOutbox.push(ev.candidate);
      }
    };

    let retriedOnFail = false;
    const handleDrop = () => {
      if (pc !== this.pc) return;
      const state = pc.connectionState;
      const ice = pc.iceConnectionState;
      if (state === 'failed' || ice === 'failed') {
        this.placeholderEl.style.display = 'flex';
        if (!retriedOnFail && this.opts.getInfo()?.casting && !this.preemptedByPeer) {
          retriedOnFail = true;
          const delay = this.recovery.nextReconnectDelayMs();
          if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
          this.reconnectTimer = window.setTimeout(() => {
            this.reconnectTimer = null;
            if (pc === this.pc && this.opts.getInfo()?.casting && !this.preemptedByPeer) {
              this.joinIfReady();
            }
          }, delay);
        }
      } else if (state === 'disconnected' || state === 'closed') {
        this.placeholderEl.style.display = 'flex';
      }
    };
    pc.onconnectionstatechange = handleDrop;
    pc.oniceconnectionstatechange = handleDrop;

    await pc.setRemoteDescription(offerSdp);
    if (pc !== this.pc || this.activeSessionId !== sessionId) return;
    this.remoteDescReady = true;
    if (this.pendingIceCandidates.length > 0) {
      const queued = this.pendingIceCandidates.splice(0, this.pendingIceCandidates.length);
      for (const cand of queued) {
        pc.addIceCandidate(cand).catch(() => {});
      }
    }
    try {
      const caps = RTCRtpReceiver.getCapabilities?.('video');
      if (caps?.codecs?.length) {
        const h264 = caps.codecs.filter((c) => c.mimeType.toLowerCase() === 'video/h264');
        const others = caps.codecs.filter((c) => c.mimeType.toLowerCase() !== 'video/h264');
        if (h264.length > 0) {
          pc.getTransceivers().forEach((tr) => {
            if (tr.receiver?.track?.kind === 'video' && typeof tr.setCodecPreferences === 'function') {
              tr.setCodecPreferences([...h264, ...others]);
            }
          });
        }
      }
    } catch { /* ignore */ }
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    if (pc !== this.pc || this.activeSessionId !== sessionId) return;
    this.opts.ws.sendJson({ type: 'rtc_answer', sessionId, sdp: pc.localDescription });
    answerSent = true;
    while (localCandidateOutbox.length > 0) {
      const c = localCandidateOutbox.shift()!;
      this.opts.ws.sendJson({ type: 'rtc_ice', sessionId, candidate: c });
    }
  }

  private attachFmp4Player(codec?: string): void {
    this.closePeer();
    this.activeCodec = 'H264·MSE';
    this.fmp4Player.attach(
      this.videoEl,
      {
        onFirstFrame: () => {
          this.lastPresentedAtMs = performance.now();
          this.autoplayBlocked = false;
          this.playOverlayBtn.style.display = 'none';
          this.compatFallbackBtn.style.display = 'none';
          this.placeholderEl.style.display = 'none';
        },
        onError: (msg) => {
          this.showToast(msg);
          this.compatFallbackBtn.style.display = 'inline-flex';
        }
      },
      codec
    );
    this.setHudOpen(false);
  }

  private closePeer(): void {
    this.remoteDescReady = false;
    this.pendingIceCandidates = [];
    this.fmp4Player.destroy();
    if (this.dc) {
      try { this.dc.close(); } catch { /* ignore */ }
      this.dc = null;
    }
    if (this.pc) {
      try { this.pc.close(); } catch { /* ignore */ }
      this.pc = null;
    }
    this.videoEl.srcObject = null;
    if (this.videoEl.getAttribute('src')) {
      this.videoEl.removeAttribute('src');
      this.videoEl.load();
    }
    this.rvfcActiveSession = 0;
    this.lastPresentedAtMs = null;
    this.lastPacketsReceived = 0;
    this.lastFramesDecoded = 0;
    this.autoplayBlocked = false;
    this.recovery.reset();
    this.lastBytesReceived = 0;
    this.activeCodec = '';
    this.activeBitrateMbps = '';
    this.placeholderEl.style.display = 'flex';
  }

  private setHudOpen(open: boolean): void {
    this.hudOpen = open;
    this.moreBtnEl.classList.toggle('active', open);
    this.hudShieldEl.style.display = open ? 'block' : 'none';
    if (open) {
      this.hudEl.classList.remove('dim');
      this.positionPopover();
    } else {
      this.hudEl.classList.add('dim');
      // 收起时重置「进阶调节」为折叠态，确保下次点开依然简洁紧凑
      const advBodyEl = document.getElementById('hudAdvancedBody');
      const advArrowEl = document.getElementById('hudAdvancedArrow');
      const advToggleBtn = document.getElementById('hudAdvancedToggleBtn');
      if (advBodyEl) advBodyEl.style.display = 'none';
      if (advArrowEl) advArrowEl.textContent = '▾';
      advToggleBtn?.classList.remove('open');
    }
    if (this.hudTimer !== null) {
      window.clearTimeout(this.hudTimer);
      this.hudTimer = null;
    }
    if (open) {
      this.barEl.classList.remove('idle-dim');
      if (this.dockIdleTimer !== null) window.clearTimeout(this.dockIdleTimer);
      this.hudTimer = window.setTimeout(() => {
        this.setHudOpen(false);
      }, 6000);
    } else {
      this.scheduleDockIdleDim();
    }
  }

  private bumpHud(): void {
    // 仅刷新自动隐藏倒计时，绝不在 pointerdown 时重复调用 positionPopover() 导致滚动区底部按钮位移取消点击
    if (!this.hudOpen) return;
    if (this.hudTimer !== null) {
      window.clearTimeout(this.hudTimer);
      this.hudTimer = null;
    }
    this.hudTimer = window.setTimeout(() => {
      this.setHudOpen(false);
    }, 6000);
  }

  private async updateStats(): Promise<void> {
    if (!this.showStats) return;
    const q = this.videoEl.getVideoPlaybackQuality?.();
    const now = performance.now();
    let fps = '--';
    let dropStr = '0/0';
    if (q) {
      const dt = (now - this.lastStatsTs) / 1000;
      if (dt > 0.2 && q.totalVideoFrames >= this.lastFrames) {
        fps = ((q.totalVideoFrames - this.lastFrames) / dt).toFixed(1);
      }
      this.lastFrames = q.totalVideoFrames;
      this.lastStatsTs = now;
      dropStr = `${q.droppedVideoFrames}/${q.totalVideoFrames}`;
    }

    if (this.fmp4Player.isActive()) {
      const fmp4Bytes = this.fmp4Player.consumeBytesCount();
      const dtB = (now - this.lastBytesTs) / 1000;
      if (dtB > 0.2) {
        const mbps = (fmp4Bytes * 8) / (dtB * 1_000_000);
        this.activeBitrateMbps = `${mbps.toFixed(1)}Mbps`;
        this.lastBytesTs = now;
      }
      this.activeCodec = 'H264·MSE';
    } else if (this.pc) {
      try {
        const report = await this.pc.getStats();
        const codecs = new Map<string, string>();
        let videoInbound: Record<string, unknown> | null = null;
        report.forEach((stat) => {
          if (stat.type === 'codec' && typeof stat.mimeType === 'string') {
            codecs.set(stat.id, stat.mimeType.replace(/^video\//i, '').toUpperCase());
          } else if (stat.type === 'inbound-rtp' && (stat.kind === 'video' || stat.mediaType === 'video')) {
            videoInbound = stat as unknown as Record<string, unknown>;
          }
        });
        if (videoInbound) {
          const codecId = videoInbound['codecId'];
          if (typeof codecId === 'string' && codecs.has(codecId)) {
            this.activeCodec = codecs.get(codecId) || '';
          }
          const bytes = Number(videoInbound['bytesReceived'] || 0);
          const dtB = (now - this.lastBytesTs) / 1000;
          if (this.lastBytesReceived > 0 && dtB > 0.2 && bytes >= this.lastBytesReceived) {
            const mbps = ((bytes - this.lastBytesReceived) * 8) / (dtB * 1_000_000);
            this.activeBitrateMbps = `${mbps.toFixed(1)}Mbps`;
          }
          this.lastBytesReceived = bytes;
          this.lastBytesTs = now;
        }
      } catch { /* ignore */ }
    }

    const res = this.videoEl.videoWidth ? `${this.videoEl.videoWidth}x${this.videoEl.videoHeight}` : '--';
    const dcState = this.fmp4Player.isActive() ? 'iOS直推' : this.dc?.readyState === 'open' ? 'DC就绪' : 'WS反控';
    const parts = [this.activeCodec, res, `${fps} FPS`, this.activeBitrateMbps, `丢帧 ${dropStr}`, dcState].filter(Boolean);
    this.statsEl.textContent = parts.join(' · ');
  }

  private syncHostCapabilities(info: HostInfo | null): void {
    const isAndroid = Boolean(info && (info.platform === 'android' || info.appsAvailable));
    const isIos = info?.platform === 'ios';
    const proReady = Boolean(info?.advancedEnabled && info?.shizukuReady);
    const isVirtual = Boolean(proReady && info?.virtualMode);
    const nextMirrorNavMode = Boolean(info?.casting && !info?.virtualMode && !isIos);
    if (nextMirrorNavMode !== this.isMirrorNavMode || this.barEl.dataset.mode !== (nextMirrorNavMode ? 'mirror' : 'compact')) {
      this.isMirrorNavMode = nextMirrorNavMode;
      this.barEl.dataset.mode = nextMirrorNavMode ? 'mirror' : 'compact';
      this.applyDockedPosition(false);
    }
    // 独立副屏模式下在悬浮条暴露 1 键「应用/分屏」直达入口（平时零遮挡，1 步展开全套应用与分屏）
    const showDockApps = isAndroid && (isVirtual || proReady);
    if ((this.dockAppsBtnEl.style.display !== 'none') !== showDockApps) {
      this.dockAppsBtnEl.style.display = showDockApps ? 'inline-flex' : 'none';
      this.applyDockedPosition(false);
    }
    this.controlBtn.style.display = isIos ? 'none' : 'flex';
    // 媒体切歌、音量控制与车机/HD 应用抽屉对所有 Android 手机直接开放（免 Shizuku！）
    this.proSectionEl.style.display = isAndroid ? 'flex' : 'none';
    this.textBtn.style.display = proReady ? 'inline-flex' : 'none';
    this.screenBtn.style.display = isAndroid ? 'inline-flex' : 'none';
    this.virtualRowsEl.style.display = isVirtual ? 'flex' : 'none';
    this.appsDpiBarEl.style.display = isVirtual ? 'flex' : 'none';
    this.stopVirtualBtn.style.display = isVirtual ? 'inline-flex' : 'none';

    this.currentScreenOff = Boolean(info?.screenOff);
    this.screenBtn.innerHTML = this.currentScreenOff
      ? `${jyIcon('sun', 15)}<span>点亮手机屏</span>`
      : `${jyIcon('moon', 15)}<span>${info?.screenOffMode === 'blackout' ? '黑屏护盾中' : '黑屏省电'}</span>`;
    this.screenBtn.classList.toggle('active', this.currentScreenOff);
    if (info?.virtualLeftPkg) {
      this.currentFocusPkg = info.virtualLeftPkg;
    }

    if (typeof info?.virtualDpi === 'number' && info.virtualDpi > 0) {
      this.currentVirtualDpi = info.virtualDpi;
      this.dpiBtn.textContent =
        this.currentVirtualDpi <= 185 ? '紧凑' : this.currentVirtualDpi >= 230 ? '大字' : '标准';
    }
    if (typeof info?.forceLandscape === 'boolean') {
      this.forceLandscapeOn = info.forceLandscape;
      this.landscapeBtn.textContent = this.forceLandscapeOn ? '已强制横屏' : '默认';
      this.landscapeBtn.classList.toggle('active', this.forceLandscapeOn);
    }
    this.syncDrawerToolbar();
    if (this.hudOpen) {
      this.positionPopover();
    }
  }

  private syncDrawerToolbar(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-app-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.appTab === this.activeAppTab);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-launch-mode]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.launchMode === this.launchMode);
    });
    document.querySelectorAll<HTMLButtonElement>('[data-quick-dpi]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.quickDpi) === this.currentVirtualDpi);
    });
  }

  private showToast(message: string): void {
    const isWarn = /失败|未检测|无法|异常|受限|请输入/.test(message);
    const isOk = /已切换|已开启|已记住|已无损|已恢复|已互换|已发送|已写入|已关闭/.test(message);
    showGlobalToast(message, isWarn ? 'warn' : isOk ? 'success' : 'info');
  }

  private closeModals(): void {
    this.appsModalEl.style.display = 'none';
    this.textModalEl.style.display = 'none';
    if (this.modalCountActive) {
      this.modalCountActive = false;
      setModalOpenState(false);
    }
  }

  private async openAppsDrawer(): Promise<void> {
    this.closeModals();
    this.appsModalEl.style.display = 'flex';
    this.modalCountActive = true;
    setModalOpenState(true);
    this.appsSearchEl.value = '';
    if (this.cachedApps.length === 0) {
      this.appsGridEl.innerHTML = `<div class="cast-apps-empty">正在加载手机应用列表...</div>`;
    }
    const info = this.opts.getInfo();
    const proReady = Boolean(info?.advancedEnabled && info?.shizukuReady);
    if (proReady) {
      void this.virtualDeck.refresh();
    }
    try {
      const res = await authFetch('/api/apps?includeAll=1');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const raw = await res.json();
      this.cachedApps = Array.isArray(raw) ? raw : Array.isArray(raw?.apps) ? raw.apps : [];
      if (proReady) {
        this.virtualDeck.setApps(this.cachedApps);
      }
      this.renderAppsGrid('');
    } catch {
      this.appsGridEl.innerHTML = `<div class="cast-apps-empty">读取应用列表失败，请确认手机端 JY Cast 服务在线</div>`;
    }
  }

  private renderAppsGrid(query: string): void {
    const list = sortAndFilterPhoneApps(this.cachedApps, this.activeAppTab, query, this.pinnedPkgs);
    const info = this.opts.getInfo();
    const canSplit = Boolean(info?.advancedEnabled && info?.shizukuReady);

    if (list.length === 0) {
      this.appsGridEl.innerHTML =
        this.activeAppTab === 'car'
          ? `<div class="cast-apps-empty">未检测到车机/HD 版应用，可点上方「全部应用」查看手机所有 App</div>`
          : `<div class="cast-apps-empty">没有找到匹配的应用</div>`;
      return;
    }

    this.appsGridEl.innerHTML = '';
    for (const app of list) {
      const pinned = this.pinnedPkgs.has(app.packageName);
      const tile = document.createElement('div');
      tile.className = 'cast-app-item';
      tile.setAttribute('role', 'button');
      tile.tabIndex = 0;

      const star = document.createElement('button');
      star.className = `cast-app-pin${pinned ? ' pinned' : ''}`;
      star.title = pinned ? '取消置顶' : '置顶';
      star.innerHTML = jyIcon(pinned ? 'starFilled' : 'star', 14);
      star.addEventListener('click', (ev) => {
        ev.stopPropagation();
        if (this.pinnedPkgs.has(app.packageName)) {
          this.pinnedPkgs.delete(app.packageName);
        } else {
          this.pinnedPkgs.add(app.packageName);
        }
        savePinnedApps(this.pinnedPkgs);
        this.renderAppsGrid(this.appsSearchEl.value);
      });

      const badge = document.createElement('span');
      badge.className = 'cast-app-badge';
      badge.style.background = app.color || '#6B21D9';
      const fallbackText = Array.from(app.label)[0] || 'A';
      const img = document.createElement('img');
      img.className = 'cast-app-icon';
      img.alt = '';
      img.loading = 'lazy';
      img.src = appendPinQuery(`/api/apps/icon?pkg=${encodeURIComponent(app.packageName)}`);
      img.addEventListener('error', () => {
        img.remove();
        badge.textContent = fallbackText;
      });
      badge.appendChild(img);

      const lbl = document.createElement('span');
      lbl.className = 'cast-app-label';
      lbl.textContent = app.label;

      const tag = document.createElement('span');
      tag.className = 'cast-app-tag';
      tag.textContent = app.categoryLabel || (app.carEdition ? '车机/HD' : '手机应用');

      tile.append(star, badge, lbl, tag);

      if (canSplit) {
        const splitActions = document.createElement('div');
        splitActions.className = 'vd-app-split-btns';
        const leftBtn = document.createElement('button');
        leftBtn.className = 'vd-slot-btn';
        leftBtn.type = 'button';
        leftBtn.textContent = '放左';
        leftBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          void this.virtualDeck.handoff('to_car', { packageName: app.packageName, slot: 'left', label: app.label });
        });
        const rightBtn = document.createElement('button');
        rightBtn.className = 'vd-slot-btn';
        rightBtn.type = 'button';
        rightBtn.textContent = '放右';
        rightBtn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          void this.virtualDeck.handoff('to_car', { packageName: app.packageName, slot: 'right', label: app.label });
        });
        splitActions.append(leftBtn, rightBtn);
        tile.appendChild(splitActions);
      }

      tile.addEventListener('click', () => void this.launchRemoteApp(app));
      this.appsGridEl.appendChild(tile);
    }
  }

  private async saveCurrentAppDpi(): Promise<void> {
    const pkg = this.currentFocusPkg;
    if (!pkg) {
      this.showToast('请先在副屏打开一个应用，再保存专属缩放');
      return;
    }
    try {
      const res = await authFetch('/api/virtual/app-dpi', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageName: pkg, dpi: this.currentVirtualDpi })
      });
      const data = (await res.json()) as { ok?: boolean };
      this.showToast(data.ok ? `已记住该应用的 ${this.currentVirtualDpi} DPI 缩放` : '保存应用缩放失败');
    } catch {
      this.showToast('保存应用缩放失败');
    }
  }

  private async launchRemoteApp(app: LaunchableApp): Promise<void> {
    this.closeModals();
    try {
      const res = await authFetch('/api/apps/launch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          packageName: app.packageName,
          activityName: app.activityName,
          mode: 'fullscreen'
        })
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      this.showToast(data.ok ? `已切换至：${app.label}` : `切换 ${app.label} 失败${data.error ? `：${data.error}` : ''}`);
    } catch {
      this.showToast(`切换 ${app.label} 失败`);
    }
  }

  private openTextModal(): void {
    this.closeModals();
    this.textModalEl.style.display = 'flex';
    this.modalCountActive = true;
    setModalOpenState(true);
    this.textInputEl.value = '';
    window.setTimeout(() => this.textInputEl.focus(), 60);
  }

  private async submitRemoteText(paste: boolean): Promise<void> {
    const text = this.textInputEl.value;
    if (!text.trim()) {
      this.showToast('请输入要发送的文字');
      return;
    }
    try {
      const res = await authFetch('/api/shizuku/text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, paste })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      this.closeModals();
      this.showToast(paste ? '已发送并粘贴到手机' : '已写入手机剪贴板');
    } catch {
      this.showToast('发送文字失败，请检查高级模式连接');
    }
  }

  private async toggleRemoteScreenPower(): Promise<void> {
    const nextOn = this.currentScreenOff;
    try {
      const res = await authFetch('/api/shizuku/screen', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ on: nextOn })
      });
      const data = (await res.json()) as { ok?: boolean; screenOff?: boolean; screenOffMode?: string };
      if (data.ok) {
        this.currentScreenOff = Boolean(data.screenOff);
        this.screenBtn.innerHTML = this.currentScreenOff
          ? `${jyIcon('sun', 15)}<span>点亮手机屏</span>`
          : `${jyIcon('moon', 15)}<span>黑屏省电</span>`;
        this.screenBtn.classList.toggle('active', this.currentScreenOff);
        const modeTip = data.screenOffMode === 'blackout'
          ? '已开启防烧屏纯黑护盾（双击手机屏幕退出）'
          : '手机屏幕已熄灭（投屏与触控不受影响）';
        this.showToast(this.currentScreenOff ? modeTip : '已恢复手机屏幕显示');
      } else {
        this.showToast('切换手机黑屏状态失败');
      }
    } catch {
      this.showToast('切换手机物理屏幕失败');
    }
    this.bumpHud();
  }

  private async cycleVirtualDpi(): Promise<void> {
    const levels = [160, 180, 200, 240, 280];
    const idx = levels.indexOf(this.currentVirtualDpi);
    const nextDpi = levels[(idx + 1) % levels.length];
    await this.applyVirtualDpi(nextDpi);
    this.bumpHud();
  }

  private async applyVirtualDpi(nextDpi: number): Promise<void> {
    try {
      const res = await authFetch('/api/shizuku/display', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dpi: nextDpi })
      });
      const data = (await res.json()) as { ok?: boolean; dpi?: number };
      this.currentVirtualDpi = data.dpi || nextDpi;
      this.dpiBtn.textContent = `${this.currentVirtualDpi} DPI`;
      this.syncDrawerToolbar();
      this.showToast(`副屏缩放已切换为 ${this.currentVirtualDpi} DPI`);
    } catch {
      this.showToast('调整副屏 DPI 失败');
    }
  }

  private async toggleForceLandscape(): Promise<void> {
    const next = !this.forceLandscapeOn;
    try {
      const res = await authFetch('/api/shizuku/display', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceLandscape: next })
      });
      const data = (await res.json()) as { ok?: boolean };
      if (data.ok) {
        this.forceLandscapeOn = next;
        this.landscapeBtn.textContent = next ? '已强制横屏' : '默认';
        this.landscapeBtn.classList.toggle('active', next);
        this.showToast(next ? '已开启副屏强制横屏' : '已恢复默认旋转策略');
      } else {
        this.showToast('仅独立虚拟副屏支持强制横屏');
      }
    } catch {
      this.showToast('设置强制横屏失败');
    }
    this.bumpHud();
  }

  destroy(): void {
    this.closeModals();
    this.placeholderLottie?.destroy();
    this.placeholderLottie = null;
    this.opts.ws.sendJson({ type: 'rtc_leave' });
    this.closePeer();
    if (this.dragRafId !== null) {
      window.cancelAnimationFrame(this.dragRafId);
      this.dragRafId = null;
    }
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('blur', this.handleBlurBound);
    window.removeEventListener('pagehide', this.handlePageHideBound);
    document.removeEventListener('visibilitychange', this.handleVisibilityBound);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.unsubFs?.();
    this.unsubAudioStore?.();
    if (this.hudTimer !== null) window.clearTimeout(this.hudTimer);
    if (this.dockIdleTimer !== null) window.clearTimeout(this.dockIdleTimer);
    if (this.statsTimer !== null) window.clearInterval(this.statsTimer);
    if (this.healthTimer !== null) window.clearInterval(this.healthTimer);
    if (this.reconnectTimer !== null) window.clearTimeout(this.reconnectTimer);
    if (this.viewportTimer !== null) window.clearTimeout(this.viewportTimer);
    if (this.toastTimer !== null) window.clearTimeout(this.toastTimer);
    this.unsubJson?.();
    this.unsubBinary?.();
    this.unsubState?.();
  }
}

function loadDockState(): FabDockState {
  try {
    const raw = safeLocalStorage.getItem(FAB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FabDockState>;
      if (parsed.edge === 'left' || parsed.edge === 'right' || parsed.edge === 'top' || parsed.edge === 'bottom') {
        return { edge: parsed.edge, ratio: typeof parsed.ratio === 'number' ? clamp(parsed.ratio, 0, 1) : 0.5 };
      }
    }
  } catch { /* ignore */ }
  return { edge: 'left', ratio: 0.5 };
}

function saveDockState(state: FabDockState): void {
  safeLocalStorage.setItem(FAB_STORAGE_KEY, JSON.stringify(state));
}
