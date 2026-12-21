import type {
  InteractiveCarColor,
  InteractiveWallpaperId,
  InteractiveWallpaperOptions,
  InteractiveWeatherMode,
  NowPlayingInfo,
  WallpaperPresetId
} from '../types';
import { appendPinQuery } from './auth';
import { safeLocalStorage } from './storage';
import type { WebTheme } from './theme';

export interface InteractiveWallpaperPresetMeta {
  id: InteractiveWallpaperId;
  name: string;
  shortName: string;
  desc: string;
  hint: string;
  badge: string;
  previewCss: string;
  lightPreviewCss: string;
}

export const INTERACTIVE_WALLPAPER_IDS: ReadonlySet<InteractiveWallpaperId> = new Set([
  'ia_fluid',
  'ia_weather',
  'ia_music',
  'ia_car',
  'ia_html'
]);

export const INTERACTIVE_WALLPAPER_PRESETS: ReadonlyArray<InteractiveWallpaperPresetMeta> = [
  {
    id: 'ia_fluid',
    name: '流体极光星尘',
    shortName: '流体极光',
    desc: '指尖划过绽放丝绸极光、水波涟漪与引力星尘',
    hint: '划屏流光 · 双击星雨',
    badge: '60fps 触控',
    previewCss:
      'radial-gradient(circle at 24% 28%, rgba(56,189,248,0.72), transparent 56%), radial-gradient(circle at 76% 68%, rgba(168,85,247,0.72), transparent 58%), linear-gradient(135deg, #040b18 0%, #110c2a 100%)',
    lightPreviewCss:
      'radial-gradient(circle at 24% 28%, rgba(56,189,248,0.52), transparent 58%), radial-gradient(circle at 76% 68%, rgba(139,92,246,0.44), transparent 58%), linear-gradient(135deg, #e0f2fe 0%, #ede9fe 100%)'
  },
  {
    id: 'ia_weather',
    name: '昼夜天气窗景',
    shortName: '天气窗景',
    desc: '随时间演变晨昏夜空 · 雨天划屏可擦开玻璃水雾',
    hint: '划屏擦雾 · 4 态天气',
    badge: '擦雾互动',
    previewCss:
      'radial-gradient(circle at 74% 22%, rgba(56,189,248,0.56), transparent 54%), radial-gradient(circle at 28% 76%, rgba(16,185,129,0.44), transparent 58%), linear-gradient(155deg, #071326 0%, #0d2438 60%, #06101c 100%)',
    lightPreviewCss:
      'radial-gradient(circle at 74% 22%, rgba(251,191,36,0.46), transparent 54%), radial-gradient(circle at 28% 76%, rgba(56,189,248,0.42), transparent 58%), linear-gradient(155deg, #dbeafe 0%, #e0f2fe 60%, #f0f9ff 100%)'
  },
  {
    id: 'ia_music',
    name: '音乐律动光环',
    shortName: '音乐律动',
    desc: '自动提取手机专辑封面主色 · 随节拍涌动声波涟漪',
    hint: '封面取色 · 轻点声波',
    badge: '音乐联动',
    previewCss:
      'radial-gradient(circle at 50% 50%, rgba(139,92,246,0.76) 0%, rgba(56,189,248,0.38) 38%, rgba(6,10,22,0.96) 74%)',
    lightPreviewCss:
      'radial-gradient(circle at 50% 50%, rgba(139,92,246,0.50) 0%, rgba(56,189,248,0.34) 40%, #eef4ff 76%)'
  },
  {
    id: 'ia_car',
    name: '360° 极速车模',
    shortName: '360° 车模',
    desc: '拖动 360° 赏车 · 点击切换大灯雾束、车漆与风洞流线',
    hint: '拖动旋转 · 点车开关灯',
    badge: '3D 展厅',
    previewCss:
      'radial-gradient(ellipse 68% 42% at 50% 62%, rgba(124,58,237,0.62), transparent 66%), radial-gradient(circle at 50% 24%, rgba(56,189,248,0.35), transparent 55%), linear-gradient(160deg, #050814 0%, #0f162b 58%, #040710 100%)',
    lightPreviewCss:
      'radial-gradient(ellipse 68% 42% at 50% 62%, rgba(99,102,241,0.34), transparent 66%), linear-gradient(160deg, #e2ecfb 0%, #f1f5fe 58%, #dbeafe 100%)'
  },
  {
    id: 'ia_html',
    name: '自定义 HTML 壁纸',
    shortName: 'HTML 活壁纸',
    desc: '手机导入本地 HTML / ZIP 交互壁纸包（内置默认示范）',
    hint: '沙盒运行 · 无限玩法',
    badge: '自定义包',
    previewCss:
      'linear-gradient(135deg, rgba(16,185,129,0.52) 0%, rgba(14,165,233,0.48) 48%, rgba(124,58,237,0.58) 100%)',
    lightPreviewCss:
      'linear-gradient(135deg, rgba(16,185,129,0.34) 0%, rgba(56,189,248,0.36) 48%, rgba(139,92,246,0.38) 100%)'
  }
];

export const WEATHER_MODE_OPTIONS: ReadonlyArray<{ id: InteractiveWeatherMode; label: string }> = [
  { id: 'auto', label: '随时间' },
  { id: 'rain', label: '细雨擦雾' },
  { id: 'aurora', label: '极光夜空' },
  { id: 'snow', label: '静谧飘雪' },
  { id: 'clear', label: '晴空星穹' }
];

export const CAR_COLOR_OPTIONS: ReadonlyArray<{
  id: InteractiveCarColor;
  label: string;
  bodyHex: string;
  accentHex: string;
  glowRgb: [number, number, number];
}> = [
  { id: 'purple', label: '幻夜紫', bodyHex: '#7c3aed', accentHex: '#c084fc', glowRgb: [139, 92, 246] },
  { id: 'ice', label: '冰川蓝', bodyHex: '#0284c7', accentHex: '#7dd3fc', glowRgb: [56, 189, 248] },
  { id: 'cyan', label: '极光青', bodyHex: '#0d9488', accentHex: '#5eead4', glowRgb: [20, 184, 166] },
  { id: 'silver', label: '液态银', bodyHex: '#94a3b8', accentHex: '#e2e8f0', glowRgb: [203, 213, 225] },
  { id: 'obsidian', label: '曜石黑', bodyHex: '#334155', accentHex: '#fbbf24', glowRgb: [245, 158, 11] }
];

const OPTIONS_STORAGE_KEY = 'jycast_interactive_wp_opts_v1';

export const DEFAULT_INTERACTIVE_OPTIONS: InteractiveWallpaperOptions = {
  weatherMode: 'rain',
  carColor: 'purple',
  carLights: true,
  carWindTunnel: false
};

export function isInteractiveWallpaperId(id: string | null | undefined): id is InteractiveWallpaperId {
  return Boolean(id && INTERACTIVE_WALLPAPER_IDS.has(id as InteractiveWallpaperId));
}

export function getInteractiveWallpaperMeta(id: WallpaperPresetId): InteractiveWallpaperPresetMeta | undefined {
  if (!isInteractiveWallpaperId(id)) return undefined;
  return INTERACTIVE_WALLPAPER_PRESETS.find((item) => item.id === id);
}

