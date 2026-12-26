import {
  buildPrimaryWallpaperPatch,
  cockpitStore,
  isAmbientOverlay,
  isStandaloneSceneOverlay
} from '../store/cockpitStore';
import type { AmbientOverlayId, HostInfo, PortalConfig, WallpaperAlbumItem, WallpaperPresetId } from '../types';
import { authFetch } from '../utils/auth';
import {
  applyDockPosition,
  DOCK_POSITIONS,
  getActiveDockPosition,
  subscribeDockPosition,
  type DockPosition
} from '../utils/dockPosition';
import { jyIcon } from '../utils/icons';
import {
  CAR_COLOR_OPTIONS,
  CAR_MODEL_OPTIONS,
  CAR_STUDIO_LIGHTING_OPTIONS,
  INTERACTIVE_OVERLAY_PRESETS,
  interactiveWallpaperManager,
  MUSIC_PALETTE_OPTIONS,
  MUSIC_STYLE_OPTIONS,
  WEATHER_MODE_OPTIONS
} from '../utils/interactiveWallpaper';
import { closeOverlayAnimated } from '../utils/motion';
import {
  PHOTO_FRAME_IDLE_OPTIONS,
  PHOTO_FRAME_INTERVALS,
  PHOTO_FRAME_LAYOUTS,
  type PhotoFrameController,
  type PhotoFrameIdleMin,
  type PhotoFrameIntervalSec,
  type PhotoFrameLayout
} from '../utils/photoFrame';
import { applyWebTheme, getActiveWebTheme, WEB_THEMES, type WebTheme } from '../utils/theme';
import {
  buildWallpaperPhotoUrl,
  getWallpaperAlbum,
  getWallpaperAutoRotate,
  getWallpaperLiveMotion,
  isAnimatedWebpWallpaperItem,
  isGifWallpaperItem,
  isVideoWallpaperItem,
  nextAutoRotateTarget,
  setWallpaperAlbum,
  setWallpaperAutoRotate,
  setWallpaperLiveMotion,
  WALLPAPER_PRESETS
} from '../utils/wallpaper';

type StripCat = 'preset' | 'album' | 'car' | 'html' | 'ambient';
type SettingsTab = 'wallpaper' | 'frame';

export interface WallpaperDockOptions {
  photoFrame: PhotoFrameController;
  onSelectTheme?: (theme: WebTheme) => void;
  onUpdateWallpaper?: (
    partial: Partial<Pick<PortalConfig, 'wallpaper' | 'interactiveOverlay' | 'activeWallpaperId' | 'wallpaperDim' | 'wallpaperBurnInGuard'>>
  ) => void;
  onResetIdleTimer: () => void;
  onOpenPhotoFrame: () => void;
  showToast: (msg: string) => void;
}

const AMBIENT_META = INTERACTIVE_OVERLAY_PRESETS.filter(
  (p) => p.id === 'weather' || p.id === 'music' || p.id === 'fluid'
);

/**
 * 零闪屏「底部轻量壁纸预览条 + 可展开 2-Tab 参数设置抽屉」：
 * - Mount-Once 原地补丁：点击任何卡片或参数按钮仅切换 .active class 与文本，绝不重写容器 innerHTML；
 * - 预览条无全屏暗遮罩，点击任意壁纸/叠层 0ms 实时看到背景变化。
 */
export class WallpaperDockController {
  private readonly opts: WallpaperDockOptions;
  private stripBackdrop: HTMLElement | null = null;
  private settingsModal: HTMLElement | null = null;
  private activeCat: StripCat = 'preset';
  private activeSettingsTab: SettingsTab = 'wallpaper';
  private unsubStrip: (() => void) | null = null;
  private unsubSettings: (() => void) | null = null;
  private unsubDockPos: (() => void) | null = null;
  private lastAlbumSig = '';

  constructor(opts: WallpaperDockOptions) {
    this.opts = opts;
  }

  isOpen(): boolean {
    return Boolean(
      (this.stripBackdrop && document.body.contains(this.stripBackdrop)) ||
        (this.settingsModal && document.body.contains(this.settingsModal))
    );
  }

  toggleStrip(): void {
    if (this.stripBackdrop && document.body.contains(this.stripBackdrop)) {
      this.closeStrip();
      return;
    }
    this.openStrip();
  }

  closeAll(animated = false): void {
    this.closeStrip(animated);
    this.closeSettings(animated);
  }

