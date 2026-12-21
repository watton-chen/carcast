import type { MusicVisualizerPalette, MusicVisualizerStyle, NowPlayingInfo } from '../types';
import type { WebTheme } from './theme';

export const MUSIC_STYLE_OPTIONS: ReadonlyArray<{ id: MusicVisualizerStyle; label: string; desc: string }> = [
  { id: 'rgb_border', label: 'RGB 四周氛围灯', desc: '贴边流光灯槽随音乐呼吸跑马' },
  { id: 'rgb_led_bar', label: 'RGB 悬浮灯条', desc: '底部 48 段 LED 频谱 + 峰值帽倒影' },
  { id: 'side_pillars', label: '双侧对称光柱', desc: '屏幕左右边对称律动不遮挡卡片' },
  { id: 'vinyl_halo', label: '液态声波光环', desc: '封面取色多谐波有机声波圆环' },
  { id: 'silk_wave', label: '底部丝绸声波', desc: '多层透明丝绸示波曲线柔和起伏' }
];

export const MUSIC_PALETTE_OPTIONS: ReadonlyArray<{ id: MusicVisualizerPalette; label: string }> = [
  { id: 'rainbow_rgb', label: '幻彩 RGB' },
  { id: 'cover_sync', label: '封面取色' },
  { id: 'jiyue_purple', label: '极越紫电' },
  { id: 'ice_cyan', label: '冰蓝极光' },
  { id: 'sunset_gold', label: '落日暖金' }
];

interface PulseRing {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

/**
 * 透明叠加式五样式 RGB 音乐律动引擎（可叠加在任意照片/视频/预设壁纸与息屏相框之上）
 */
export class MusicVisualizerOverlay {
  private readonly barCount = 48;
  private readonly levels = new Float32Array(48);
  private readonly peaks = new Float32Array(48);
  private readonly peakVel = new Float32Array(48);
  private pulses: PulseRing[] = [];

  private primaryRgb: [number, number, number] = [139, 92, 246];
  private secondaryRgb: [number, number, number] = [56, 189, 248];
  private targetPrimary: [number, number, number] = [139, 92, 246];
  private targetSecondary: [number, number, number] = [56, 189, 248];
  private sampledArtworkUrl = '';
  private energy = 0.35;

  setNowPlaying(info: NowPlayingInfo | null): void {
    const art = info?.active && info.artworkUrl ? info.artworkUrl : '';
    if (art && art !== this.sampledArtworkUrl) {
      this.sampledArtworkUrl = art;
      this.sampleArtwork(art);
    } else if (!art && this.sampledArtworkUrl) {
      this.sampledArtworkUrl = '';
      this.targetPrimary = [139, 92, 246];
      this.targetSecondary = [56, 189, 248];
    }
  }

  triggerPulse(x: number, y: number): void {
    this.pulses.push({ x, y, r: 16, maxR: 280, alpha: 0.85 });
    if (this.pulses.length > 10) this.pulses.shift();
    this.energy = Math.min(1.3, this.energy + 0.38);
  }