export function loadInteractiveWallpaperOptions(): InteractiveWallpaperOptions {
  try {
    const raw = safeLocalStorage.getItem(OPTIONS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_INTERACTIVE_OPTIONS };
    const parsed = JSON.parse(raw) as Partial<InteractiveWallpaperOptions>;
    const weatherMode: InteractiveWeatherMode =
      parsed.weatherMode === 'auto' ||
      parsed.weatherMode === 'clear' ||
      parsed.weatherMode === 'rain' ||
      parsed.weatherMode === 'aurora' ||
      parsed.weatherMode === 'snow'
        ? parsed.weatherMode
        : DEFAULT_INTERACTIVE_OPTIONS.weatherMode;
    const carColor: InteractiveCarColor =
      parsed.carColor === 'purple' ||
      parsed.carColor === 'ice' ||
      parsed.carColor === 'silver' ||
      parsed.carColor === 'cyan' ||
      parsed.carColor === 'obsidian'
        ? parsed.carColor
        : DEFAULT_INTERACTIVE_OPTIONS.carColor;
    return {
      weatherMode,
      carColor,
      carLights: typeof parsed.carLights === 'boolean' ? parsed.carLights : DEFAULT_INTERACTIVE_OPTIONS.carLights,
      carWindTunnel:
        typeof parsed.carWindTunnel === 'boolean' ? parsed.carWindTunnel : DEFAULT_INTERACTIVE_OPTIONS.carWindTunnel
    };
  } catch {
    return { ...DEFAULT_INTERACTIVE_OPTIONS };
  }
}

export function saveInteractiveWallpaperOptions(next: InteractiveWallpaperOptions): void {
  safeLocalStorage.setItem(OPTIONS_STORAGE_KEY, JSON.stringify(next));
}

/**
 * 自适应帧率调度（兼顾 60fps 触控丝滑与 LTPO OLED 护屏省电）
 */
export function computeTargetFps(idleMs: number, burnInGuard: boolean, paused: boolean): number {
  if (paused) return 0;
  if (idleMs < 8_000) return 60;
  if (idleMs < 45_000) return 20;
  return burnInGuard ? 5 : 24;
}

export type DayPhase = 'dawn' | 'day' | 'sunset' | 'night';

export function resolveDayPhase(hour: number): DayPhase {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 5 && h < 8) return 'dawn';
  if (h >= 8 && h < 17) return 'day';
  if (h >= 17 && h < 20) return 'sunset';
  return 'night';
}

export function resolveEffectiveWeather(mode: InteractiveWeatherMode, hour: number): Exclude<InteractiveWeatherMode, 'auto'> {
  if (mode !== 'auto') return mode;
  const phase = resolveDayPhase(hour);
  if (phase === 'night') return 'aurora';
  if (phase === 'sunset') return 'rain';
  return 'clear';
}

export interface InteractiveRenderContext {
  mode: InteractiveWallpaperId;
  theme: WebTheme;
  burnInGuard: boolean;
  fullscreenStage: boolean;
  htmlConfigured: boolean;
  htmlVersion: number;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  hue: number;
}

interface FluidParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  hue: number;
  alpha: number;
}

interface RainDrop {
  x: number;
  y: number;
  vy: number;
  len: number;
  r: number;
  alpha: number;
}

interface SnowFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  depth: number;
  phase: number;
}

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Quad3D {
  pts: Vec3[];
  fill: string;
  stroke?: string;
  glow?: string;
}

const DEFAULT_HTML_WALLPAPER_SRCDOC = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#050814;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display",sans-serif;touch-action:none;user-select:none;}
  canvas{display:block;width:100%;height:100%;}
  .hud{position:fixed;right:24px;top:22px;padding:7px 14px;border-radius:999px;background:rgba(10,14,26,0.42);border:1px solid rgba(255,255,255,0.16);color:rgba(241,245,255,0.82);font-size:12px;backdrop-filter:blur(12px);pointer-events:none;letter-spacing:0.04em;}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud" id="hud">JY Cast HTML 沙盒示例 · 划动或点击产生磁力波纹</div>