  openStrip(): void {
    if (this.stripBackdrop && document.body.contains(this.stripBackdrop)) {
      this.patchStripState();
      return;
    }

    const st = cockpitStore.getState();
    const cfg = st.config;
    if (cfg.interactiveOverlay === 'car') this.activeCat = 'car';
    else if (cfg.interactiveOverlay === 'html') this.activeCat = 'html';
    else if (cfg.wallpaper === 'custom' && getWallpaperAlbum().length > 0) this.activeCat = 'album';
    else this.activeCat = 'preset';

    const wrap = document.createElement('div');
    wrap.id = 'portalWpStripWrap';
    wrap.className = 'wp-strip-wrap';
    wrap.innerHTML = `
      <div class="wp-strip-dismiss" id="wpStripDismiss" aria-hidden="true"></div>
      <div class="wp-strip-dock" id="wpStripDock" role="dialog" aria-label="快捷壁纸预览">
        <div class="wp-strip-head">
          <div class="wp-strip-cats" id="wpStripCats">
            <button class="wp-cat-pill" data-wp-cat="preset">${jyIcon('wallpaper', 15)}<span>光场</span></button>
            <button class="wp-cat-pill" data-wp-cat="album">${jyIcon('camera', 15)}<span id="wpCatAlbumLbl">相册</span></button>
            <button class="wp-cat-pill" data-wp-cat="car">${jyIcon('car', 15)}<span>3D</span></button>
            <button class="wp-cat-pill" data-wp-cat="html">${jyIcon('code', 15)}<span>HTML</span></button>
            <button class="wp-cat-pill" data-wp-cat="ambient">${jyIcon('sparkle', 15)}<span id="wpCatAmbientLbl">氛围叠层</span></button>
          </div>
          <div class="wp-strip-actions">
            <button class="wp-strip-act-btn" id="wpStripNextBtn" title="切换下一张壁纸">${jyIcon('refresh', 15)}<span>换一张</span></button>
            <button class="wp-strip-act-btn" id="wpStripSettingsBtn" title="打开相框与进阶参数">${jyIcon('tune', 15)}<span>相框与参数</span></button>
            <button class="wp-strip-act-btn primary" id="wpStripFrameBtn">${jyIcon('clock', 15)}<span>息屏相框</span></button>
            <button class="wp-strip-close" id="wpStripCloseBtn" aria-label="收起">✕</button>
          </div>
        </div>

        <div class="wp-strip-subbar" id="wpStripSubbar" style="display:none;"></div>

        <div class="wp-strip-panels" id="wpStripPanels">
          <div class="wp-strip-rail" data-cat-panel="preset" id="wpRailPreset"></div>
          <div class="wp-strip-rail" data-cat-panel="album" id="wpRailAlbum"></div>
          <div class="wp-strip-rail" data-cat-panel="car" id="wpRailCar"></div>
          <div class="wp-strip-rail" data-cat-panel="html" id="wpRailHtml"></div>
          <div class="wp-strip-rail" data-cat-panel="ambient" id="wpRailAmbient"></div>
        </div>
      </div>
    `;

    document.body.appendChild(wrap);
    document.body.classList.add('wp-strip-open');
    this.stripBackdrop = wrap;

    this.buildStaticRails(wrap);
    this.buildAlbumRail(wrap);
    this.bindStripEvents(wrap);
    this.patchStripState();

    this.unsubStrip?.();
    this.unsubStrip = cockpitStore.subscribe(['wallpaper', 'theme', 'album', 'status'], () => {
      if (!this.stripBackdrop || !document.body.contains(this.stripBackdrop)) return;
      const curSig = this.computeAlbumSig();
      if (curSig !== this.lastAlbumSig) {
        this.buildAlbumRail(this.stripBackdrop);
      }
      this.patchStripState();
    });

    // 静默同步最新手机相册列表（仅在有变化时增量更新相册轨道）
    void authFetch('/api/wallpapers')
      .then((r) => (r.ok ? (r.json() as Promise<WallpaperAlbumItem[]>) : null))
      .then((items) => {
        if (!items) return;
        setWallpaperAlbum(items);
        cockpitStore.bumpAlbumRev();
      })
      .catch(() => {});
  }

  closeStrip(animated = true): void {
    this.unsubStrip?.();
    this.unsubStrip = null;
    document.body.classList.remove('wp-strip-open');
    const el = this.stripBackdrop;
    this.stripBackdrop = null;
    if (!el) return;
    if (animated) {
      el.classList.add('is-closing');
      window.setTimeout(() => el.remove(), 180);
    } else {
      el.remove();
    }
  }

  private computeAlbumSig(): string {
    const album = getWallpaperAlbum();
    const ver = cockpitStore.getState().config.wallpaperVersion || 0;
    return `${ver}:${album.map((x) => `${x.id}_${x.addedAt}`).join(',')}`;
  }

  private buildStaticRails(wrap: HTMLElement): void {
    const isLight = getActiveWebTheme() === 'light';

    // 1. 光场预设轨道
    const presetRail = wrap.querySelector('#wpRailPreset') as HTMLElement;
    presetRail.innerHTML = WALLPAPER_PRESETS.map(
      (p) => `
        <button class="wp-strip-card" data-wp-preset="${p.id}" type="button">
          <span class="wp-strip-thumb" data-dark-bg="${escapeAttr(p.previewCss)}" data-light-bg="${escapeAttr(p.lightPreviewCss)}" style="background:${isLight ? p.lightPreviewCss : p.previewCss};">
            <span class="wp-ltpo-tag">${escapeHtml(p.ltpoBadge)}</span>
          </span>
          <span class="wp-strip-name">${escapeHtml(p.name)}</span>
        </button>
      `
    ).join('');

    // 2. 3D 展厅轨道（仅保留自定义 GLB，不内置极越 01 / 07）
    const carRail = wrap.querySelector('#wpRailCar') as HTMLElement;
    carRail.innerHTML =
      CAR_MODEL_OPTIONS.map(
        (m) => `
        <button class="wp-strip-card wp-strip-card-wide" id="wpStripCustom3dCard" data-wp-car-model="${m.id}" type="button">
          <span class="wp-strip-thumb" style="background:radial-gradient(ellipse 70% 48% at 50% 62%, rgba(124,58,237,0.72), transparent 68%), linear-gradient(155deg, #060a18 0%, #141c38 100%);">
            <span class="wp-ltpo-tag wp-ia-badge">自定义 GLB</span>
          </span>
          <span class="wp-strip-name" id="wpStripCustom3dName">${escapeHtml(m.label)}</span>
        </button>
      `
      ).join('') +
      `<div class="wp-strip-info-note" id="wpStripCustom3dNote">
        在手机 JY Cast「座舱 → 壁纸与特效」导入本地 .glb 3D 模型后即可全屏旋转展示。
      </div>`;

    // 3. HTML 活壁纸轨道（主壁纸）
    const htmlRail = wrap.querySelector('#wpRailHtml') as HTMLElement;
    htmlRail.innerHTML = `
      <button class="wp-strip-card wp-strip-card-wide" id="wpStripHtmlCard" data-wp-scene="html" type="button">
        <span class="wp-strip-thumb" style="background:linear-gradient(135deg, rgba(16,185,129,0.58) 0%, rgba(14,165,233,0.54) 48%, rgba(124,58,237,0.68) 100%);">
          <span class="wp-ltpo-tag wp-ia-badge" id="wpStripHtmlBadge">HTML 活壁纸</span>
        </span>
        <span class="wp-strip-name" id="wpStripHtmlName">启用 HTML 交互壁纸</span>
      </button>
      <div class="wp-strip-info-note" id="wpStripHtmlNote">
        在座舱主页自动隐藏壁纸自带控制栏，进入息屏相框后完整开放底部互动控制。可在手机 JY Cast「座舱 → 壁纸与特效」导入本地 .html / .zip 壁纸包。
      </div>
    `;

    // 4. 氛围叠层轨道（仅叠在光场/相册之上）
    const ambientRail = wrap.querySelector('#wpRailAmbient') as HTMLElement;
    ambientRail.innerHTML =
      `<button class="wp-strip-card" data-wp-ambient="none" type="button">
        <span class="wp-strip-thumb" style="background:linear-gradient(135deg, rgba(30,41,59,0.76), rgba(15,23,42,0.92));">
          <span class="wp-ltpo-tag">纯净底图</span>
        </span>
        <span class="wp-strip-name">关闭叠层</span>
      </button>` +
      AMBIENT_META.map(
        (p) => `
          <button class="wp-strip-card" data-wp-ambient="${p.id}" type="button">
            <span class="wp-strip-thumb" data-dark-bg="${escapeAttr(p.previewCss)}" data-light-bg="${escapeAttr(p.lightPreviewCss)}" style="background:${isLight ? p.lightPreviewCss : p.previewCss};">
              <span class="wp-ltpo-tag wp-ia-badge">${escapeHtml(p.badge)}</span>
            </span>
            <span class="wp-strip-name">${escapeHtml(p.name)}</span>
          </button>
        `
      ).join('');
  }

