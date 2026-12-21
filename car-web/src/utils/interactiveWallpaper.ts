import type {
  CarStudioLighting,
  InteractiveCarColor,
  InteractiveOverlayId,
  InteractiveWallpaperOptions,
  InteractiveWeatherMode,
  JiyueCarModelId,
  MusicVisualizerPalette,
  MusicVisualizerStyle,
  NowPlayingInfo
} from '../types';
import { appendPinQuery } from './auth';
import { MUSIC_PALETTE_OPTIONS, MUSIC_STYLE_OPTIONS, MusicVisualizerOverlay } from './musicVisualizer';
import { safeLocalStorage } from './storage';
import type { WebTheme } from './theme';
import type { ThreeCarShowcase } from './threeCarShowcase';
import { WebGLEffectRenderer } from './webglEffects';

export { MUSIC_PALETTE_OPTIONS, MUSIC_STYLE_OPTIONS };

export interface InteractiveOverlayPresetMeta {
  id: Exclude<InteractiveOverlayId, 'none'>;
  name: string;
  shortName: string;
  desc: string;
  hint: string;
  badge: string;
  previewCss: string;
  lightPreviewCss: string;
}

export const INTERACTIVE_OVERLAY_IDS: ReadonlySet<Exclude<InteractiveOverlayId, 'none'>> = new Set([
  'weather',
  'fluid',
  'music',
  'car',
  'html'
]);

export const INTERACTIVE_OVERLAY_PRESETS: ReadonlyArray<InteractiveOverlayPresetMeta> = [
  {
    id: 'weather',
    name: '真实雨雾天气',
    shortName: '雨雾天气',
    desc: 'WebGL 折射水珠叠在壁纸之上 · 划屏擦雾透出高清底图',
    hint: '划屏擦雾 · 透出底图',
    badge: 'WebGL 折射',
    previewCss:
      'radial-gradient(circle at 74% 24%, rgba(56,189,248,0.62), transparent 54%), radial-gradient(circle at 26% 74%, rgba(16,185,129,0.48), transparent 58%), linear-gradient(155deg, #061224 0%, #0e273d 60%, #050f1d 100%)',
    lightPreviewCss:
      'radial-gradient(circle at 74% 24%, rgba(56,189,248,0.46), transparent 54%), linear-gradient(155deg, #dbeafe 0%, #e0f2fe 60%, #f0f9ff 100%)'
  },
  {
    id: 'music',
    name: 'RGB 音乐律动',
    shortName: 'RGB 律动',
    desc: '5 套样式自由切换：四周 RGB 灯条 / 48 段 LED 频谱 / 双侧光柱',
    hint: '5 套 RGB 灯效 · 叠加壁纸',
    badge: 'RGB 灯条',
    previewCss:
      'linear-gradient(135deg, rgba(244,63,94,0.72) 0%, rgba(139,92,246,0.74) 48%, rgba(56,189,248,0.76) 100%)',
    lightPreviewCss:
      'linear-gradient(135deg, rgba(244,63,94,0.48) 0%, rgba(139,92,246,0.48) 48%, rgba(56,189,248,0.52) 100%)'
  },
  {
    id: 'fluid',
    name: '流体丝绸光场',
    shortName: '流体丝绸',
    desc: 'GPU Curl-Noise 液态丝绸与水波焦散涟漪叠合在壁纸之上',
    hint: '划屏流体 · 焦散波纹',
    badge: 'GPU 流体',
    previewCss:
      'radial-gradient(circle at 24% 28%, rgba(56,189,248,0.78), transparent 56%), radial-gradient(circle at 76% 68%, rgba(168,85,247,0.78), transparent 58%), linear-gradient(135deg, #040b18 0%, #110c2a 100%)',
    lightPreviewCss:
      'radial-gradient(circle at 24% 28%, rgba(56,189,248,0.52), transparent 58%), radial-gradient(circle at 76% 68%, rgba(139,92,246,0.44), transparent 58%), linear-gradient(135deg, #e0f2fe 0%, #ede9fe 100%)'
  },
  {
    id: 'car',
    name: '极越 3D 车模',
    shortName: '极越 3D',
    desc: 'Three.js PBR 金属清漆 · 极越 07 / 01 曲面车模 + 自定义 GLB',
    hint: '360° 赏车 · 尾翼 & AI 灯语',
    badge: 'PBR 3D',
    previewCss:
      'radial-gradient(ellipse 68% 44% at 50% 62%, rgba(124,58,237,0.72), transparent 66%), radial-gradient(circle at 50% 22%, rgba(56,189,248,0.42), transparent 55%), linear-gradient(160deg, #050814 0%, #111932 58%, #040710 100%)',
    lightPreviewCss:
      'radial-gradient(ellipse 68% 44% at 50% 62%, rgba(99,102,241,0.38), transparent 66%), linear-gradient(160deg, #e2ecfb 0%, #f1f5fe 58%, #dbeafe 100%)'
  },
  {
    id: 'html',
    name: 'HTML 交互壁纸',
    shortName: 'HTML 活壁纸',
    desc: '手机导入本地 HTML / ZIP 交互壁纸包（可透明叠加或全屏）',
    hint: '沙盒运行 · 无限玩法',
    badge: '自定义包',
    previewCss:
      'linear-gradient(135deg, rgba(16,185,129,0.58) 0%, rgba(14,165,233,0.54) 48%, rgba(124,58,237,0.64) 100%)',
    lightPreviewCss:
      'linear-gradient(135deg, rgba(16,185,129,0.36) 0%, rgba(56,189,248,0.38) 48%, rgba(139,92,246,0.40) 100%)'
  }
];