  render(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    dt: number,
    style: MusicVisualizerStyle,
    palette: MusicVisualizerPalette,
    intensity: number,
    theme: WebTheme,
    nowPlaying: NowPlayingInfo | null
  ): void {
    // 透明清空：严格保留底下用户的照片 / 视频 / 预设壁纸
    ctx.clearRect(0, 0, w, h);

    const playing = Boolean(nowPlaying?.active && nowPlaying.playing);
    const hasTrack = Boolean(nowPlaying?.active);
    const targetE = playing ? 0.96 : hasTrack ? 0.44 : 0.36;
    this.energy += (targetE - this.energy) * Math.min(1, dt * 3.8);

    // 封面颜色平滑插值
    const cLerp = Math.min(1, dt * 2.6);
    for (let i = 0; i < 3; i++) {
      this.primaryRgb[i] += (this.targetPrimary[i] - this.primaryRgb[i]) * cLerp;
      this.secondaryRgb[i] += (this.targetSecondary[i] - this.secondaryRgb[i]) * cLerp;
    }

    this.stepSpectrum(t, dt, playing);

    const strength = Math.max(0.35, Math.min(1.0, intensity)) * (theme === 'light' ? 0.86 : 1.0);
    switch (style) {
      case 'rgb_border':
        this.drawRgbBorder(ctx, w, h, t, palette, strength, playing);
        break;
      case 'rgb_led_bar':
        this.drawRgbLedBar(ctx, w, h, t, palette, strength, theme);
        break;
      case 'side_pillars':
        this.drawSidePillars(ctx, w, h, t, palette, strength);
        break;
      case 'vinyl_halo':
        this.drawVinylHalo(ctx, w, h, t, palette, strength, theme);
        break;
      case 'silk_wave':
        this.drawSilkWave(ctx, w, h, t, palette, strength);
        break;
    }

    // 轻触产生的声波脉冲环
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      p.r += (p.maxR - p.r) * Math.min(0.24, dt * 4.5) + 2.2;
      p.alpha *= Math.pow(0.92, dt * 60);
      if (p.alpha < 0.02) {
        this.pulses.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.strokeStyle = this.colorAt(0.3 + i * 0.12, t, palette, p.alpha * strength);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private stepSpectrum(t: number, dt: number, playing: boolean): void {
    const speed = playing ? 1.0 : 0.32;
    const kick = playing ? Math.pow(Math.max(0, Math.sin(t * 4.2)), 4) * 0.42 : 0.08 * Math.sin(t * 1.4);
    for (let i = 0; i < this.barCount; i++) {
      const u = i / (this.barCount - 1);
      const centerBoost = 1.0 - Math.abs(u - 0.5) * 0.65;
      const bass = Math.exp(-u * 4.2) * kick;
      const mid =
        (0.5 + 0.5 * Math.sin(i * 0.42 + t * 5.2 * speed)) *
        (0.5 + 0.5 * Math.cos(i * 0.27 - t * 3.1 * speed)) *
        centerBoost;
      const shimmer = 0.16 * (0.5 + 0.5 * Math.sin(i * 1.15 - t * 8.4 * speed));
      const target = Math.min(1.0, (0.14 + bass + mid * 0.68 + shimmer) * this.energy);

      const cur = this.levels[i];
      this.levels[i] = target > cur ? cur + (target - cur) * Math.min(1, dt * 16) : cur + (target - cur) * Math.min(1, dt * 6.5);

      if (this.levels[i] >= this.peaks[i]) {
        this.peaks[i] = this.levels[i];
        this.peakVel[i] = 0;
      } else {
        this.peakVel[i] += dt * 1.15;
        this.peaks[i] = Math.max(this.levels[i], this.peaks[i] - this.peakVel[i] * dt);
      }
    }
  }

  private colorAt(norm: number, t: number, palette: MusicVisualizerPalette, alpha: number): string {
    const a = Math.max(0, Math.min(1, alpha)).toFixed(3);
    if (palette === 'rainbow_rgb') {
      const hue = ((norm * 300 + t * 56) % 360 + 360) % 360;
      return `hsla(${hue.toFixed(1)}, 96%, 62%, ${a})`;
    }
    if (palette === 'cover_sync') {
      const mix = 0.5 + 0.5 * Math.sin(norm * Math.PI * 2 + t * 1.1);
      const r = Math.round(this.primaryRgb[0] * (1 - mix) + this.secondaryRgb[0] * mix);
      const g = Math.round(this.primaryRgb[1] * (1 - mix) + this.secondaryRgb[1] * mix);
      const b = Math.round(this.primaryRgb[2] * (1 - mix) + this.secondaryRgb[2] * mix);
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    if (palette === 'jiyue_purple') {
      const hue = 258 + Math.sin(norm * Math.PI * 2 + t * 1.3) * 32;
      return `hsla(${hue.toFixed(1)}, 92%, 66%, ${a})`;
    }
    if (palette === 'ice_cyan') {
      const hue = 192 + Math.sin(norm * Math.PI * 2 + t * 1.2) * 26;
      return `hsla(${hue.toFixed(1)}, 94%, 64%, ${a})`;
    }
    // sunset_gold
    const hue = 22 + Math.sin(norm * Math.PI * 2 + t * 1.1) * 24;
    return `hsla(${hue.toFixed(1)}, 96%, 60%, ${a})`;
  }

  // ==================== 样式 1：四周 RGB 流光氛围灯条 ====================
  private drawRgbBorder(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    palette: MusicVisualizerPalette,
    strength: number,
    playing: boolean
  ): void {
    const beat = this.levels[4] * 0.5 + this.levels[12] * 0.5;
    const glowSpan = (44 + beat * 54) * strength;
    const coreThick = 3.5 + beat * 3.0;
    const segs = 28;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 上、下两条连续 RGB 漫反射灯带
    for (let i = 0; i < segs; i++) {
      const u0 = i / segs;
      const u1 = (i + 1) / segs;
      const x0 = u0 * w;
      const segW = (u1 - u0) * w + 1.5;
      const lv = this.levels[Math.min(this.barCount - 1, Math.floor(u0 * this.barCount))];
      const localSpan = glowSpan * (0.72 + lv * 0.58);

      const topCol = this.colorAt(u0, t, palette, (0.42 + lv * 0.44) * strength);
      const topG = ctx.createLinearGradient(0, 0, 0, localSpan);
      topG.addColorStop(0, topCol);
      topG.addColorStop(0.24, this.colorAt(u0, t, palette, (0.18 + lv * 0.16) * strength));
      topG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topG;
      ctx.fillRect(x0, 0, segW, localSpan);

      const botCol = this.colorAt(1 - u0 + 0.35, t, palette, (0.46 + lv * 0.46) * strength);
      const botG = ctx.createLinearGradient(0, h, 0, h - localSpan * 1.15);
      botG.addColorStop(0, botCol);
      botG.addColorStop(0.24, this.colorAt(1 - u0 + 0.35, t, palette, (0.20 + lv * 0.18) * strength));
      botG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = botG;
      ctx.fillRect(x0, h - localSpan * 1.15, segW, localSpan * 1.15);

      // 高亮贴边灯管内芯
      ctx.fillStyle = this.colorAt(u0, t, palette, (playing ? 0.92 : 0.65) * strength);
      ctx.fillRect(x0, 0, segW, coreThick);
      ctx.fillStyle = this.colorAt(1 - u0 + 0.35, t, palette, (playing ? 0.92 : 0.65) * strength);
      ctx.fillRect(x0, h - coreThick, segW, coreThick);
    }

    // 左、右两条 RGB 氛围灯带
    const vSegs = 16;
    for (let i = 0; i < vSegs; i++) {
      const v0 = i / vSegs;
      const v1 = (i + 1) / vSegs;
      const y0 = v0 * h;
      const segH = (v1 - v0) * h + 1.5;
      const lv = this.levels[Math.min(this.barCount - 1, Math.floor(v0 * this.barCount))];
      const localSpan = glowSpan * (0.76 + lv * 0.55);

      const leftG = ctx.createLinearGradient(0, 0, localSpan, 0);
      leftG.addColorStop(0, this.colorAt(v0 + 0.7, t, palette, (0.44 + lv * 0.42) * strength));
      leftG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = leftG;
      ctx.fillRect(0, y0, localSpan, segH);

      const rightG = ctx.createLinearGradient(w, 0, w - localSpan, 0);
      rightG.addColorStop(0, this.colorAt(1 - v0 + 0.2, t, palette, (0.44 + lv * 0.42) * strength));
      rightG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rightG;
      ctx.fillRect(w - localSpan, y0, localSpan, segH);

      ctx.fillStyle = this.colorAt(v0 + 0.7, t, palette, (playing ? 0.9 : 0.6) * strength);
      ctx.fillRect(0, y0, coreThick, segH);
      ctx.fillStyle = this.colorAt(1 - v0 + 0.2, t, palette, (playing ? 0.9 : 0.6) * strength);
      ctx.fillRect(w - coreThick, y0, coreThick, segH);
    }

    ctx.restore();
  }

  // ==================== 样式 2：底部 48 段悬浮 LED 频谱灯条 ====================
  private drawRgbLedBar(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    palette: MusicVisualizerPalette,
    strength: number,
    theme: WebTheme
  ): void {
    const padX = Math.max(48, w * 0.08);
    const usableW = w - padX * 2;
    const gap = 5;
    const barW = Math.max(6, (usableW - gap * (this.barCount - 1)) / this.barCount);
    const baseY = h - 34;
    const maxBarH = Math.min(220, h * 0.26);
    const cellH = 6;
    const cellGap = 3;
    const maxCells = Math.max(8, Math.floor(maxBarH / (cellH + cellGap)));

    ctx.save();
    // 底部柔和底光衬托
    const floorG = ctx.createLinearGradient(0, baseY - maxBarH * 0.6, 0, h);
    floorG.addColorStop(0, 'rgba(0,0,0,0)');
    floorG.addColorStop(1, theme === 'light' ? 'rgba(20,30,52,0.10)' : 'rgba(2,6,16,0.48)');
    ctx.fillStyle = floorG;
    ctx.fillRect(0, baseY - maxBarH * 0.6, w, h - (baseY - maxBarH * 0.6));

    for (let i = 0; i < this.barCount; i++) {
      const u = i / (this.barCount - 1);
      const x = padX + i * (barW + gap);
      const activeCells = Math.max(1, Math.round(this.levels[i] * maxCells));
      const peakCell = Math.min(maxCells, Math.round(this.peaks[i] * maxCells));

      for (let c = 0; c < activeCells; c++) {
        const y = baseY - (c + 1) * (cellH + cellGap);
        const ratio = c / maxCells;
        ctx.fillStyle = this.colorAt(u + ratio * 0.14, t, palette, (0.58 + ratio * 0.38) * strength);
        ctx.fillRect(x, y, barW, cellH);
      }

      // 独立高亮 Peak-Hold 峰值帽
      if (peakCell > 1) {
        const py = baseY - (peakCell + 1) * (cellH + cellGap);
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.92 * strength).toFixed(2)})`;
        ctx.fillRect(x, py, barW, 4);
      }

      // 底部玻璃微倒影
      const refH = Math.min(22, activeCells * 2.2);
      const refG = ctx.createLinearGradient(0, baseY + 4, 0, baseY + 4 + refH);
      refG.addColorStop(0, this.colorAt(u, t, palette, 0.28 * strength));
      refG.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = refG;
      ctx.fillRect(x, baseY + 4, barW, refH);
    }
    ctx.restore();
  }

  // ==================== 样式 3：双侧对称氛围光柱 ====================
  private drawSidePillars(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    palette: MusicVisualizerPalette,
    strength: number
  ): void {
    const count = 24;
    const padY = 56;
    const step = (h - padY * 2) / count;
    const maxLen = Math.min(180, w * 0.11);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      const y = padY + i * step;
      const lv = this.levels[Math.floor(u * (this.barCount - 1))];
      const len = (18 + lv * maxLen) * strength;
      const barH = Math.max(4, step * 0.48);

      const lg = ctx.createLinearGradient(0, y, len, y);
      lg.addColorStop(0, this.colorAt(u, t, palette, 0.9 * strength));
      lg.addColorStop(1, this.colorAt(u + 0.12, t, palette, 0.04));
      ctx.fillStyle = lg;
      ctx.fillRect(0, y, len, barH);

      const rg = ctx.createLinearGradient(w, y, w - len, y);
      rg.addColorStop(0, this.colorAt(1 - u + 0.3, t, palette, 0.9 * strength));
      rg.addColorStop(1, this.colorAt(1 - u + 0.42, t, palette, 0.04));
      ctx.fillStyle = rg;
      ctx.fillRect(w - len, y, len, barH);
    }
    ctx.restore();
  }

  // ==================== 样式 4：封面取色液态声波光环 ====================
  private drawVinylHalo(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    palette: MusicVisualizerPalette,
    strength: number,
    theme: WebTheme
  ): void {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const baseR = Math.min(w, h) * 0.28;

    ctx.save();
    ctx.globalCompositeOperation = theme === 'light' ? 'source-over' : 'lighter';

    const glow = ctx.createRadialGradient(cx, cy, baseR * 0.45, cx, cy, baseR * 1.9);
    glow.addColorStop(0, this.colorAt(0.15, t, palette, 0.24 * this.energy * strength));
    glow.addColorStop(0.55, this.colorAt(0.62, t, palette, 0.14 * this.energy * strength));
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    for (let ring = 0; ring < 2; ring++) {
      ctx.beginPath();
      const pts = 96;
      for (let i = 0; i <= pts; i++) {
        const u = i / pts;
        const a = u * Math.PI * 2 + t * (ring === 0 ? 0.22 : -0.16);
        const lv = this.levels[Math.floor((u * 2) % 1 * (this.barCount - 1))];
        const r = baseR * (0.92 + ring * 0.14) + lv * (48 + ring * 22) * strength;
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = this.colorAt(ring * 0.45, t, palette, (0.78 - ring * 0.24) * strength);
      ctx.lineWidth = ring === 0 ? 3.2 : 2.0;
      ctx.stroke();
    }
    ctx.restore();
  }

  // ==================== 样式 5：底部多层丝绸声波 ====================
  private drawSilkWave(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    t: number,
    palette: MusicVisualizerPalette,
    strength: number
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let layer = 0; layer < 3; layer++) {
      const baseY = h - 78 - layer * 24;
      const g = ctx.createLinearGradient(0, baseY - 110, 0, h);
      g.addColorStop(0, this.colorAt(layer * 0.28, t, palette, (0.44 - layer * 0.1) * strength));
      g.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.beginPath();
      ctx.moveTo(0, h);
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const lv = this.levels[Math.min(this.barCount - 1, Math.floor(u * this.barCount))];
        const wave = Math.sin(u * 9.0 + t * (2.6 + layer * 0.7) + layer) * (24 + lv * 72) * strength;
        ctx.lineTo(x, baseY - lv * 42 + wave);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();

      ctx.strokeStyle = this.colorAt(layer * 0.28 + 0.1, t, palette, (0.76 - layer * 0.16) * strength);
      ctx.lineWidth = 2.0;
      ctx.stroke();
    }
    ctx.restore();
  }

  private sampleArtwork(url: string): void {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = 16;
          c.height = 16;
          const sctx = c.getContext('2d');
          if (!sctx) return;
          sctx.drawImage(img, 0, 0, 16, 16);
          const data = sctx.getImageData(0, 0, 16, 16).data;
          let r1 = 0, g1 = 0, b1 = 0, c1 = 0;
          let r2 = 0, g2 = 0, b2 = 0, c2 = 0;
          for (let i = 0; i < data.length; i += 4) {
            const r = data[i], g = data[i + 1], b = data[i + 2];
            if (Math.max(r, g, b) - Math.min(r, g, b) < 20) continue;
            if (i < data.length / 2) { r1 += r; g1 += g; b1 += b; c1++; }
            else { r2 += r; g2 += g; b2 += b; c2++; }
          }
          if (c1 > 0) this.targetPrimary = [Math.min(255, Math.round(r1 / c1 * 1.15)), Math.min(255, Math.round(g1 / c1 * 1.15)), Math.min(255, Math.round(b1 / c1 * 1.15))];
          if (c2 > 0) this.targetSecondary = [Math.min(255, Math.round(r2 / c2 * 1.15)), Math.min(255, Math.round(g2 / c2 * 1.15)), Math.min(255, Math.round(b2 / c2 * 1.15))];
        } catch { /* ignore */ }
      };
      img.src = url;
    } catch { /* ignore */ }
  }
}