  private buildAlbumRail(wrap: HTMLElement): void {
    this.lastAlbumSig = this.computeAlbumSig();
    const album = getWallpaperAlbum();
    const ver = cockpitStore.getState().config.wallpaperVersion;
    const rail = wrap.querySelector('#wpRailAlbum') as HTMLElement;
    if (album.length === 0) {
      rail.innerHTML = `
        <div class="wp-strip-info-note">
          尚未导入相册壁纸 · 在手机 JY Cast「座舱 → 壁纸、交互特效与息屏相框」可多选导入最多 30 个照片 / MP4 视频 / GIF 动态壁纸。
        </div>
      `;
      return;
    }

    rail.innerHTML = album
      .map((item, idx) => {
        const isVid = isVideoWallpaperItem(item);
        const isAnimWebp = isAnimatedWebpWallpaperItem(item);
        const isGif = isGifWallpaperItem(item);
        const thumbUrl = buildWallpaperPhotoUrl(item.id, ver || item.addedAt, true);
        const tag = isVid ? '视频' : isAnimWebp ? '动图' : isGif ? 'GIF' : `#${idx + 1}`;
        return `
          <button class="wp-strip-card wp-strip-album-card" data-wp-album-id="${escapeAttr(item.id)}" type="button">
            <span class="wp-strip-thumb wp-img-skeleton">
              <img class="wp-album-img-el" src="${escapeAttr(thumbUrl)}" alt="壁纸 ${idx + 1}" loading="lazy" decoding="async" />
              <span class="wp-ltpo-tag">${tag}</span>
            </span>
          </button>
        `;
      })
      .join('');

    rail.querySelectorAll<HTMLImageElement>('.wp-album-img-el').forEach((img) => {
      const done = () => {
        img.classList.add('is-loaded');
        img.parentElement?.classList.remove('wp-img-skeleton');
      };
      if (img.complete && img.naturalWidth > 0) done();
      else img.addEventListener('load', done, { once: true });
    });
  }