export const WEATHER_MODE_OPTIONS: ReadonlyArray<{ id: InteractiveWeatherMode; label: string }> = [
  { id: 'rain', label: '细雨擦雾' },
  { id: 'aurora', label: '体积极光' },
  { id: 'snow', label: '景深飘雪' },
  { id: 'auto', label: '随时间' },
  { id: 'clear', label: '晴空微尘' }
];

export const CAR_MODEL_OPTIONS: ReadonlyArray<{ id: JiyueCarModelId; label: string }> = [
  { id: 'jiyue_07', label: '极越 07' },
  { id: 'jiyue_01', label: '极越 01' },
  { id: 'custom_glb', label: '自定义 GLB' }
];

export const CAR_COLOR_OPTIONS: ReadonlyArray<{ id: InteractiveCarColor; label: string }> = [
  { id: 'purple', label: '星河紫' },
  { id: 'white', label: '宇幻白' },
  { id: 'ice', label: '冰川蓝' },
  { id: 'orange', label: '星辉橙' },
  { id: 'obsidian', label: '极夜黑' }
];

export const CAR_STUDIO_LIGHTING_OPTIONS: ReadonlyArray<{ id: CarStudioLighting; label: string }> = [
  { id: 'cyber_night', label: '星夜展厅' },
  { id: 'glacier_day', label: '冰川柔光' },
  { id: 'sunset_gold', label: '落日金辉' }
];

const OPTIONS_STORAGE_KEY = 'jycast_interactive_wp_opts_v2';

export const DEFAULT_INTERACTIVE_OPTIONS: InteractiveWallpaperOptions = {
  weatherMode: 'rain',
  fluidIntensity: 0.85,
  musicStyle: 'rgb_border',
  musicPalette: 'rainbow_rgb',
  musicIntensity: 0.88,
  carModel: 'jiyue_07',
  carColor: 'purple',
  carStudioLighting: 'cyber_night',
  carLights: true,
  carAiPulse: true,
  carSpoilerUp: true,
  carWindTunnel: false,
  carBackdrop: 'transparent'
};

export function isInteractiveOverlayActive(id: string | null | undefined): id is Exclude<InteractiveOverlayId, 'none'> {
  return Boolean(id && INTERACTIVE_OVERLAY_IDS.has(id as Exclude<InteractiveOverlayId, 'none'>));
}