<script>
(() => {
  const c = document.getElementById('c');
  const ctx = c.getContext('2d');
  const hud = document.getElementById('hud');
  let w = 0, h = 0, paused = false, theme = 'frost', playing = false;
  let px = 0.5, py = 0.5, active = false, pulse = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    c.width = Math.max(1, Math.floor(w * dpr)); c.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', e => { px = e.clientX / Math.max(1, w); py = e.clientY / Math.max(1, h); active = true; });
  window.addEventListener('pointerdown', e => { px = e.clientX / Math.max(1, w); py = e.clientY / Math.max(1, h); active = true; pulse = 1.0; });
  window.addEventListener('message', ev => {
    const d = ev.data || {};
    if (d.type === 'jycast:state') {
      paused = Boolean(d.paused);
      if (d.theme) theme = d.theme;
      playing = Boolean(d.playing);
      if (d.title) hud.textContent = (playing ? '♪ ' : '') + d.title + ' · HTML 交互沙盒';
      else hud.textContent = 'JY Cast HTML 沙盒示例 · 手机端可导入自定义 HTML / ZIP';
    }
  });
  let t = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    if (paused) return;
    t += playing ? 0.028 : 0.014;
    pulse *= 0.93;
    const isLight = theme === 'light';
    const g = ctx.createLinearGradient(0, 0, w, h);
    if (isLight) { g.addColorStop(0, '#eef4ff'); g.addColorStop(1, '#dce9ff'); }
    else { g.addColorStop(0, '#040814'); g.addColorStop(0.5, '#0b1026'); g.addColorStop(1, '#040a18'); }
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    const cols = 22, rows = 10;
    const cx = px * w, cy = py * h;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      for (let col = 0; col <= cols; col++) {
        const bx = (col / cols) * w;
        const by = (r / rows) * h;
        const dx = bx - cx, dy = by - cy;
        const dist = Math.hypot(dx, dy);
        const pull = Math.exp(-dist / 260) * (34 + pulse * 52);
        const wave = Math.sin(col * 0.45 + t * 1.6 + r * 0.5) * (10 + (playing ? 8 : 0));
        const x = bx + (dist > 1 ? (dx / dist) * pull * 0.35 : 0);
        const y = by + wave + (dist > 1 ? (dy / dist) * pull * 0.55 : 0);
        if (col === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = isLight
        ? 'rgba(59, 130, 246,' + (0.14 + (r / rows) * 0.22).toFixed(2) + ')'
        : 'rgba(125, 211, 252,' + (0.12 + (r / rows) * 0.26).toFixed(2) + ')';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if (active || pulse > 0.05) {
      const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 180 + pulse * 140);
      rg.addColorStop(0, isLight ? 'rgba(99,102,241,0.34)' : 'rgba(139,92,246,0.45)');
      rg.addColorStop(0.5, isLight ? 'rgba(56,189,248,0.16)' : 'rgba(56,189,248,0.22)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, 180 + pulse * 140, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  loop();
})();
</script>
</body>
</html>`;

export class InteractiveWallpaperManager {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private htmlHost: HTMLElement | null = null;
  private htmlIframe: HTMLIFrameElement | null = null;
  private loadedHtmlKey = '';

  private state: InteractiveRenderContext | null = null;
  private options: InteractiveWallpaperOptions = loadInteractiveWallpaperOptions();
  private nowPlaying: NowPlayingInfo | null = null;
  private paused = false;

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private lastInteractionTs = Date.now();
  private animTime = 0;
  private width = 1280;
  private height = 720;
  private dpr = 1;

  // Pointer state
  private pointerDown = false;
  private pointerX = 0.5;
  private pointerY = 0.5;
  private pointerVx = 0;
  private pointerVy = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private lastTapTs = 0;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;

  // Fluid Aurora state
  private fluidParticles: FluidParticle[] = [];
  private ripples: Ripple[] = [];

  // Weather Glass state
  private rainDrops: RainDrop[] = [];
  private snowFlakes: SnowFlake[] = [];
  private fogCanvas: HTMLCanvasElement | null = null;
  private fogCtx: CanvasRenderingContext2D | null = null;
  private fogInitialized = false;

  // Music Reactive state
  private musicPrimary: [number, number, number] = [139, 92, 246];
  private musicSecondary: [number, number, number] = [56, 189, 248];
  private musicTargetPrimary: [number, number, number] = [139, 92, 246];
  private musicTargetSecondary: [number, number, number] = [56, 189, 248];
  private sampledArtworkUrl = '';
  private musicEnergy = 0.2;

  // 360° Car Showcase state
  private carYaw = -0.58;
  private carPitch = 0.28;
  private carYawVel = 0.0022;
  private carWheelRot = 0;
  private carFlash = 0;

  // Event bindings
  private listenersBound = false;
  private readonly onResizeBound = () => this.resizeCanvas();
  private readonly onPointerDownBound = (ev: PointerEvent) => this.handlePointerDown(ev);
  private readonly onPointerMoveBound = (ev: PointerEvent) => this.handlePointerMove(ev);
  private readonly onPointerUpBound = () => this.handlePointerUp();

  mount(canvas: HTMLCanvasElement, htmlHost: HTMLElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.htmlHost = htmlHost;
    this.resizeCanvas();
    this.bindListeners();
  }

  getOptions(): InteractiveWallpaperOptions {
    return { ...this.options };
  }

  updateOptions(patch: Partial<InteractiveWallpaperOptions>): InteractiveWallpaperOptions {
    this.options = { ...this.options, ...patch };
    saveInteractiveWallpaperOptions(this.options);
    this.lastInteractionTs = Date.now();
    if (patch.weatherMode) {
      this.fogInitialized = false;
    }
    if (typeof patch.carLights === 'boolean') {
      this.carFlash = 1.0;
    }
    return this.getOptions();
  }

  resetCarView(): void {
    this.carYaw = -0.58;
    this.carPitch = 0.28;
    this.carYawVel = 0.003;
    this.lastInteractionTs = Date.now();
  }

  setNowPlaying(info: NowPlayingInfo | null): void {
    this.nowPlaying = info;
    const art = info?.active && info.artworkUrl ? info.artworkUrl : '';
    if (art && art !== this.sampledArtworkUrl) {
      this.sampledArtworkUrl = art;
      this.extractArtworkPalette(art);
    } else if (!art && this.sampledArtworkUrl) {
      this.sampledArtworkUrl = '';
      this.musicTargetPrimary = [139, 92, 246];
      this.musicTargetSecondary = [56, 189, 248];
    }
    this.postHtmlState();
  }

  apply(ctxState: InteractiveRenderContext | null): void {
    this.state = ctxState;
    if (!this.canvas || !this.htmlHost) return;

    if (!ctxState) {
      this.stopLoop();
      this.canvas.style.display = 'none';
      this.htmlHost.style.display = 'none';
      this.htmlHost.classList.remove('interactive-direct');
      this.teardownHtmlIframe();
      return;
    }

    this.lastInteractionTs = Date.now();
    if (ctxState.mode === 'ia_html') {
      this.stopLoop();
      this.canvas.style.display = 'none';
      this.htmlHost.style.display = 'block';
      this.htmlHost.classList.toggle('interactive-direct', ctxState.fullscreenStage);
      this.ensureHtmlIframe(ctxState);
      this.postHtmlState();
      return;
    }

    // Canvas mode
    this.teardownHtmlIframe();
    this.htmlHost.style.display = 'none';
    this.htmlHost.classList.remove('interactive-direct');
    this.canvas.style.display = 'block';
    this.resizeCanvas();
    this.ensureSceneSeeds(ctxState.mode);
    if (!this.paused) {
      this.startLoop();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stopLoop();
    } else if (this.state && this.state.mode !== 'ia_html') {
      this.lastInteractionTs = Date.now();
      this.startLoop();
    }
    this.postHtmlState();
  }

  setFullscreenStage(active: boolean): void {
    if (!this.state) return;
    this.state = { ...this.state, fullscreenStage: active };
    if (this.htmlHost && this.state.mode === 'ia_html') {
      this.htmlHost.classList.toggle('interactive-direct', active);
    }
    this.lastInteractionTs = Date.now();
  }

  isActive(): boolean {
    return Boolean(this.state);
  }

  isRunningLoop(): boolean {
    return this.rafId !== null;
  }

  destroy(): void {
    this.stopLoop();
    this.teardownHtmlIframe();
    if (this.listenersBound) {
      window.removeEventListener('resize', this.onResizeBound);
      window.removeEventListener('pointerdown', this.onPointerDownBound);
      window.removeEventListener('pointermove', this.onPointerMoveBound);
      window.removeEventListener('pointerup', this.onPointerUpBound);
      window.removeEventListener('pointercancel', this.onPointerUpBound);
      this.listenersBound = false;
    }
  }

  private bindListeners(): void {
    if (this.listenersBound) return;
    this.listenersBound = true;
    window.addEventListener('resize', this.onResizeBound, { passive: true });
    window.addEventListener('pointerdown', this.onPointerDownBound, { passive: true });
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    window.addEventListener('pointerup', this.onPointerUpBound, { passive: true });
    window.addEventListener('pointercancel', this.onPointerUpBound, { passive: true });
  }

  private resizeCanvas(): void {
    if (!this.canvas || !this.ctx) return;
    this.width = Math.max(320, window.innerWidth || 1280);
    this.height = Math.max(240, window.innerHeight || 720);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.fogCanvas) {
      this.fogInitialized = false;
    }
  }

  private isInteractiveUiTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    // 在壁纸设置弹窗、关于弹窗、音乐网页壳层上不响应底层拖拽旋转
    if (target.closest('.cos-modal-backdrop, .cos-web-shell-overlay, .pf-controls-bar, .pf-media-card, .pf-ia-dock')) {
      return true;
    }
    if (!this.state?.fullscreenStage && target.closest('button, a, input, select, textarea, .bento-card, .cos-dock')) {
      return true;
    }
    return false;
  }

  private handlePointerDown(ev: PointerEvent): void {
    if (!this.state || this.paused || this.state.mode === 'ia_html') return;
    if (this.isInteractiveUiTarget(ev.target)) return;

    this.lastInteractionTs = Date.now();
    this.pointerDown = true;
    this.pointerX = ev.clientX;
    this.pointerY = ev.clientY;
    this.lastPointerX = ev.clientX;
    this.lastPointerY = ev.clientY;
    this.dragStartX = ev.clientX;
    this.dragStartY = ev.clientY;
    this.dragMoved = false;

    const now = Date.now();
    const isDoubleTap = now - this.lastTapTs < 340;
    this.lastTapTs = now;

    if (this.state.mode === 'ia_fluid') {
      this.spawnRipple(ev.clientX, ev.clientY, isDoubleTap ? 260 : 170, 195 + Math.random() * 90);
      this.burstFluidParticles(ev.clientX, ev.clientY, isDoubleTap ? 24 : 12);
    } else if (this.state.mode === 'ia_weather') {
      this.wipeFogAt(ev.clientX, ev.clientY, 58);
      this.scatterRainAround(ev.clientX, ev.clientY, 95);
    } else if (this.state.mode === 'ia_music') {
      this.spawnRipple(ev.clientX, ev.clientY, 240, 255);
      this.musicEnergy = Math.min(1.25, this.musicEnergy + 0.45);
    }
  }

  private handlePointerMove(ev: PointerEvent): void {
    if (!this.state || this.paused || this.state.mode === 'ia_html') return;
    if (ev.target instanceof HTMLElement && ev.target.closest('.cos-modal-backdrop, .cos-web-shell-overlay')) return;

    const dx = ev.clientX - this.lastPointerX;
    const dy = ev.clientY - this.lastPointerY;
    this.pointerVx = dx;
    this.pointerVy = dy;
    this.lastPointerX = ev.clientX;
    this.lastPointerY = ev.clientY;
    this.pointerX = ev.clientX;
    this.pointerY = ev.clientY;

    if (this.pointerDown && Math.hypot(ev.clientX - this.dragStartX, ev.clientY - this.dragStartY) > 10) {
      this.dragMoved = true;
    }

    const activeDrag = this.pointerDown || ev.pointerType === 'mouse';
    if (!activeDrag) return;
    this.lastInteractionTs = Date.now();

    if (this.state.mode === 'ia_fluid') {
      if (Math.hypot(dx, dy) > 2) {
        this.burstFluidParticles(ev.clientX, ev.clientY, this.pointerDown ? 3 : 1);
      }
      if (this.pointerDown && Math.random() < 0.22) {
        this.spawnRipple(ev.clientX, ev.clientY, 120, 190 + (ev.clientX / Math.max(1, this.width)) * 100);
      }
    } else if (this.state.mode === 'ia_weather') {
      if (this.pointerDown) {
        this.wipeFogAt(ev.clientX, ev.clientY, 52);
        this.scatterRainAround(ev.clientX, ev.clientY, 80);
      }
    } else if (this.state.mode === 'ia_car') {
      if (this.pointerDown) {
        this.carYaw += dx * 0.0085;
        this.carPitch = Math.max(0.1, Math.min(0.62, this.carPitch + dy * 0.0045));
        this.carYawVel = dx * 0.0045;
      }
    }
  }

  private handlePointerUp(): void {
    if (!this.pointerDown) return;
    const wasTap = !this.dragMoved;
    this.pointerDown = false;
    if (wasTap && this.state?.mode === 'ia_car') {
      // 点击车模中心区域切换车灯
      const cx = this.width * (this.state.fullscreenStage ? 0.54 : 0.56);
      const cy = this.height * 0.56;
      if (Math.hypot(this.dragStartX - cx, this.dragStartY - cy) < Math.min(this.width, this.height) * 0.36) {
        this.updateOptions({ carLights: !this.options.carLights });
      }
    }
  }

  private ensureSceneSeeds(mode: InteractiveWallpaperId): void {
    if (mode === 'ia_fluid' && this.fluidParticles.length === 0) {
      for (let i = 0; i < 84; i++) {
        this.fluidParticles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          vx: (Math.random() - 0.5) * 0.55,
          vy: (Math.random() - 0.5) * 0.45,
          size: 1.4 + Math.random() * 2.8,
          hue: 185 + Math.random() * 115,
          alpha: 0.32 + Math.random() * 0.56
        });
      }
    }
    if (mode === 'ia_weather') {
      if (this.rainDrops.length === 0) {
        for (let i = 0; i < 68; i++) {
          this.rainDrops.push({
            x: Math.random() * this.width,
            y: Math.random() * this.height,
            vy: 1.6 + Math.random() * 4.4,
            len: 10 + Math.random() * 26,
            r: 1.5 + Math.random() * 2.8,
            alpha: 0.34 + Math.random() * 0.52
          });
        }
      }
      if (this.snowFlakes.length === 0) {
        for (let i = 0; i < 92; i++) {
          const depth = 0.35 + Math.random() * 0.85;
          this.snowFlakes.push({
            x: Math.random() * this.width,
            y: Math.random() * this.height,
            vx: (Math.random() - 0.5) * 0.6,
            vy: 0.6 + depth * 1.4,
            r: 1.2 + depth * 2.6,
            depth,
            phase: Math.random() * Math.PI * 2
          });
        }
      }
    }
  }

  private spawnRipple(x: number, y: number, maxR: number, hue: number): void {
    this.ripples.push({ x, y, r: 10, maxR, alpha: 0.72, hue });
    if (this.ripples.length > 16) this.ripples.shift();
  }

  private burstFluidParticles(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.0 + Math.random() * 3.4;
      this.fluidParticles.push({
        x,
        y,
        vx: Math.cos(ang) * spd + this.pointerVx * 0.08,
        vy: Math.sin(ang) * spd + this.pointerVy * 0.08,
        size: 1.8 + Math.random() * 3.2,
        hue: 185 + Math.random() * 110,
        alpha: 0.88
      });
    }
    while (this.fluidParticles.length > 140) {
      this.fluidParticles.shift();
    }
  }

  private ensureFogCanvas(): void {
    if (!this.fogCanvas) {
      this.fogCanvas = document.createElement('canvas');
      this.fogCtx = this.fogCanvas.getContext('2d');
    }
    const targetW = Math.max(160, Math.floor(this.width * 0.35));
    const targetH = Math.max(90, Math.floor(this.height * 0.35));
    if (this.fogCanvas.width !== targetW || this.fogCanvas.height !== targetH || !this.fogInitialized) {
      this.fogCanvas.width = targetW;
      this.fogCanvas.height = targetH;
      if (this.fogCtx) {
        this.fogCtx.globalCompositeOperation = 'source-over';
        this.fogCtx.clearRect(0, 0, targetW, targetH);
        this.fogCtx.fillStyle = 'rgba(216, 232, 250, 0.32)';
        this.fogCtx.fillRect(0, 0, targetW, targetH);
      }
      this.fogInitialized = true;
    }
  }

  private wipeFogAt(clientX: number, clientY: number, radiusPx: number): void {
    this.ensureFogCanvas();
    if (!this.fogCanvas || !this.fogCtx) return;
    const sx = (clientX / Math.max(1, this.width)) * this.fogCanvas.width;
    const sy = (clientY / Math.max(1, this.height)) * this.fogCanvas.height;
    const sr = Math.max(8, (radiusPx / Math.max(1, this.width)) * this.fogCanvas.width);
    const g = this.fogCtx.createRadialGradient(sx, sy, sr * 0.15, sx, sy, sr);
    g.addColorStop(0, 'rgba(0,0,0,0.92)');
    g.addColorStop(0.65, 'rgba(0,0,0,0.48)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    this.fogCtx.save();
    this.fogCtx.globalCompositeOperation = 'destination-out';
    this.fogCtx.fillStyle = g;
    this.fogCtx.beginPath();
    this.fogCtx.arc(sx, sy, sr, 0, Math.PI * 2);
    this.fogCtx.fill();
    this.fogCtx.restore();
  }

  private scatterRainAround(x: number, y: number, radius: number): void {
    for (const d of this.rainDrops) {
      const dx = d.x - x;
      const dy = d.y - y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1 && dist < radius) {
        d.x += (dx / dist) * 14;
        d.y += (dy / dist) * 8;
        d.vy = Math.min(7.5, d.vy + 1.4);
      }
    }
  }

  private extractArtworkPalette(url: string): void {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const sample = document.createElement('canvas');
          sample.width = 16;
          sample.height = 16;
          const sctx = sample.getContext('2d');
          if (!sctx) return;
          sctx.drawImage(img, 0, 0, 16, 16);
          const data = sctx.getImageData(0, 0, 16, 16).data;
          let r1 = 0, g1 = 0, b1 = 0, c1 = 0;
          let r2 = 0, g2 = 0, b2 = 0, c2 = 0;
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            const sat = Math.max(r, g, b) - Math.min(r, g, b);
            if (sat < 18) continue;
            if (i < data.length / 2) {
              r1 += r; g1 += g; b1 += b; c1++;
            } else {
              r2 += r; g2 += g; b2 += b; c2++;
            }
          }
          if (c1 > 0) {
            this.musicTargetPrimary = [
              Math.min(255, Math.round((r1 / c1) * 1.15)),
              Math.min(255, Math.round((g1 / c1) * 1.15)),
              Math.min(255, Math.round((b1 / c1) * 1.15))
            ];
          }
          if (c2 > 0) {
            this.musicTargetSecondary = [
              Math.min(255, Math.round((r2 / c2) * 1.15)),
              Math.min(255, Math.round((g2 / c2) * 1.15)),
              Math.min(255, Math.round((b2 / c2) * 1.15))
            ];
          }
        } catch { /* ignore tainted canvas */ }
      };
      img.src = url;
    } catch { /* ignore */ }
  }

  private ensureHtmlIframe(ctxState: InteractiveRenderContext): void {
    if (!this.htmlHost) return;
    const key = ctxState.htmlConfigured ? `hosted:${ctxState.htmlVersion}` : 'builtin:demo';
    if (this.htmlIframe && this.loadedHtmlKey === key) return;

    this.teardownHtmlIframe();
    const iframe = document.createElement('iframe');
    iframe.className = 'cos-wallpaper-html-frame';
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.setAttribute('title', '自定义 HTML 交互壁纸');
    if (ctxState.htmlConfigured) {
      iframe.src = appendPinQuery(`/wp-html/index.html?v=${ctxState.htmlVersion || 1}`);
    } else {
      iframe.srcdoc = DEFAULT_HTML_WALLPAPER_SRCDOC;
    }
    iframe.addEventListener('load', () => this.postHtmlState());
    this.htmlHost.appendChild(iframe);
    this.htmlIframe = iframe;
    this.loadedHtmlKey = key;
  }

  private teardownHtmlIframe(): void {
    if (this.htmlIframe) {
      this.htmlIframe.remove();
      this.htmlIframe = null;
      this.loadedHtmlKey = '';
    }
  }

  private postHtmlState(): void {
    if (!this.htmlIframe?.contentWindow || !this.state) return;
    try {
      this.htmlIframe.contentWindow.postMessage(
        {
          type: 'jycast:state',
          theme: this.state.theme,
          paused: this.paused,
          burnInGuard: this.state.burnInGuard,
          playing: Boolean(this.nowPlaying?.active && this.nowPlaying.playing),
          title: this.nowPlaying?.title || '',
          artist: this.nowPlaying?.artist || ''
        },
        '*'
      );
    } catch { /* ignore */ }
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    this.lastFrameTs = performance.now();
    const tick = (now: number) => {
      if (!this.state || this.paused || this.state.mode === 'ia_html') {
        this.rafId = null;
        return;
      }
      this.rafId = window.requestAnimationFrame(tick);

      const idleMs = Date.now() - this.lastInteractionTs;
      const targetFps = computeTargetFps(idleMs, this.state.burnInGuard, this.paused);
      if (targetFps <= 0) return;

      const minInterval = 1000 / targetFps;
      const dtMs = now - this.lastFrameTs;
      if (dtMs < minInterval - 1) return;

      this.lastFrameTs = now;
      const dt = Math.min(0.08, Math.max(0.008, dtMs / 1000));
      this.animTime += dt;
      this.renderFrame(dt, this.state);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private renderFrame(dt: number, st: InteractiveRenderContext): void {
    const ctx = this.ctx;
    if (!ctx) return;
    switch (st.mode) {
      case 'ia_fluid':
        this.renderFluidAurora(ctx, dt, st);
        break;
      case 'ia_weather':
        this.renderWeatherGlass(ctx, dt, st);
        break;
      case 'ia_music':
        this.renderMusicReactive(ctx, dt, st);
        break;
      case 'ia_car':
        this.renderCarShowcase(ctx, dt, st);
        break;
      default:
        break;
    }
  }

  // ==================== 1. 流体极光粒子 ====================
  private renderFluidAurora(ctx: CanvasRenderingContext2D, dt: number, st: InteractiveRenderContext): void {
    const w = this.width;
    const h = this.height;
    const isLight = st.theme === 'light';
    const isAmoled = st.theme === 'amoled';

    const bg = ctx.createLinearGradient(0, 0, w, h);
    if (isLight) {
      bg.addColorStop(0, '#eef5ff');
      bg.addColorStop(0.52, '#e6eeff');
      bg.addColorStop(1, '#ecf8ff');
    } else if (isAmoled) {
      bg.addColorStop(0, '#000000');
      bg.addColorStop(0.55, '#040510');
      bg.addColorStop(1, '#000000');
    } else {
      bg.addColorStop(0, '#040916');
      bg.addColorStop(0.52, '#0c1028');
      bg.addColorStop(1, '#050d1e');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 3 层丝绸极光波带
    const bands = isLight
      ? [
          { yRatio: 0.32, amp: 58, freq: 0.0022, speed: 0.65, c1: 'rgba(56,189,248,0.28)', c2: 'rgba(139,92,246,0.06)' },
          { yRatio: 0.56, amp: 72, freq: 0.0017, speed: -0.48, c1: 'rgba(139,92,246,0.26)', c2: 'rgba(14,165,233,0.05)' },
          { yRatio: 0.74, amp: 48, freq: 0.0026, speed: 0.52, c1: 'rgba(16,185,129,0.20)', c2: 'rgba(56,189,248,0.04)' }
        ]
      : [
          { yRatio: 0.30, amp: 66, freq: 0.0021, speed: 0.65, c1: 'rgba(56,189,248,0.34)', c2: 'rgba(124,58,237,0.03)' },
          { yRatio: 0.54, amp: 82, freq: 0.0016, speed: -0.45, c1: 'rgba(139,92,246,0.38)', c2: 'rgba(16,185,129,0.03)' },
          { yRatio: 0.76, amp: 54, freq: 0.0025, speed: 0.54, c1: 'rgba(16,185,129,0.28)', c2: 'rgba(56,189,248,0.02)' }
        ];

    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
    for (let b = 0; b < bands.length; b++) {
      const band = bands[b];
      const baseY = h * band.yRatio;
      const g = ctx.createLinearGradient(0, baseY - 150, 0, baseY + 190);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.45, band.c1);
      g.addColorStop(1, band.c2);

      ctx.beginPath();
      ctx.moveTo(0, h);
      const step = Math.max(24, Math.floor(w / 44));
      for (let x = 0; x <= w + step; x += step) {
        const pull = this.pointerDown ? Math.exp(-Math.abs(x - this.pointerX) / 280) * (this.pointerY - baseY) * 0.28 : 0;
        const y =
          baseY +
          Math.sin(x * band.freq + this.animTime * band.speed + b * 1.4) * band.amp +
          Math.cos(x * band.freq * 0.6 - this.animTime * 0.4) * (band.amp * 0.45) +
          pull;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
    }

    // 触控光晕跟随
    if (Date.now() - this.lastInteractionTs < 6000) {
      const fade = Math.max(0, 1 - (Date.now() - this.lastInteractionTs) / 6000);
      const rg = ctx.createRadialGradient(this.pointerX, this.pointerY, 6, this.pointerX, this.pointerY, 240);
      rg.addColorStop(0, isLight ? `rgba(99,102,241,${(0.26 * fade).toFixed(2)})` : `rgba(125,211,252,${(0.32 * fade).toFixed(2)})`);
      rg.addColorStop(0.55, isLight ? `rgba(56,189,248,${(0.12 * fade).toFixed(2)})` : `rgba(139,92,246,${(0.16 * fade).toFixed(2)})`);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(this.pointerX, this.pointerY, 240, 0, Math.PI * 2);
      ctx.fill();
    }

    // 引力星尘粒子
    const speedScale = dt * 60;
    for (let i = this.fluidParticles.length - 1; i >= 0; i--) {
      const p = this.fluidParticles[i];
      if (this.pointerDown) {
        const dx = this.pointerX - p.x;
        const dy = this.pointerY - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14 && dist < 340) {
          p.vx += (dx / dist) * 0.12 * speedScale;
          p.vy += (dy / dist) * 0.12 * speedScale;
        }
      }
      p.vx *= 0.985;
      p.vy *= 0.985;
      p.x += p.vx * speedScale;
      p.y += p.vy * speedScale;

      if (p.x < -10) p.x = w + 10;
      if (p.x > w + 10) p.x = -10;
      if (p.y < -10) p.y = h + 10;
      if (p.y > h + 10) p.y = -10;

      ctx.fillStyle = isLight
        ? `hsla(${p.hue}, 78%, 52%, ${(p.alpha * 0.72).toFixed(2)})`
        : `hsla(${p.hue}, 92%, 74%, ${p.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 扩散水波纹
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(0.24, dt * 4.5) + 1.4;
      rp.alpha *= Math.pow(0.92, speedScale);
      if (rp.alpha < 0.02 || rp.r >= rp.maxR) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = isLight
        ? `hsla(${rp.hue}, 82%, 50%, ${(rp.alpha * 0.65).toFixed(2)})`
        : `hsla(${rp.hue}, 94%, 76%, ${rp.alpha.toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==================== 2. 昼夜天气交互窗景 ====================
  private renderWeatherGlass(ctx: CanvasRenderingContext2D, dt: number, st: InteractiveRenderContext): void {
    const w = this.width;
    const h = this.height;
    const hour = new Date().getHours();
    const phase = resolveDayPhase(hour);
    const weather = resolveEffectiveWeather(this.options.weatherMode, hour);
    const isLight = st.theme === 'light';

    // 昼夜天空底色
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    if (weather === 'aurora') {
      sky.addColorStop(0, '#020812');
      sky.addColorStop(0.55, '#071d2c');
      sky.addColorStop(1, '#040a16');
    } else if (isLight || phase === 'day') {
      sky.addColorStop(0, weather === 'rain' ? '#6d88a8' : '#7cb8f7');
      sky.addColorStop(0.58, weather === 'rain' ? '#9cb3cc' : '#c6e2ff');
      sky.addColorStop(1, weather === 'rain' ? '#bfd0e2' : '#eaf4ff');
    } else if (phase === 'dawn') {
      sky.addColorStop(0, '#141d3a');
      sky.addColorStop(0.55, '#4b3869');
      sky.addColorStop(1, '#e8986b');
    } else if (phase === 'sunset') {
      sky.addColorStop(0, '#131632');
      sky.addColorStop(0.52, '#5a2b52');
      sky.addColorStop(1, '#d97742');
    } else {
      sky.addColorStop(0, '#030816');
      sky.addColorStop(0.58, '#0c1c36');
      sky.addColorStop(1, '#071122');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 远山剪影（带轻微触控视差）
    const parX = ((this.pointerX / Math.max(1, w)) - 0.5) * 28;
    const drawRidge = (baseY: number, amp: number, seed: number, color: string) => {
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 40; x += 40) {
        const y =
          baseY +
          Math.sin((x + parX) * 0.0028 + seed) * amp +
          Math.cos((x + parX) * 0.0062 - seed * 1.3) * (amp * 0.42);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };
    drawRidge(h * 0.72, 42, 1.2, isLight ? 'rgba(90,120,160,0.22)' : 'rgba(6,16,32,0.52)');
    drawRidge(h * 0.82, 34, 3.1, isLight ? 'rgba(62,92,132,0.28)' : 'rgba(3,9,20,0.74)');

    const speedScale = dt * 60;

    if (weather === 'aurora') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 2; k++) {
        const y0 = h * (0.24 + k * 0.16);
        const ag = ctx.createLinearGradient(0, y0 - 120, 0, y0 + 180);
        ag.addColorStop(0, 'rgba(0,0,0,0)');
        ag.addColorStop(0.45, k === 0 ? 'rgba(16,185,129,0.42)' : 'rgba(56,189,248,0.34)');
        ag.addColorStop(1, 'rgba(139,92,246,0.02)');
        ctx.beginPath();
        ctx.moveTo(0, y0 + 220);
        for (let x = 0; x <= w + 30; x += 30) {
          const bend = Math.exp(-Math.abs(x - this.pointerX) / 260) * ((this.pointerY / h) - 0.5) * 60;
          const y = y0 + Math.sin(x * 0.0032 + this.animTime * (0.7 + k * 0.2)) * 52 + bend;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, y0 + 220);
        ctx.closePath();
        ctx.fillStyle = ag;
        ctx.fill();
      }
      ctx.restore();
    } else if (weather === 'rain') {
      // 玻璃水雾层缓慢回雾 + 手指擦开轨迹
      this.ensureFogCanvas();
      if (this.fogCanvas && this.fogCtx) {
        this.fogCtx.globalCompositeOperation = 'source-over';
        this.fogCtx.fillStyle = `rgba(218, 234, 252, ${(0.0045 * speedScale).toFixed(4)})`;
        this.fogCtx.fillRect(0, 0, this.fogCanvas.width, this.fogCanvas.height);
        ctx.drawImage(this.fogCanvas, 0, 0, w, h);
      }

      // 窗面滑落雨滴
      ctx.save();
      for (const d of this.rainDrops) {
        d.y += d.vy * speedScale;
        d.x += Math.sin(this.animTime * 1.4 + d.r) * 0.25 * speedScale;
        if (d.y > h + 30) {
          d.y = -20 - Math.random() * 80;
          d.x = Math.random() * w;
          d.vy = 1.6 + Math.random() * 4.4;
        }
        // 雨滴轨迹
        ctx.strokeStyle = `rgba(226, 240, 255, ${(d.alpha * 0.45).toFixed(2)})`;
        ctx.lineWidth = d.r * 0.65;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y - d.len);
        ctx.lineTo(d.x, d.y);
        ctx.stroke();

        // 晶莹水珠高光
        ctx.fillStyle = `rgba(240, 249, 255, ${d.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (weather === 'snow') {
      const wind = this.pointerDown ? Math.max(-4, Math.min(4, this.pointerVx * 0.14)) : Math.sin(this.animTime * 0.4) * 0.45;
      ctx.save();
      for (const s of this.snowFlakes) {
        s.x += (s.vx + wind * s.depth + Math.sin(this.animTime * 1.2 + s.phase) * 0.4) * speedScale;
        s.y += s.vy * speedScale;
        if (s.y > h + 12) {
          s.y = -12;
          s.x = Math.random() * w;
        }
        if (s.x < -12) s.x = w + 12;
        if (s.x > w + 12) s.x = -12;
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.36 + s.depth * 0.54).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else {
      // clear：柔和日光/月光晕 + 星点
      const orbX = w * 0.78 + parX * 0.6;
      const orbY = h * 0.24;
      const og = ctx.createRadialGradient(orbX, orbY, 12, orbX, orbY, 240);
      og.addColorStop(0, isLight || phase === 'day' ? 'rgba(255,250,224,0.88)' : 'rgba(219,234,254,0.68)');
      og.addColorStop(0.35, isLight || phase === 'day' ? 'rgba(253,224,71,0.28)' : 'rgba(125,211,252,0.20)');
      og.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(orbX, orbY, 240, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // ==================== 3. 音乐律动光环 ====================
  private renderMusicReactive(ctx: CanvasRenderingContext2D, dt: number, st: InteractiveRenderContext): void {
    const w = this.width;
    const h = this.height;
    const isLight = st.theme === 'light';
    const playing = Boolean(this.nowPlaying?.active && this.nowPlaying.playing);

    // 平滑插值封面主色
    const lerp = Math.min(1, dt * 2.5);
    for (let i = 0; i < 3; i++) {
      this.musicPrimary[i] += (this.musicTargetPrimary[i] - this.musicPrimary[i]) * lerp;
      this.musicSecondary[i] += (this.musicTargetSecondary[i] - this.musicSecondary[i]) * lerp;
    }
    const targetEnergy = playing ? 0.88 : this.nowPlaying?.active ? 0.34 : 0.18;
    this.musicEnergy += (targetEnergy - this.musicEnergy) * Math.min(1, dt * 3.2);

    const [r1, g1, b1] = this.musicPrimary.map((n) => Math.round(n));
    const [r2, g2, b2] = this.musicSecondary.map((n) => Math.round(n));

    ctx.fillStyle = isLight ? '#eef4ff' : st.theme === 'amoled' ? '#000000' : '#050814';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const beat = playing
      ? 0.5 + 0.5 * Math.sin(this.animTime * 4.4) * Math.cos(this.animTime * 1.7)
      : 0.25 + 0.2 * Math.sin(this.animTime * 1.2);
    const pulseR = Math.min(w, h) * (0.28 + this.musicEnergy * 0.16 + beat * 0.05 * this.musicEnergy);

    // 双主色氛围光场
    const bgGlow = ctx.createRadialGradient(cx - w * 0.12, cy - h * 0.08, 20, cx, cy, Math.max(w, h) * 0.65);
    bgGlow.addColorStop(0, `rgba(${r1},${g1},${b1},${(isLight ? 0.32 : 0.44) * this.musicEnergy})`);
    bgGlow.addColorStop(0.45, `rgba(${r2},${g2},${b2},${(isLight ? 0.18 : 0.26) * this.musicEnergy})`);
    bgGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, w, h);

    // 极坐标 40 段律动声波环
    ctx.save();
    ctx.translate(cx, cy);
    const bars = 40;
    const baseR = pulseR * 0.72;
    for (let i = 0; i < bars; i++) {
      const ang = (i / bars) * Math.PI * 2 + this.animTime * (playing ? 0.24 : 0.06);
      const wave =
        Math.abs(Math.sin(i * 0.55 + this.animTime * (playing ? 5.2 : 1.1))) *
        (0.55 + 0.45 * Math.cos(i * 0.3 - this.animTime * 2.4));
      const len = (10 + wave * 68) * this.musicEnergy;
      const x1 = Math.cos(ang) * baseR;
      const y1 = Math.sin(ang) * baseR;
      const x2 = Math.cos(ang) * (baseR + len);
      const y2 = Math.sin(ang) * (baseR + len);
      const mix = i % 2 === 0;
      ctx.strokeStyle = mix
        ? `rgba(${r1},${g1},${b1},${(0.42 + wave * 0.48).toFixed(2)})`
        : `rgba(${r2},${g2},${b2},${(0.42 + wave * 0.48).toFixed(2)})`;
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // 同心玻璃内环
    ctx.strokeStyle = isLight ? `rgba(${r1},${g1},${b1},0.35)` : `rgba(255,255,255,0.22)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, baseR - 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 触控激发的声波涟漪
    const speedScale = dt * 60;
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += (rp.maxR - rp.r) * Math.min(0.22, dt * 4.2) + 2;
      rp.alpha *= Math.pow(0.93, speedScale);
      if (rp.alpha < 0.02) {
        this.ripples.splice(i, 1);
        continue;
      }
      ctx.strokeStyle = `rgba(${r1},${g1},${b1},${rp.alpha.toFixed(2)})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ==================== 4. 360° 极速车模展厅 ====================
  private renderCarShowcase(ctx: CanvasRenderingContext2D, dt: number, st: InteractiveRenderContext): void {
    const w = this.width;
    const h = this.height;
    const isLight = st.theme === 'light';
    const paint = CAR_COLOR_OPTIONS.find((c) => c.id === this.options.carColor) || CAR_COLOR_OPTIONS[0];
    const [gr, gg, gb] = paint.glowRgb;

    // 惯性阻尼旋转
    if (!this.pointerDown) {
      this.carYaw += this.carYawVel * dt * 60;
      const idleDrift = st.burnInGuard ? 0.0014 : 0.0028;
      this.carYawVel += (idleDrift - this.carYawVel) * Math.min(1, dt * 2.4);
    }
    this.carWheelRot += dt * (this.options.carWindTunnel ? 10.5 : 1.8);
    this.carFlash *= Math.pow(0.86, dt * 60);

    // 展厅背景渐变
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    if (isLight) {
      bg.addColorStop(0, '#dde9fb');
      bg.addColorStop(0.62, '#eef4ff');
      bg.addColorStop(1, '#d3e1f7');
    } else if (st.theme === 'amoled') {
      bg.addColorStop(0, '#000000');
      bg.addColorStop(0.68, '#050814');
      bg.addColorStop(1, '#000000');
    } else {
      bg.addColorStop(0, '#040814');
      bg.addColorStop(0.62, '#0c152a');
      bg.addColorStop(1, '#03060f');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * (st.fullscreenStage ? 0.54 : 0.55);
    const cy = h * 0.57;
    const scale = Math.min(w, h) * (st.fullscreenStage ? 0.25 : 0.21);
    const cosY = Math.cos(this.carYaw);
    const sinY = Math.sin(this.carYaw);
    const cosP = Math.cos(this.carPitch);
    const sinP = Math.sin(this.carPitch);

    const project = (v: Vec3): { x: number; y: number; depth: number } => {
      const rx = v.x * cosY - v.z * sinY;
      const rz = v.x * sinY + v.z * cosY;
      // 相机从上方俯视展台：越靠近镜头 (rz < 0) 屏幕 Y 越靠下，越远 (rz > 0) 越靠上
      const ry = v.y * cosP + rz * sinP;
      const fz = -v.y * sinP + rz * cosP + 6.4;
      const persp = 4.6 / Math.max(1.8, fz);
      return {
        x: cx + rx * scale * persp,
        y: cy - ry * scale * persp,
        depth: fz
      };
    };

    // 展厅圆形光环地台
    ctx.save();
    for (let ring = 1; ring <= 3; ring++) {
      const rRad = 1.65 + ring * 0.58;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const a = (i / 48) * Math.PI * 2;
        const p = project({ x: Math.cos(a) * rRad, y: -0.46, z: Math.sin(a) * rRad });
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.closePath();
      ctx.strokeStyle = `rgba(${gr},${gg},${gb},${(0.42 - ring * 0.1).toFixed(2)})`;
      ctx.lineWidth = ring === 1 ? 2.4 : 1.2;
      ctx.stroke();
    }

    // 展台底部柔光倒影
    const floorGlow = ctx.createRadialGradient(cx, cy + scale * 0.26, 12, cx, cy + scale * 0.26, scale * 1.9);
    floorGlow.addColorStop(0, `rgba(${gr},${gg},${gb},${(0.32 + this.carFlash * 0.25).toFixed(2)})`);
    floorGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = floorGlow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + scale * 0.28, scale * 1.9, scale * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();

    // 流线型 GT 轿跑 3D 切面几何（车长沿 X 轴：车头 +2.15，车尾 -2.15）
    const L = 2.15;
    const W = 0.94;
    const Wc = 0.72;
    const quads: Quad3D[] = [
      // 引擎盖与车头斜面
      {
        pts: [
          { x: L, y: -0.02, z: -W * 0.86 },
          { x: L, y: -0.02, z: W * 0.86 },
          { x: 0.72, y: 0.22, z: W * 0.92 },
          { x: 0.72, y: 0.22, z: -W * 0.92 }
        ],
        fill: paint.bodyHex,
        stroke: paint.accentHex
      },
      // 前挡风全景玻璃
      {
        pts: [
          { x: 0.72, y: 0.22, z: -Wc },
          { x: 0.72, y: 0.22, z: Wc },
          { x: 0.02, y: 0.62, z: Wc * 0.9 },
          { x: 0.02, y: 0.62, z: -Wc * 0.9 }
        ],
        fill: 'rgba(12, 24, 48, 0.88)',
        stroke: 'rgba(186, 230, 253, 0.65)'
      },
      // 溜背天幕车顶
      {
        pts: [
          { x: 0.02, y: 0.62, z: -Wc * 0.9 },
          { x: 0.02, y: 0.62, z: Wc * 0.9 },
          { x: -1.12, y: 0.46, z: Wc * 0.84 },
          { x: -1.12, y: 0.46, z: -Wc * 0.84 }
        ],
        fill: 'rgba(15, 28, 52, 0.92)',
        stroke: paint.accentHex
      },
      // 尾部溜背与电动尾翼
      {
        pts: [
          { x: -1.12, y: 0.46, z: -Wc * 0.84 },
          { x: -1.12, y: 0.46, z: Wc * 0.84 },
          { x: -L, y: 0.20, z: W * 0.86 },
          { x: -L, y: 0.20, z: -W * 0.86 }
        ],
        fill: paint.bodyHex,
        stroke: paint.accentHex
      },
      // 左侧车身腰线
      {
        pts: [
          { x: L, y: -0.02, z: W * 0.86 },
          { x: 0.72, y: 0.22, z: W * 0.92 },
          { x: -L, y: 0.20, z: W * 0.86 },
          { x: -L, y: -0.26, z: W * 0.88 },
          { x: L, y: -0.26, z: W * 0.86 }
        ],
        fill: paint.bodyHex,
        stroke: paint.accentHex
      },
      // 右侧车身腰线
      {
        pts: [
          { x: L, y: -0.02, z: -W * 0.86 },
          { x: 0.72, y: 0.22, z: -W * 0.92 },
          { x: -L, y: 0.20, z: -W * 0.86 },
          { x: -L, y: -0.26, z: -W * 0.88 },
          { x: L, y: -0.26, z: -W * 0.86 }
        ],
        fill: paint.bodyHex,
        stroke: paint.accentHex
      },
      // 车头前脸 + 贯穿日行灯
      {
        pts: [
          { x: L, y: -0.02, z: -W * 0.86 },
          { x: L, y: -0.02, z: W * 0.86 },
          { x: L * 0.96, y: -0.28, z: W * 0.82 },
          { x: L * 0.96, y: -0.28, z: -W * 0.82 }
        ],
        fill: '#0b1224',
        stroke: this.options.carLights ? '#e0f2fe' : '#475569'
      },
      // 车尾扩散器 + 贯穿尾灯
      {
        pts: [
          { x: -L, y: 0.20, z: -W * 0.86 },
          { x: -L, y: 0.20, z: W * 0.86 },
          { x: -L * 0.96, y: -0.26, z: W * 0.82 },
          { x: -L * 0.96, y: -0.26, z: -W * 0.82 }
        ],
        fill: '#0b1224',
        stroke: this.options.carLights ? '#fb7185' : '#475569'
      }
    ];

    // 统一深度排序绘制队列（车身切面 + 3D 透视车轮严格按 Z 深度从远到近绘制，杜绝远侧车轮穿透车身）
    const drawQueue: Array<{ depth: number; draw: () => void }> = [];

    for (const q of quads) {
      const pts2d = q.pts.map(project);
      const avgDepth = pts2d.reduce((acc, p) => acc + p.depth, 0) / pts2d.length;
      drawQueue.push({
        depth: avgDepth,
        draw: () => {
          ctx.beginPath();
          pts2d.forEach((p, idx) => {
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
          ctx.globalAlpha = 0.94;
          ctx.fillStyle = q.fill;
          ctx.fill();
          ctx.globalAlpha = 1;
          if (q.stroke) {
            ctx.strokeStyle = q.stroke;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }
        }
      });
    }

    // 四只 3D 透视投影多辐旋转轮毂（在 X-Y 平面采样 18 边形随视角自然透视压扁，并参与深度遮挡排序）
    const wheelCoords: Array<[number, number]> = [
      [1.26, W * 0.91],
      [1.26, -W * 0.91],
      [-1.24, W * 0.91],
      [-1.24, -W * 0.91]
    ];
    const wheelR = 0.34;
    for (const [wx, wz] of wheelCoords) {
      const center = project({ x: wx, y: -0.24, z: wz });
      const tirePts: Array<{ x: number; y: number }> = [];
      const rimPts: Array<{ x: number; y: number }> = [];
      for (let s = 0; s < 18; s++) {
        const a = (s / 18) * Math.PI * 2;
        tirePts.push(project({ x: wx + Math.cos(a) * wheelR, y: -0.24 + Math.sin(a) * wheelR, z: wz }));
        rimPts.push(project({ x: wx + Math.cos(a) * wheelR * 0.66, y: -0.24 + Math.sin(a) * wheelR * 0.66, z: wz }));
      }
      const spokeTips: Array<{ x: number; y: number }> = [];
      for (let sp = 0; sp < 5; sp++) {
        const a = this.carWheelRot + (sp * Math.PI * 2) / 5;
        spokeTips.push(project({ x: wx + Math.cos(a) * wheelR * 0.64, y: -0.24 + Math.sin(a) * wheelR * 0.64, z: wz }));
      }
      drawQueue.push({
        depth: center.depth - 0.04,
        draw: () => {
          ctx.beginPath();
          tirePts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();
          ctx.fillStyle = '#090d18';
          ctx.fill();
          ctx.strokeStyle = paint.accentHex;
          ctx.lineWidth = 2.0;
          ctx.stroke();

          ctx.beginPath();
          rimPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();
          ctx.strokeStyle = 'rgba(226,232,240,0.45)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.strokeStyle = 'rgba(226,232,240,0.82)';
          ctx.lineWidth = 1.5;
          for (const tip of spokeTips) {
            ctx.beginPath();
            ctx.moveTo(center.x, center.y);
            ctx.lineTo(tip.x, tip.y);
            ctx.stroke();
          }
        }
      });
    }

    drawQueue.sort((a, b) => b.depth - a.depth);
    for (const item of drawQueue) {
      item.draw();
    }

    // 贯穿式前大灯雾束与赤红尾灯
    if (this.options.carLights) {
      ctx.save();
      ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
      const hlL = project({ x: L, y: -0.06, z: W * 0.68 });
      const hlR = project({ x: L, y: -0.06, z: -W * 0.68 });
      const beamL = project({ x: L + 2.3, y: -0.36, z: W * 1.15 });
      const beamR = project({ x: L + 2.3, y: -0.36, z: -W * 1.15 });

      const beamGrad = ctx.createLinearGradient(hlL.x, hlL.y, beamL.x, beamL.y);
      beamGrad.addColorStop(0, 'rgba(224, 242, 254, 0.56)');
      beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(hlL.x, hlL.y);
      ctx.lineTo(hlR.x, hlR.y);
      ctx.lineTo(beamR.x, beamR.y);
      ctx.lineTo(beamL.x, beamL.y);
      ctx.closePath();
      ctx.fill();

      // 车头贯穿 LED 灯带
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(hlL.x, hlL.y);
      ctx.lineTo(hlR.x, hlR.y);
      ctx.stroke();

      // 车尾贯穿赤红尾灯
      const tlL = project({ x: -L, y: 0.14, z: W * 0.74 });
      const tlR = project({ x: -L, y: 0.14, z: -W * 0.74 });
      ctx.strokeStyle = '#ff3b5c';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(tlL.x, tlL.y);
      ctx.lineTo(tlR.x, tlR.y);
      ctx.stroke();
      ctx.restore();
    }

    // 风洞空气动力学流线模式
    if (this.options.carWindTunnel) {
      ctx.save();
      ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
      for (let line = 0; line < 7; line++) {
        const zOff = (line - 3) * 0.28;
        ctx.beginPath();
        for (let s = 0; s <= 18; s++) {
          const u = s / 18;
          const x = L + 1.1 - u * (L * 2 + 2.2);
          const arch = Math.exp(-Math.pow((x + 0.1) / 1.35, 2)) * (0.72 - Math.abs(zOff) * 0.25);
          const flutter = Math.sin(u * 10 - this.animTime * 9 + line) * 0.03;
          const p = project({ x, y: -0.05 + arch + flutter, z: zOff });
          if (s === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.strokeStyle = `rgba(${gr},${gg},${gb},0.55)`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
}

export const interactiveWallpaperManager = new InteractiveWallpaperManager();