  private bindStripEvents(wrap: HTMLElement): void {
    wrap.querySelector('#wpStripDismiss')?.addEventListener('click', () => this.closeStrip());
    wrap.querySelector('#wpStripCloseBtn')?.addEventListener('click', () => this.closeStrip());
    wrap.querySelector('#wpStripSettingsBtn')?.addEventListener('click', () => {
      this.closeStrip(false);
      this.openSettingsModal();
    });
    wrap.querySelector('#wpStripFrameBtn')?.addEventListener('click', () => {
      this.closeStrip(false);
      this.opts.onOpenPhotoFrame();
    });
    wrap.querySelector('#wpStripNextBtn')?.addEventListener('click', () => {
      const cfg = cockpitStore.getState().config;
      const target = nextAutoRotateTarget(cfg, getWallpaperAlbum());
      const patch =
        target.wallpaper === 'custom' && target.activeWallpaperId
          ? buildPrimaryWallpaperPatch(cfg, { kind: 'album', photoId: target.activeWallpaperId })
          : buildPrimaryWallpaperPatch(cfg, { kind: 'preset', wallpaper: target.wallpaper as Exclude<WallpaperPresetId, 'custom'> });
      this.opts.onUpdateWallpaper?.(patch);
    });

    wrap.querySelector('#wpStripCats')?.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest<HTMLButtonElement>('[data-wp-cat]');
      const cat = btn?.dataset.wpCat as StripCat | undefined;
      if (!cat || cat === this.activeCat) return;
      this.activeCat = cat;
      this.patchStripState();
    });

    // 委托点击各个轨道卡片（零重建 DOM，原地切换 .active）
    wrap.querySelector('#wpStripPanels')?.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const cfg = cockpitStore.getState().config;

      const presetBtn = target.closest<HTMLButtonElement>('[data-wp-preset]');
      if (presetBtn) {
        const wp = presetBtn.dataset.wpPreset as Exclude<WallpaperPresetId, 'custom'>;
        this.opts.onUpdateWallpaper?.(buildPrimaryWallpaperPatch(cfg, { kind: 'preset', wallpaper: wp }));
        return;
      }

      const albumBtn = target.closest<HTMLButtonElement>('[data-wp-album-id]');
      if (albumBtn?.dataset.wpAlbumId) {
        this.opts.onUpdateWallpaper?.(buildPrimaryWallpaperPatch(cfg, { kind: 'album', photoId: albumBtn.dataset.wpAlbumId }));
        return;
      }

      const carBtn = target.closest<HTMLButtonElement>('[data-wp-car-model]');
      if (carBtn?.dataset.wpCarModel) {
        const m = carBtn.dataset.wpCarModel as 'jiyue_07' | 'jiyue_01' | 'custom_glb';
        if (m === 'custom_glb' && !cockpitStore.getState().info?.customCarModelConfigured) {
          this.opts.showToast('请在手机 JY Cast「座舱 → 壁纸与特效」导入自定义极越 .glb 车模');
        }
        interactiveWallpaperManager.updateOptions({ carModel: m });
        this.opts.onUpdateWallpaper?.(buildPrimaryWallpaperPatch(cfg, { kind: 'scene', scene: 'car' }));
        this.patchStripState();
        return;
      }

      const sceneBtn = target.closest<HTMLButtonElement>('[data-wp-scene="html"]');
      if (sceneBtn) {
        this.opts.onUpdateWallpaper?.(buildPrimaryWallpaperPatch(cfg, { kind: 'scene', scene: 'html' }));
        return;
      }

      const ambBtn = target.closest<HTMLButtonElement>('[data-wp-ambient]');
      if (ambBtn?.dataset.wpAmbient) {
        const ov = ambBtn.dataset.wpAmbient as AmbientOverlayId;
        this.opts.onUpdateWallpaper?.(buildPrimaryWallpaperPatch(cfg, { kind: 'ambient', overlay: ov }));
        this.patchStripState();
      }
    });
  }

  /**
   * 仅原地更新选中态、面板显隐与内联参数条（零全量重建，零闪烁）
   */
  private patchStripState(): void {
    const wrap = this.stripBackdrop;
    if (!wrap) return;

    const st = cockpitStore.getState();
    const cfg = st.config;
    const info = st.info;
    const album = getWallpaperAlbum();
    const iaOpts = interactiveWallpaperManager.getOptions();
    const isLight = getActiveWebTheme() === 'light';
    const isScene = isStandaloneSceneOverlay(cfg.interactiveOverlay);
    const activeAlbumId = cfg.activeWallpaperId || album[0]?.id || '';

    // 1. 分类胶囊显隐与角标
    wrap.querySelectorAll<HTMLButtonElement>('[data-wp-cat]').forEach((b) => {
      b.classList.toggle('active', b.dataset.wpCat === this.activeCat);
    });
    const albumLbl = wrap.querySelector('#wpCatAlbumLbl');
    if (albumLbl) albumLbl.textContent = album.length > 0 ? `相册 (${album.length})` : '相册';
    const ambLbl = wrap.querySelector('#wpCatAmbientLbl');
    if (ambLbl) ambLbl.textContent = isAmbientOverlay(cfg.interactiveOverlay) ? '氛围叠层 · 开' : '氛围叠层';

    wrap.querySelectorAll<HTMLElement>('[data-cat-panel]').forEach((panel) => {
      panel.style.display = panel.dataset.catPanel === this.activeCat ? 'flex' : 'none';
    });

    // 2. 主题变化时仅更新缩略图背景（不重建节点）
    wrap.querySelectorAll<HTMLElement>('.wp-strip-thumb[data-dark-bg]').forEach((el) => {
      const nextBg = isLight ? el.dataset.lightBg : el.dataset.darkBg;
      if (nextBg && el.style.background !== nextBg) {
        el.style.background = nextBg;
      }
    });

    // 3. 精准更新每个轨道的 .active
    wrap.querySelectorAll<HTMLButtonElement>('[data-wp-preset]').forEach((b) => {
      b.classList.toggle('active', !isScene && cfg.wallpaper === b.dataset.wpPreset);
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-wp-album-id]').forEach((b) => {
      b.classList.toggle('active', !isScene && cfg.wallpaper === 'custom' && b.dataset.wpAlbumId === activeAlbumId);
    });
    wrap.querySelectorAll<HTMLButtonElement>('[data-wp-car-model]').forEach((b) => {
      b.classList.toggle('active', cfg.interactiveOverlay === 'car' && iaOpts.carModel === b.dataset.wpCarModel);
    });
    const custom3dName = wrap.querySelector('#wpStripCustom3dName');
    if (custom3dName) {
      custom3dName.textContent = info?.customCarModelConfigured
        ? info.customCarModelName || '自定义 3D 模型'
        : '自定义 3D 模型（未导入）';
    }
    wrap.querySelector('#wpStripHtmlCard')?.classList.toggle('active', cfg.interactiveOverlay === 'html');
    const htmlName = wrap.querySelector('#wpStripHtmlName');
    if (htmlName) {
      htmlName.textContent = info?.interactiveHtmlConfigured
        ? info.interactiveHtmlName || '自定义 HTML 活壁纸'
        : '内置 HTML 透明叠加示例';
    }
    wrap.querySelectorAll<HTMLButtonElement>('[data-wp-ambient]').forEach((b) => {
      const targetOv = b.dataset.wpAmbient;
      const effectiveAmb = isAmbientOverlay(cfg.interactiveOverlay) ? cfg.interactiveOverlay : 'none';
      b.classList.toggle('active', effectiveAmb === targetOv);
    });

    // 4. 内联核心参数条（仅在当前分类有核心快捷参数时展示）
    this.patchInlineSubbar(wrap, cfg, iaOpts);
  }

  private patchInlineSubbar(
    wrap: HTMLElement,
    cfg: PortalConfig,
    iaOpts: ReturnType<typeof interactiveWallpaperManager.getOptions>
  ): void {
    const subbar = wrap.querySelector('#wpStripSubbar') as HTMLElement;
    if (!subbar) return;

    let mode = '';
    if (this.activeCat === 'ambient' && cfg.interactiveOverlay === 'weather') mode = 'weather';
    else if (this.activeCat === 'ambient' && cfg.interactiveOverlay === 'music') mode = 'music';
    else if (this.activeCat === 'car' && cfg.interactiveOverlay === 'car') mode = 'car';

    if (!mode) {
      subbar.style.display = 'none';
      subbar.dataset.subMode = '';
      return;
    }

    subbar.style.display = 'flex';
    // 仅当子模式切换时才生成按钮骨架；点击按钮时原地切换 .active 零闪屏
    if (subbar.dataset.subMode !== mode) {
      subbar.dataset.subMode = mode;
      if (mode === 'weather') {
        subbar.innerHTML =
          `<span class="wp-sub-tag">天气效果</span>` +
          WEATHER_MODE_OPTIONS.map(
            (w) => `<button class="wp-pill-btn sm" data-sub-weather="${w.id}" type="button">${w.label}</button>`
          ).join('') +
          `<button class="wp-pill-btn sm" id="wpSubFogReset" type="button">重新起雾</button>`;
        subbar.onclick = (ev) => {
          const t = ev.target as HTMLElement;
          const wb = t.closest<HTMLButtonElement>('[data-sub-weather]');
          if (wb?.dataset.subWeather) {
            interactiveWallpaperManager.updateOptions({
              weatherMode: wb.dataset.subWeather as typeof iaOpts.weatherMode
            });
            this.patchInlineSubbarStates(subbar);
            return;
          }
          if (t.closest('#wpSubFogReset')) {
            interactiveWallpaperManager.resetWeatherFog();
            this.opts.showToast('水雾已重新凝结');
          }
        };
      } else if (mode === 'music') {
        subbar.innerHTML =
          `<span class="wp-sub-tag">灯效样式</span>` +
          MUSIC_STYLE_OPTIONS.map(
            (s) => `<button class="wp-pill-btn sm" data-sub-mstyle="${s.id}" type="button">${s.label}</button>`
          ).join('') +
          `<span class="wp-sub-sep"></span><span class="wp-sub-tag">配色</span>` +
          MUSIC_PALETTE_OPTIONS.map(
            (p) => `<button class="wp-pill-btn sm" data-sub-mpal="${p.id}" type="button">${p.label}</button>`
          ).join('');
        subbar.onclick = (ev) => {
          const t = ev.target as HTMLElement;
          const sb = t.closest<HTMLButtonElement>('[data-sub-mstyle]');
          if (sb?.dataset.subMstyle) {
            interactiveWallpaperManager.updateOptions({
              musicStyle: sb.dataset.subMstyle as typeof iaOpts.musicStyle
            });
            this.patchInlineSubbarStates(subbar);
            return;
          }
          const pb = t.closest<HTMLButtonElement>('[data-sub-mpal]');
          if (pb?.dataset.subMpal) {
            interactiveWallpaperManager.updateOptions({
              musicPalette: pb.dataset.subMpal as typeof iaOpts.musicPalette
            });
            this.patchInlineSubbarStates(subbar);
          }
        };
      } else if (mode === 'car') {
        subbar.innerHTML =
          `<span class="wp-sub-tag">车漆</span>` +
          CAR_COLOR_OPTIONS.map(
            (c) => `<button class="wp-pill-btn sm" data-sub-ccolor="${c.id}" type="button">${c.label}</button>`
          ).join('') +
          `<span class="wp-sub-sep"></span>` +
          `<button class="wp-pill-btn sm" data-sub-ctoggle="carLights" type="button">车灯</button>` +
          `<button class="wp-pill-btn sm" data-sub-ctoggle="carAiPulse" type="button">AI灯语</button>` +
          `<button class="wp-pill-btn sm" data-sub-ctoggle="carSpoilerUp" type="button">尾翼</button>` +
          `<button class="wp-pill-btn sm" data-sub-cbg="toggle" type="button">影棚底</button>`;
        subbar.onclick = (ev) => {
          const t = ev.target as HTMLElement;
          const cb = t.closest<HTMLButtonElement>('[data-sub-ccolor]');
          if (cb?.dataset.subCcolor) {
            interactiveWallpaperManager.updateOptions({
              carColor: cb.dataset.subCcolor as typeof iaOpts.carColor
            });
            this.patchInlineSubbarStates(subbar);
            return;
          }
          const tb = t.closest<HTMLButtonElement>('[data-sub-ctoggle]');
          if (tb?.dataset.subCtoggle) {
            const k = tb.dataset.subCtoggle as 'carLights' | 'carAiPulse' | 'carSpoilerUp';
            const cur = interactiveWallpaperManager.getOptions();
            interactiveWallpaperManager.updateOptions({ [k]: !cur[k] });
            this.patchInlineSubbarStates(subbar);
            return;
          }
          if (t.closest('[data-sub-cbg]')) {
            const cur = interactiveWallpaperManager.getOptions();
            interactiveWallpaperManager.updateOptions({
              carBackdrop: cur.carBackdrop === 'studio' ? 'transparent' : 'studio'
            });
            this.patchInlineSubbarStates(subbar);
          }
        };
      }
    }

    this.patchInlineSubbarStates(subbar);
  }

  private patchInlineSubbarStates(subbar: HTMLElement): void {
    const o = interactiveWallpaperManager.getOptions();
    subbar.querySelectorAll<HTMLButtonElement>('[data-sub-weather]').forEach((b) => {
      b.classList.toggle('active', b.dataset.subWeather === o.weatherMode);
    });
    const fogBtn = subbar.querySelector('#wpSubFogReset') as HTMLElement | null;
    if (fogBtn) fogBtn.style.display = o.weatherMode === 'rain' ? 'inline-flex' : 'none';

    subbar.querySelectorAll<HTMLButtonElement>('[data-sub-mstyle]').forEach((b) => {
      b.classList.toggle('active', b.dataset.subMstyle === o.musicStyle);
    });
    subbar.querySelectorAll<HTMLButtonElement>('[data-sub-mpal]').forEach((b) => {
      b.classList.toggle('active', b.dataset.subMpal === o.musicPalette);
    });
    subbar.querySelectorAll<HTMLButtonElement>('[data-sub-ccolor]').forEach((b) => {
      b.classList.toggle('active', b.dataset.subCcolor === o.carColor);
    });
    subbar.querySelectorAll<HTMLButtonElement>('[data-sub-ctoggle]').forEach((b) => {
      const k = b.dataset.subCtoggle as 'carLights' | 'carAiPulse' | 'carSpoilerUp';
      b.classList.toggle('active', Boolean(o[k]));
    });
    const bgBtn = subbar.querySelector('[data-sub-cbg]') as HTMLButtonElement | null;
    if (bgBtn) {
      bgBtn.classList.toggle('active', o.carBackdrop === 'studio');
      bgBtn.textContent = o.carBackdrop === 'studio' ? '暗黑影棚底' : '透明叠壁纸';
    }
  }

  /**
   * 展开的 2-Tab 完整参数设置弹窗（Mount-Once 零闪屏补丁）
   */
  openSettingsModal(): void {
    this.closeSettings(false);
    const overlay = document.createElement('div');
    overlay.id = 'portalWpSettingsModal';
    overlay.className = 'cos-modal-backdrop';
    overlay.innerHTML = `
      <div class="cos-modal-card wp-modal-card wp-settings-card">
        <div class="cos-modal-head">
          <div class="cos-modal-title jy-inline-label">${jyIcon('tune', 20)}<span>壁纸与息屏相框设置</span></div>
          <button class="cast-pop-close" id="wpSetCloseBtn" aria-label="关闭">✕</button>
        </div>

        <div class="wp-modal-tabs wp-modal-tabs-2" role="tablist">
          <button class="wp-modal-tab" data-wpset-tab="wallpaper" role="tab">${jyIcon('wallpaper', 16)}<span>外观与壁纸参数</span></button>
          <button class="wp-modal-tab" data-wpset-tab="frame" role="tab">${jyIcon('clock', 16)}<span>息屏相框</span></button>
        </div>

        <div class="wp-modal-tab-body">
          <div data-wpset-panel="wallpaper">
            <div class="wp-controls-bar wp-pf-settings-bar">
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">${jyIcon('sparkle', 15)}<span>座舱主题</span></span>
                <div class="wp-dim-pills">
                  ${WEB_THEMES.map(
                    (t) => `<button class="wp-pill-btn" data-set-theme="${t.id}" title="${escapeAttr(t.shortDesc)}" type="button">${escapeHtml(t.label)}</button>`
                  ).join('')}
                </div>
              </div>
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">${jyIcon('portal', 15)}<span>悬浮栏位置（也可直接拖动停靠）</span></span>
                <div class="wp-dim-pills">
                  ${DOCK_POSITIONS.map(
                    (p) => `<button class="wp-pill-btn" data-set-dockpos="${p.id}" type="button">${escapeHtml(p.label)}</button>`
                  ).join('')}
                </div>
              </div>
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">背景压暗蒙层</span>
                <div class="wp-dim-pills">
                  <button class="wp-pill-btn" data-set-dim="30" type="button">清透 30%</button>
                  <button class="wp-pill-btn" data-set-dim="45" type="button">适中 45%</button>
                  <button class="wp-pill-btn" data-set-dim="65" type="button">深邃 65%</button>
                </div>
              </div>
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">动态与轮播</span>
                <div class="wp-dim-pills">
                  <button class="wp-pill-btn" id="wpSetLiveMotionBtn" type="button"></button>
                  <button class="wp-pill-btn" id="wpSetAutoRotateBtn" type="button"></button>
                </div>
              </div>
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">RGB 律动强度 · 3D 影棚光感</span>
                <div class="wp-dim-pills">
                  <button class="wp-pill-btn" data-set-mint="0.58" type="button">律动柔和</button>
                  <button class="wp-pill-btn" data-set-mint="0.85" type="button">律动标准</button>
                  <button class="wp-pill-btn" data-set-mint="1.0" type="button">律动炫彩</button>
                  ${CAR_STUDIO_LIGHTING_OPTIONS.map(
                    (l) => `<button class="wp-pill-btn" data-set-clight="${l.id}" type="button">${escapeHtml(l.label)}</button>`
                  ).join('')}
                  <button class="wp-pill-btn" id="wpSetWindBtn" type="button"></button>
                </div>
              </div>
            </div>
          </div>

          <div data-wpset-panel="frame" style="display:none;">
            <div class="wp-controls-bar wp-pf-settings-bar">
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">息屏相框版式（叠加雨雾/RGB 时同样生效）</span>
                <div class="wp-dim-pills">
                  ${PHOTO_FRAME_LAYOUTS.map(
                    (l) => `<button class="wp-pill-btn" data-set-pflayout="${l.id}" type="button">${escapeHtml(l.label)}</button>`
                  ).join('')}
                </div>
              </div>
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">相框切图间隔</span>
                <div class="wp-dim-pills">
                  ${PHOTO_FRAME_INTERVALS.map(
                    (iv) => `<button class="wp-pill-btn" data-set-pfint="${iv.sec}" type="button">${escapeHtml(iv.label)}</button>`
                  ).join('')}
                </div>
              </div>
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">待机无操作自动进入相框</span>
                <div class="wp-dim-pills">
                  ${PHOTO_FRAME_IDLE_OPTIONS.map(
                    (opt) => `<button class="wp-pill-btn" data-set-pfidle="${opt.min}" type="button">${escapeHtml(opt.label)}</button>`
                  ).join('')}
                </div>
              </div>
              <div class="wp-ctrl-group">
                <span class="wp-ctrl-label">LTPO OLED 防烧屏保护</span>
                <div class="wp-dim-pills">
                  <button class="wp-pill-btn" id="wpSetGuardBtn" type="button"></button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="cos-modal-actions wp-modal-foot">
          <button class="btn" id="wpSetBackStripBtn" style="height:46px;padding:0 18px;font-size:14px;">← 返回快捷预览条</button>
          <button class="cos-primary-btn wp-clock-launch-primary" id="wpSetLaunchFrameBtn">${jyIcon('clock', 18)}<span>立即进入息屏相框</span></button>
          <button class="btn" id="wpSetDoneBtn" style="height:46px;padding:0 22px;font-size:14px;">完成</button>
        </div>
      </div>
    `;

    document.body.appendChild(overlay);
    this.settingsModal = overlay;

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.closeSettings(true);
    });
    overlay.querySelector('#wpSetCloseBtn')?.addEventListener('click', () => this.closeSettings(true));
    overlay.querySelector('#wpSetDoneBtn')?.addEventListener('click', () => this.closeSettings(true));
    overlay.querySelector('#wpSetBackStripBtn')?.addEventListener('click', () => {
      this.closeSettings(false);
      this.openStrip();
    });
    overlay.querySelector('#wpSetLaunchFrameBtn')?.addEventListener('click', () => {
      this.closeSettings(false);
      this.opts.onOpenPhotoFrame();
    });

    overlay.addEventListener('click', (ev) => {
      const t = ev.target as HTMLElement;

      const tabBtn = t.closest<HTMLButtonElement>('[data-wpset-tab]');
      if (tabBtn?.dataset.wpsetTab) {
        this.activeSettingsTab = tabBtn.dataset.wpsetTab as SettingsTab;
        this.patchSettingsModal();
        return;
      }

      const themeBtn = t.closest<HTMLButtonElement>('[data-set-theme]');
      if (themeBtn?.dataset.setTheme) {
        const nextTheme = themeBtn.dataset.setTheme as WebTheme;
        if (this.opts.onSelectTheme) this.opts.onSelectTheme(nextTheme);
        else applyWebTheme(nextTheme, true);
        this.patchSettingsModal();
        return;
      }

      const dockPosBtn = t.closest<HTMLButtonElement>('[data-set-dockpos]');
      if (dockPosBtn?.dataset.setDockpos) {
        const nextPos = dockPosBtn.dataset.setDockpos as DockPosition;
        applyDockPosition(nextPos, true);
        this.patchSettingsModal();
        return;
      }

      const dimBtn = t.closest<HTMLButtonElement>('[data-set-dim]');
      if (dimBtn?.dataset.setDim) {
        this.opts.onUpdateWallpaper?.({ wallpaperDim: Number(dimBtn.dataset.setDim) });
        this.patchSettingsModal();
        return;
      }

      if (t.closest('#wpSetLiveMotionBtn')) {
        const next = !getWallpaperLiveMotion();
        setWallpaperLiveMotion(next);
        this.opts.showToast(next ? '已开启预设动态流光' : '已切换为静谧 LTPO 省电态');
        this.patchSettingsModal();
        return;
      }

      if (t.closest('#wpSetAutoRotateBtn')) {
        const next = !getWallpaperAutoRotate();
        setWallpaperAutoRotate(next);
        this.opts.showToast(next ? '已开启每 5 分钟壁纸自动轮播' : '已关闭壁纸自动轮播');
        this.patchSettingsModal();
        return;
      }

      const mintBtn = t.closest<HTMLButtonElement>('[data-set-mint]');
      if (mintBtn?.dataset.setMint) {
        interactiveWallpaperManager.updateOptions({ musicIntensity: Number(mintBtn.dataset.setMint) });
        this.patchSettingsModal();
        return;
      }

      const clightBtn = t.closest<HTMLButtonElement>('[data-set-clight]');
      if (clightBtn?.dataset.setClight) {
        interactiveWallpaperManager.updateOptions({
          carStudioLighting: clightBtn.dataset.setClight as 'cyber_night' | 'glacier_day' | 'sunset_gold'
        });
        this.patchSettingsModal();
        return;
      }

      if (t.closest('#wpSetWindBtn')) {
        const cur = interactiveWallpaperManager.getOptions();
        interactiveWallpaperManager.updateOptions({ carWindTunnel: !cur.carWindTunnel });
        this.patchSettingsModal();
        return;
      }

      const pfLayoutBtn = t.closest<HTMLButtonElement>('[data-set-pflayout]');
      if (pfLayoutBtn?.dataset.setPflayout) {
        this.opts.photoFrame.updatePrefs({ layout: pfLayoutBtn.dataset.setPflayout as PhotoFrameLayout });
        this.patchSettingsModal();
        return;
      }

      const pfIntBtn = t.closest<HTMLButtonElement>('[data-set-pfint]');
      if (pfIntBtn?.dataset.setPfint) {
        this.opts.photoFrame.updatePrefs({ intervalSec: Number(pfIntBtn.dataset.setPfint) as PhotoFrameIntervalSec });
        this.patchSettingsModal();
        return;
      }

      const pfIdleBtn = t.closest<HTMLButtonElement>('[data-set-pfidle]');
      if (pfIdleBtn?.dataset.setPfidle) {
        const min = Number(pfIdleBtn.dataset.setPfidle) as PhotoFrameIdleMin;
        this.opts.photoFrame.updatePrefs({ idleAutoEnterMin: min });
        this.opts.onResetIdleTimer();
        this.opts.showToast(min > 0 ? `待机 ${min} 分钟后自动进入息屏相框` : '已关闭自动进入息屏相框');
        this.patchSettingsModal();
        return;
      }

      if (t.closest('#wpSetGuardBtn')) {
        const next = !cockpitStore.getState().config.wallpaperBurnInGuard;
        this.opts.onUpdateWallpaper?.({ wallpaperBurnInGuard: next });
        this.opts.showToast(next ? '已开启 LTPO 像素微移防烧屏' : '已关闭壁纸防烧屏保护');
        this.patchSettingsModal();
      }
    });

    this.patchSettingsModal();
    this.unsubSettings?.();
    this.unsubSettings = cockpitStore.subscribe(['theme', 'wallpaper'], () => this.patchSettingsModal());
    this.unsubDockPos?.();
    this.unsubDockPos = subscribeDockPosition(() => this.patchSettingsModal());
  }

  closeSettings(animated = true): void {
    this.unsubSettings?.();
    this.unsubSettings = null;
    this.unsubDockPos?.();
    this.unsubDockPos = null;
    const el = this.settingsModal;
    this.settingsModal = null;
    if (!el) return;
    if (animated) closeOverlayAnimated(el);
    else el.remove();
  }

  private patchSettingsModal(): void {
    const el = this.settingsModal;
    if (!el) return;
    const cfg = cockpitStore.getState().config;
    const activeTheme = getActiveWebTheme();
    const liveMotion = getWallpaperLiveMotion();
    const autoRotate = getWallpaperAutoRotate();
    const ia = interactiveWallpaperManager.getOptions();
    const pf = this.opts.photoFrame.getPrefs();

    el.querySelectorAll<HTMLButtonElement>('[data-wpset-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.wpsetTab === this.activeSettingsTab);
    });
    el.querySelectorAll<HTMLElement>('[data-wpset-panel]').forEach((p) => {
      p.style.display = p.dataset.wpsetPanel === this.activeSettingsTab ? 'block' : 'none';
    });

    el.querySelectorAll<HTMLButtonElement>('[data-set-theme]').forEach((b) => {
      b.classList.toggle('active', b.dataset.setTheme === activeTheme);
    });
    const activeDockPos = getActiveDockPosition();
    el.querySelectorAll<HTMLButtonElement>('[data-set-dockpos]').forEach((b) => {
      b.classList.toggle('active', b.dataset.setDockpos === activeDockPos);
    });
    el.querySelectorAll<HTMLButtonElement>('[data-set-dim]').forEach((b) => {
      const d = Number(b.dataset.setDim);
      const match =
        (d === 30 && cfg.wallpaperDim <= 35) ||
        (d === 45 && cfg.wallpaperDim > 35 && cfg.wallpaperDim < 58) ||
        (d === 65 && cfg.wallpaperDim >= 58);
      b.classList.toggle('active', match);
    });

    const liveBtn = el.querySelector('#wpSetLiveMotionBtn');
    if (liveBtn) {
      liveBtn.classList.toggle('active', liveMotion);
      liveBtn.innerHTML = `${jyIcon('sparkle', 15)}<span>预设流光：${liveMotion ? '开' : '关'}</span>`;
    }
    const rotBtn = el.querySelector('#wpSetAutoRotateBtn');
    if (rotBtn) {
      rotBtn.classList.toggle('active', autoRotate);
      rotBtn.innerHTML = `${jyIcon('refresh', 15)}<span>5 分钟轮播：${autoRotate ? '开' : '关'}</span>`;
    }

    el.querySelectorAll<HTMLButtonElement>('[data-set-mint]').forEach((b) => {
      const v = Number(b.dataset.setMint);
      const match =
        (v <= 0.65 && ia.musicIntensity <= 0.65) ||
        (v > 0.65 && v < 0.92 && ia.musicIntensity > 0.65 && ia.musicIntensity < 0.92) ||
        (v >= 0.92 && ia.musicIntensity >= 0.92);
      b.classList.toggle('active', match);
    });
    el.querySelectorAll<HTMLButtonElement>('[data-set-clight]').forEach((b) => {
      b.classList.toggle('active', b.dataset.setClight === ia.carStudioLighting);
    });
    const windBtn = el.querySelector('#wpSetWindBtn');
    if (windBtn) {
      windBtn.classList.toggle('active', ia.carWindTunnel);
      windBtn.textContent = `3D 风洞：${ia.carWindTunnel ? '开' : '关'}`;
    }

    el.querySelectorAll<HTMLButtonElement>('[data-set-pflayout]').forEach((b) => {
      b.classList.toggle('active', b.dataset.setPflayout === pf.layout);
    });
    el.querySelectorAll<HTMLButtonElement>('[data-set-pfint]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.setPfint) === pf.intervalSec);
    });
    el.querySelectorAll<HTMLButtonElement>('[data-set-pfidle]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.setPfidle) === pf.idleAutoEnterMin);
    });
    const guardBtn = el.querySelector('#wpSetGuardBtn');
    if (guardBtn) {
      guardBtn.classList.toggle('active', cfg.wallpaperBurnInGuard);
      guardBtn.innerHTML = `${jyIcon('shield', 15)}<span>像素微移防烧屏：${cfg.wallpaperBurnInGuard ? '已开启' : '已关闭'}</span>`;
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] || c));
}

function escapeAttr(s: string): string {
  return escapeHtml(s);
}