export function getInteractiveOverlayMeta(id: InteractiveOverlayId): InteractiveOverlayPresetMeta | undefined {
  if (!isInteractiveOverlayActive(id)) return undefined;
  return INTERACTIVE_OVERLAY_PRESETS.find((item) => item.id === id);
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
    const musicStyle: MusicVisualizerStyle =
      parsed.musicStyle === 'rgb_border' ||
      parsed.musicStyle === 'rgb_led_bar' ||
      parsed.musicStyle === 'side_pillars' ||
      parsed.musicStyle === 'vinyl_halo' ||
      parsed.musicStyle === 'silk_wave'
        ? parsed.musicStyle
        : DEFAULT_INTERACTIVE_OPTIONS.musicStyle;
    const musicPalette: MusicVisualizerPalette =
      parsed.musicPalette === 'rainbow_rgb' ||
      parsed.musicPalette === 'cover_sync' ||
      parsed.musicPalette === 'ice_cyan' ||
      parsed.musicPalette === 'jiyue_purple' ||
      parsed.musicPalette === 'sunset_gold'
        ? parsed.musicPalette
        : DEFAULT_INTERACTIVE_OPTIONS.musicPalette;
    const carModel: JiyueCarModelId =
      parsed.carModel === 'jiyue_07' || parsed.carModel === 'jiyue_01' || parsed.carModel === 'custom_glb'
        ? parsed.carModel
        : DEFAULT_INTERACTIVE_OPTIONS.carModel;
    const carColor: InteractiveCarColor =
      parsed.carColor === 'purple' ||
      parsed.carColor === 'white' ||
      parsed.carColor === 'orange' ||
      parsed.carColor === 'obsidian' ||
      parsed.carColor === 'ice'
        ? parsed.carColor
        : DEFAULT_INTERACTIVE_OPTIONS.carColor;
    const carStudioLighting: CarStudioLighting =
      parsed.carStudioLighting === 'cyber_night' ||
      parsed.carStudioLighting === 'glacier_day' ||
      parsed.carStudioLighting === 'sunset_gold'
        ? parsed.carStudioLighting
        : DEFAULT_INTERACTIVE_OPTIONS.carStudioLighting;
    const clamp01 = (v: unknown, fb: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0.35, Math.min(1.0, v)) : fb;

    return {
      weatherMode,
      fluidIntensity: clamp01(parsed.fluidIntensity, DEFAULT_INTERACTIVE_OPTIONS.fluidIntensity),
      musicStyle,
      musicPalette,
      musicIntensity: clamp01(parsed.musicIntensity, DEFAULT_INTERACTIVE_OPTIONS.musicIntensity),
      carModel,
      carColor,
      carStudioLighting,
      carLights: typeof parsed.carLights === 'boolean' ? parsed.carLights : DEFAULT_INTERACTIVE_OPTIONS.carLights,
      carAiPulse: typeof parsed.carAiPulse === 'boolean' ? parsed.carAiPulse : DEFAULT_INTERACTIVE_OPTIONS.carAiPulse,
      carSpoilerUp: typeof parsed.carSpoilerUp === 'boolean' ? parsed.carSpoilerUp : DEFAULT_INTERACTIVE_OPTIONS.carSpoilerUp,
      carWindTunnel: typeof parsed.carWindTunnel === 'boolean' ? parsed.carWindTunnel : DEFAULT_INTERACTIVE_OPTIONS.carWindTunnel,
      carBackdrop: parsed.carBackdrop === 'studio' ? 'studio' : 'transparent'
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
  if (idleMs < 45_000) return 24;
  return burnInGuard ? 8 : 30;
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

export interface InteractiveOverlayRenderContext {
  overlay: Exclude<InteractiveOverlayId, 'none'>;
  theme: WebTheme;
  burnInGuard: boolean;
  fullscreenStage: boolean;
  htmlConfigured: boolean;
  htmlVersion: number;
  customCarModelConfigured: boolean;
  customCarModelVersion: number;
}

interface BokehSnow {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  depth: number;
  phase: number;
}

const DEFAULT_HTML_OVERLAY_SRCDOC = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<style>
  html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display",sans-serif;touch-action:none;user-select:none;}
  canvas{display:block;width:100%;height:100%;}
  .hud{position:fixed;right:24px;top:22px;padding:7px 14px;border-radius:999px;background:rgba(10,14,26,0.44);border:1px solid rgba(255,255,255,0.16);color:rgba(241,245,255,0.88);font-size:12px;backdrop-filter:blur(12px);pointer-events:none;transition:opacity 0.4s ease;}
  .hud.is-idle{opacity:0;}
</style>
</head>
<body>
<canvas id="c"></canvas>
<div class="hud is-idle" id="hud">HTML 透明叠加示例 · 可在手机「座舱」导入自定义 HTML / ZIP 壁纸包</div>
<script>
(() => {
  const c = document.getElementById('c');
  const ctx = c.getContext('2d');
  const hud = document.getElementById('hud');
  let w = 0, h = 0, paused = false, playing = false, fsStage = false, hudTimer = null;
  let px = 0.5, py = 0.5, pulse = 0;
  const flashHud = () => {
    if (!fsStage) { hud.classList.add('is-idle'); return; }
    hud.classList.remove('is-idle');
    if (hudTimer) clearTimeout(hudTimer);
    hudTimer = setTimeout(() => hud.classList.add('is-idle'), 3000);
  };
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth; h = window.innerHeight;
    c.width = Math.max(1, Math.floor(w * dpr)); c.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', e => { px = e.clientX / Math.max(1, w); py = e.clientY / Math.max(1, h); });
  window.addEventListener('pointerdown', e => { px = e.clientX / Math.max(1, w); py = e.clientY / Math.max(1, h); pulse = 1.0; });
  window.addEventListener('message', ev => {
    const d = ev.data || {};
    if (d.type === 'jycast:state') {
      paused = Boolean(d.paused);
      playing = Boolean(d.playing);
      const nextFs = Boolean(d.fullscreenStage);
      if (nextFs !== fsStage) {
        fsStage = nextFs;
        if (fsStage) flashHud(); else hud.classList.add('is-idle');
      }
      if (d.title) hud.textContent = (playing ? '♪ ' : '') + d.title + ' · HTML 透明叠加沙盒';
    }
  });
  let t = 0;
  const loop = () => {
    requestAnimationFrame(loop);
    if (paused) return;
    t += playing ? 0.028 : 0.014;
    pulse *= 0.93;
    ctx.clearRect(0, 0, w, h);
    const cols = 20, rows = 9;
    const cx = px * w, cy = py * h;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      for (let col = 0; col <= cols; col++) {
        const bx = (col / cols) * w, by = (r / rows) * h;
        const dx = bx - cx, dy = by - cy, dist = Math.hypot(dx, dy);
        const pull = Math.exp(-dist / 260) * (36 + pulse * 58);
        const wave = Math.sin(col * 0.45 + t * 1.6 + r * 0.5) * (8 + (playing ? 8 : 0));
        const x = bx + (dist > 1 ? (dx / dist) * pull * 0.35 : 0);
        const y = by + wave + (dist > 1 ? (dy / dist) * pull * 0.55 : 0);
        if (col === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(125, 211, 252,' + (0.12 + (r / rows) * 0.22).toFixed(2) + ')';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  };
  loop();
})();
</script>
</body>
</html>`;

export class InteractiveWallpaperManager {
  private glCanvas: HTMLCanvasElement | null = null;
  private canvas2d: HTMLCanvasElement | null = null;
  private ctx2d: CanvasRenderingContext2D | null = null;
  private car3dHost: HTMLElement | null = null;
  private htmlHost: HTMLElement | null = null;
  private htmlIframe: HTMLIFrameElement | null = null;
  private loadedHtmlKey = '';

  private readonly webgl = new WebGLEffectRenderer();
  private readonly musicViz = new MusicVisualizerOverlay();
  private threeCar: ThreeCarShowcase | null = null;
  private threeLoading = false;

  private state: InteractiveOverlayRenderContext | null = null;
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

  // Pointer tracking
  private pointerDown = false;
  private pointerVx = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragMoved = false;

  // Fallback snow / clear particles
  private snowFlakes: BokehSnow[] = [];

  private listenersBound = false;
  private readonly onResizeBound = () => this.resizeAll();
  private readonly onPointerDownBound = (ev: PointerEvent) => this.handlePointerDown(ev);
  private readonly onPointerMoveBound = (ev: PointerEvent) => this.handlePointerMove(ev);
  private readonly onPointerUpBound = () => this.handlePointerUp();

  mount(
    glCanvas: HTMLCanvasElement,
    canvas2d: HTMLCanvasElement,
    car3dHost: HTMLElement,
    htmlHost: HTMLElement
  ): void {
    this.glCanvas = glCanvas;
    this.canvas2d = canvas2d;
    this.ctx2d = canvas2d.getContext('2d', { alpha: true });
    this.car3dHost = car3dHost;
    this.htmlHost = htmlHost;
    this.webgl.mount(glCanvas);
    this.resizeAll();
    this.bindListeners();
  }

  getOptions(): InteractiveWallpaperOptions {
    return { ...this.options };
  }

  updateOptions(patch: Partial<InteractiveWallpaperOptions>): InteractiveWallpaperOptions {
    this.options = { ...this.options, ...patch };
    saveInteractiveWallpaperOptions(this.options);
    this.lastInteractionTs = Date.now();
    if (patch.weatherMode === 'rain') {
      this.webgl.resetFog();
    }
    if (this.state && this.state.overlay === 'car' && this.threeCar) {
      this.threeCar.syncOptions(
        this.options,
        this.state.customCarModelConfigured,
        this.state.customCarModelVersion
      );
    }
    if (this.state) {
      this.syncSurfaceVisibility(this.state);
      const ovLayer = document.getElementById('cosWallpaperOverlayLayer');
      if (ovLayer) {
        ovLayer.dataset.musicStyle = this.state.overlay === 'music' ? this.options.musicStyle : '';
      }
    }
    return this.getOptions();
  }

  resetCarView(): void {
    this.threeCar?.resetView();
    this.lastInteractionTs = Date.now();
  }

  resetWeatherFog(): void {
    this.webgl.resetFog();
    this.lastInteractionTs = Date.now();
  }

  setNowPlaying(info: NowPlayingInfo | null): void {
    this.nowPlaying = info;
    this.musicViz.setNowPlaying(info);
    this.postHtmlState();
  }

  apply(ctxState: InteractiveOverlayRenderContext | null): void {
    this.state = ctxState;
    if (!this.glCanvas || !this.canvas2d || !this.car3dHost || !this.htmlHost) return;

    if (!ctxState) {
      this.stopLoop();
      this.glCanvas.style.display = 'none';
      this.canvas2d.style.display = 'none';
      this.car3dHost.style.display = 'none';
      this.htmlHost.style.display = 'none';
      this.htmlHost.classList.remove('interactive-direct');
      this.teardownHtmlIframe();
      this.updateCarModelBadge('idle');
      return;
    }

    if (ctxState.overlay !== 'car') {
      this.updateCarModelBadge('idle');
    }

    this.lastInteractionTs = Date.now();
    this.syncSurfaceVisibility(ctxState);

    if (ctxState.overlay === 'html') {
      this.stopLoop();
      this.ensureHtmlIframe(ctxState);
      this.syncHtmlPortalChrome();
      this.postHtmlState();
      return;
    }

    this.teardownHtmlIframe();
    this.resizeAll();

    if (ctxState.overlay === 'car') {
      void this.ensureThreeCar(ctxState);
    } else if (ctxState.overlay === 'weather') {
      this.ensureSnowSeeds();
    }

    if (!this.paused) {
      this.startLoop();
    }
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.stopLoop();
    } else if (this.state && this.state.overlay !== 'html') {
      this.lastInteractionTs = Date.now();
      this.startLoop();
    }
    this.postHtmlState();
  }

  setFullscreenStage(active: boolean): void {
    if (!this.state) return;
    this.state = { ...this.state, fullscreenStage: active };
    if (this.htmlHost && this.state.overlay === 'html') {
      this.htmlHost.classList.toggle('interactive-direct', active);
      this.syncHtmlPortalChrome();
      this.postHtmlState();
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
    this.webgl.destroy();
    this.threeCar?.destroy();
    this.threeCar = null;
    if (this.listenersBound) {
      window.removeEventListener('resize', this.onResizeBound);
      window.removeEventListener('pointerdown', this.onPointerDownBound);
      window.removeEventListener('pointermove', this.onPointerMoveBound);
      window.removeEventListener('pointerup', this.onPointerUpBound);
      window.removeEventListener('pointercancel', this.onPointerUpBound);
      this.listenersBound = false;
    }
  }

  private syncSurfaceVisibility(st: InteractiveOverlayRenderContext): void {
    if (!this.glCanvas || !this.canvas2d || !this.car3dHost || !this.htmlHost) return;
    const effWeather = resolveEffectiveWeather(this.options.weatherMode, new Date().getHours());
    const useGl =
      this.webgl.isReady() &&
      (st.overlay === 'fluid' || (st.overlay === 'weather' && (effWeather === 'rain' || effWeather === 'aurora')));
    const use2d =
      st.overlay === 'music' ||
      (st.overlay === 'weather' && !useGl) ||
      (st.overlay === 'fluid' && !useGl);
    const use3d = st.overlay === 'car';
    const useHtml = st.overlay === 'html';

    this.glCanvas.style.display = useGl ? 'block' : 'none';
    this.canvas2d.style.display = use2d ? 'block' : 'none';
    this.car3dHost.style.display = use3d ? 'block' : 'none';
    this.htmlHost.style.display = useHtml ? 'block' : 'none';
    this.htmlHost.classList.toggle('interactive-direct', useHtml && st.fullscreenStage);
  }

  private async ensureThreeCar(st: InteractiveOverlayRenderContext): Promise<void> {
    if (this.threeCar) {
      this.threeCar.syncOptions(this.options, st.customCarModelConfigured, st.customCarModelVersion);
      return;
    }
    if (this.threeLoading || !this.car3dHost) return;
    this.threeLoading = true;
    try {
      const mod = await import('./threeCarShowcase');
      if (!this.car3dHost) return;
      const inst = new mod.ThreeCarShowcase();
      inst.setModelStatusListener((status) => this.updateCarModelBadge(status.state, status.detail));
      if (inst.mount(this.car3dHost)) {
        this.threeCar = inst;
        inst.resize(this.width, this.height);
        inst.syncOptions(
          this.options,
          this.state?.customCarModelConfigured ?? st.customCarModelConfigured,
          this.state?.customCarModelVersion ?? st.customCarModelVersion
        );
      }
    } catch {
      // Three.js unavailable fallback
    } finally {
      this.threeLoading = false;
    }
  }

  private updateCarModelBadge(state: 'idle' | 'loading' | 'ready' | 'error', detail?: string): void {
    const id = 'jyCar3dStatusPill';
    let pill = document.getElementById(id);
    if (state === 'idle' || !detail) {
      pill?.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement('div');
      pill.id = id;
      pill.className = 'cos-3d-status-pill';
      document.body.appendChild(pill);
    }
    pill.dataset.state = state;
    pill.textContent = detail;
    if (state === 'ready' || state === 'error') {
      window.setTimeout(() => {
        const el = document.getElementById(id);
        if (el && el.dataset.state === state) {
          el.classList.add('is-fading');
          window.setTimeout(() => el.remove(), 350);
        }
      }, state === 'ready' ? 2400 : 3800);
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

  private resizeAll(): void {
    this.width = Math.max(320, window.innerWidth || 1280);
    this.height = Math.max(240, window.innerHeight || 720);
    this.dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (this.webgl.isReady()) {
      this.webgl.resize(this.width, this.height, this.dpr);
    }
    if (this.canvas2d && this.ctx2d) {
      this.canvas2d.width = Math.floor(this.width * this.dpr);
      this.canvas2d.height = Math.floor(this.height * this.dpr);
      this.ctx2d.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }
    if (this.threeCar) {
      this.threeCar.resize(this.width, this.height);
    }
  }

  private isBlockedUiTarget(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (
      target.closest(
        '.cos-modal-backdrop, .cos-web-shell-overlay, .pf-controls-bar, .pf-media-card, .pf-ia-dock, .pf-ia-wake-btn, .pf-html-corner-bar, .pf-clock-panel, .wp-strip-dock'
      )
    ) {
      return true;
    }
    // 座舱主页（非全屏息屏相框）下，禁止交互壁纸窃取任何主页卡片、顶栏或侧栏手势
    if (
      !this.state?.fullscreenStage &&
      target.closest(
        'button, a, input, select, textarea, .cos-dock, .cos-topbar, .cos-left-pillar, .cos-app-stage, .cos-shell, .media-body'
      )
    ) {
      return true;
    }
    return false;
  }

  private handlePointerDown(ev: PointerEvent): void {
    if (!this.state || this.paused || this.state.overlay === 'html') return;
    if (this.isBlockedUiTarget(ev.target)) return;

    this.lastInteractionTs = Date.now();
    this.pointerDown = true;
    this.lastPointerX = ev.clientX;
    this.lastPointerY = ev.clientY;
    this.dragStartX = ev.clientX;
    this.dragStartY = ev.clientY;
    this.dragMoved = false;

    const u = ev.clientX / Math.max(1, this.width);
    const v = ev.clientY / Math.max(1, this.height);

    if (this.state.overlay === 'fluid') {
      this.webgl.pushTrail(u, v, 1.25);
    } else if (this.state.overlay === 'weather') {
      this.webgl.setPointer(u, v);
      this.webgl.wipeFogUv(u, v, 76, this.width);
    } else if (this.state.overlay === 'music') {
      this.musicViz.triggerPulse(ev.clientX, ev.clientY);
    }
  }

  private handlePointerMove(ev: PointerEvent): void {
    if (!this.state || this.paused || this.state.overlay === 'html') return;
    if (ev.target instanceof HTMLElement && ev.target.closest('.cos-modal-backdrop, .cos-web-shell-overlay')) return;

    const dx = ev.clientX - this.lastPointerX;
    const dy = ev.clientY - this.lastPointerY;
    this.pointerVx = dx;
    this.lastPointerX = ev.clientX;
    this.lastPointerY = ev.clientY;

    if (this.pointerDown && Math.hypot(ev.clientX - this.dragStartX, ev.clientY - this.dragStartY) > 8) {
      this.dragMoved = true;
    }

    const u = ev.clientX / Math.max(1, this.width);
    const v = ev.clientY / Math.max(1, this.height);

    if (this.state.overlay === 'weather') {
      this.webgl.setPointer(u, v);
      if (this.pointerDown) {
        this.lastInteractionTs = Date.now();
        this.webgl.wipeFogUv(u, v, 68, this.width);
      }
    } else if (this.state.overlay === 'fluid') {
      if (this.pointerDown || (ev.pointerType === 'mouse' && Math.hypot(dx, dy) > 4)) {
        this.lastInteractionTs = Date.now();
        this.webgl.pushTrail(u, v, this.pointerDown ? 1.0 : 0.45);
      }
    } else if (this.state.overlay === 'car') {
      if (this.pointerDown && this.threeCar) {
        this.lastInteractionTs = Date.now();
        this.threeCar.drag(dx, dy);
      }
    }
  }

  private handlePointerUp(): void {
    if (!this.pointerDown) return;
    const wasTap = !this.dragMoved;
    this.pointerDown = false;
    if (wasTap && this.state?.overlay === 'car') {
      const cx = this.width * 0.5;
      const cy = this.height * 0.55;
      if (Math.hypot(this.dragStartX - cx, this.dragStartY - cy) < Math.min(this.width, this.height) * 0.34) {
        this.updateOptions({ carLights: !this.options.carLights });
      }
    }
  }

  private ensureSnowSeeds(): void {
    if (this.snowFlakes.length > 0) return;
    for (let i = 0; i < 88; i++) {
      const depth = 0.3 + Math.random() * 0.9;
      this.snowFlakes.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: 0.7 + depth * 1.5,
        r: 2.2 + depth * 6.4,
        depth,
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  private ensureHtmlIframe(st: InteractiveOverlayRenderContext): void {
    if (!this.htmlHost) return;
    const key = st.htmlConfigured ? `hosted:${st.htmlVersion}` : 'builtin:demo';
    if (this.htmlIframe && this.loadedHtmlKey === key) return;
    this.teardownHtmlIframe();
    const iframe = document.createElement('iframe');
    iframe.className = 'cos-wallpaper-html-frame';
    iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    iframe.setAttribute('title', '自定义 HTML 交互叠加壁纸');
    if (st.htmlConfigured) {
      iframe.src = appendPinQuery(`/wp-html/index.html?v=${st.htmlVersion || 1}`);
    } else {
      iframe.srcdoc = DEFAULT_HTML_OVERLAY_SRCDOC;
    }
    iframe.addEventListener('load', () => {
      this.syncHtmlPortalChrome();
      this.postHtmlState();
    });
    this.htmlHost.appendChild(iframe);
    this.htmlIframe = iframe;
    this.loadedHtmlKey = key;
  }

  /**
   * 宿主级壁纸洁净隔离：在座舱主页（非全屏息屏相框）背景态下，
   * 自动隐藏同源 HTML 交互壁纸内部自带的控制栏与悬浮提示条，进入全屏息屏相框后无缝恢复。
   */
  private syncHtmlPortalChrome(): void {
    const iframe = this.htmlIframe;
    if (!iframe || !this.state) return;
    try {
      const doc = iframe.contentDocument;
      if (!doc || !doc.documentElement) return;
      const styleId = 'jycastHostBridgeStyle';
      if (!doc.getElementById(styleId)) {
        const style = doc.createElement('style');
        style.id = styleId;
        style.textContent = `
          html.jycast-portal-bg #hud,
          html.jycast-portal-bg .hud,
          html.jycast-portal-bg .hud-wrap,
          html.jycast-portal-bg #hintPill,
          html.jycast-portal-bg .hint-pill,
          html.jycast-portal-bg .wp-hud,
          html.jycast-portal-bg .wallpaper-hud,
          html.jycast-portal-bg .controls-bar,
          html.jycast-portal-bg [data-jycast-hud] {
            opacity: 0 !important;
            visibility: hidden !important;
            pointer-events: none !important;
            transition: opacity 0.2s ease !important;
          }
        `;
        (doc.head || doc.documentElement).appendChild(style);
      }
      doc.documentElement.classList.toggle('jycast-portal-bg', !this.state.fullscreenStage);
    } catch {
      // Cross-origin iframe fallback: relies on jycast:state postMessage
    }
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
          fullscreenStage: Boolean(this.state.fullscreenStage),
          mode: this.state.fullscreenStage ? 'photo_frame' : 'portal',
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
      if (!this.state || this.paused || this.state.overlay === 'html') {
        this.rafId = null;
        return;
      }
      this.rafId = window.requestAnimationFrame(tick);

      const idleMs = Date.now() - this.lastInteractionTs;
      // 音乐正在播放时保持流畅 60fps 律动，其余遵循自适应 LTPO 降帧
      const musicPlaying = this.state.overlay === 'music' && Boolean(this.nowPlaying?.active && this.nowPlaying.playing);
      const targetFps = musicPlaying ? 60 : computeTargetFps(idleMs, this.state.burnInGuard, this.paused);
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

  private renderFrame(dt: number, st: InteractiveOverlayRenderContext): void {
    if (st.overlay === 'music') {
      if (!this.ctx2d) return;
      this.musicViz.render(
        this.ctx2d,
        this.width,
        this.height,
        this.animTime,
        dt,
        this.options.musicStyle,
        this.options.musicPalette,
        this.options.musicIntensity,
        st.theme,
        this.nowPlaying
      );
      return;
    }

    if (st.overlay === 'car') {
      if (this.threeCar) {
        this.threeCar.render(dt, this.options, this.pointerDown, st.fullscreenStage);
      }
      return;
    }

    if (st.overlay === 'fluid') {
      if (this.webgl.isReady()) {
        this.webgl.render('fluid', this.animTime, dt, st.theme, this.options.fluidIntensity);
      }
      return;
    }

    if (st.overlay === 'weather') {
      const eff = resolveEffectiveWeather(this.options.weatherMode, new Date().getHours());
      if (this.webgl.isReady() && (eff === 'rain' || eff === 'aurora')) {
        this.webgl.render(eff, this.animTime, dt, st.theme, 1.0);
        return;
      }
      if (this.ctx2d) {
        this.renderBokehSnowOrClear(this.ctx2d, dt, eff === 'snow');
      }
    }
  }

  private renderBokehSnowOrClear(ctx: CanvasRenderingContext2D, dt: number, isSnow: boolean): void {
    const w = this.width;
    const h = this.height;
    ctx.clearRect(0, 0, w, h);
    const speedScale = dt * 60;
    const wind = this.pointerDown ? Math.max(-4.5, Math.min(4.5, this.pointerVx * 0.16)) : Math.sin(this.animTime * 0.45) * 0.45;

    ctx.save();
    for (const s of this.snowFlakes) {
      s.x += (s.vx + wind * s.depth + Math.sin(this.animTime * 1.1 + s.phase) * 0.45) * speedScale;
      s.y += (isSnow ? s.vy : -s.vy * 0.28) * speedScale;
      if (s.y > h + 20) { s.y = -20; s.x = Math.random() * w; }
      if (s.y < -20) { s.y = h + 20; s.x = Math.random() * w; }
      if (s.x < -20) s.x = w + 20;
      if (s.x > w + 20) s.x = -20;

      const rad = isSnow ? s.r : s.r * 0.65;
      const g = ctx.createRadialGradient(s.x, s.y, rad * 0.1, s.x, s.y, rad);
      if (isSnow) {
        g.addColorStop(0, `rgba(255,255,255,${(0.72 * s.depth).toFixed(2)})`);
        g.addColorStop(0.45, `rgba(224,242,254,${(0.32 * s.depth).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
      } else {
        g.addColorStop(0, `rgba(254,249,195,${(0.48 * s.depth).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

export const interactiveWallpaperManager = new InteractiveWallpaperManager();
