import * as THREE from 'three';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type {
  CarStudioLighting,
  InteractiveCarColor,
  InteractiveWallpaperOptions,
  JiyueCarModelId
} from '../types';
import { appendPinQuery } from './auth';

export interface CarModelLoadStatus {
  state: 'idle' | 'loading' | 'ready' | 'error';
  progress?: number;
  detail?: string;
}

interface LoadedGlbBundle {
  group: THREE.Group;
  paintMats: THREE.MeshStandardMaterial[];
  caliperMats: THREE.MeshStandardMaterial[];
  frontLightMats: THREE.MeshStandardMaterial[];
  rearLightMats: THREE.MeshStandardMaterial[];
  aiLightMats: THREE.MeshStandardMaterial[];
  wheels: THREE.Object3D[];
  scaledX: number;
  scaledZ: number;
  triCount: number;
}

const BUILTIN_OFFICIAL_GLB_URLS: Record<'jiyue_07' | 'jiyue_01', string> = {
  jiyue_07: '/models/jiyue07.glb',
  jiyue_01: '/models/jiyue01.glb'
};

const BUILTIN_POSTER_URLS: Record<'jiyue_07' | 'jiyue_01', string> = {
  jiyue_07: '/assets/jiyue/jiyue_07.webp',
  jiyue_01: '/assets/jiyue/jiyue_01.webp'
};

export interface StudioLightingSpec {
  id: CarStudioLighting;
  label: string;
  exposure: number;
  bgHex: number;
  ambientHex: number;
  ambientIntensity: number;
  keyHex: number;
  keyIntensity: number;
  rimHex: number;
  rimIntensity: number;
  fillHex: number;
  fillIntensity: number;
  stripMainHex: number;
  stripSideHex: number;
  floorRingHex: number;
}

export const CAR_STUDIO_LIGHTING_SPECS: Record<CarStudioLighting, StudioLightingSpec> = {
  cyber_night: {
    id: 'cyber_night',
    label: '星夜展厅',
    exposure: 1.2,
    bgHex: 0x050914,
    ambientHex: 0xdbeafe,
    ambientIntensity: 0.44,
    keyHex: 0xffffff,
    keyIntensity: 2.25,
    rimHex: 0x7dd3fc,
    rimIntensity: 1.55,
    fillHex: 0xa855f7,
    fillIntensity: 1.35,
    stripMainHex: 0xf8fbff,
    stripSideHex: 0x7dd3fc,
    floorRingHex: 0x8b5cf6
  },
  glacier_day: {
    id: 'glacier_day',
    label: '冰川柔光',
    exposure: 1.28,
    bgHex: 0x0f172a,
    ambientHex: 0xf8fafc,
    ambientIntensity: 0.68,
    keyHex: 0xffffff,
    keyIntensity: 2.55,
    rimHex: 0xbae6fd,
    rimIntensity: 1.3,
    fillHex: 0xe0e7ff,
    fillIntensity: 1.15,
    stripMainHex: 0xffffff,
    stripSideHex: 0xe0f2fe,
    floorRingHex: 0x38bdf8
  },
  sunset_gold: {
    id: 'sunset_gold',
    label: '落日金辉',
    exposure: 1.22,
    bgHex: 0x120a16,
    ambientHex: 0xfef3c7,
    ambientIntensity: 0.48,
    keyHex: 0xffe8c2,
    keyIntensity: 2.35,
    rimHex: 0xfb923c,
    rimIntensity: 1.65,
    fillHex: 0xc084fc,
    fillIntensity: 1.25,
    stripMainHex: 0xfff1d6,
    stripSideHex: 0xfdba74,
    floorRingHex: 0xf59e0b
  }
};

/**
 * 针对超宽车机屏（如 4064×1920）智能封顶 Three.js DPR，兼顾高清锐利与 60fps 温控。
 */
export function compute3dPixelRatio(width: number, height: number, rawDpr: number): number {
  const safeW = Math.max(320, width);
  const safeH = Math.max(240, height);
  const capped = Math.min(Math.max(1, rawDpr || 1), 1.5);
  const maxPixels = 2_250_000; // 约等效 1920×1170 像素预算
  const area = safeW * safeH;
  if (area * capped * capped <= maxPixels) {
    return capped;
  }
  return Math.max(0.75, Math.min(capped, Math.sqrt(maxPixels / area)));
}

export const JIYUE_PAINT_PALETTE: Record<
  InteractiveCarColor,
  { label: string; hex: number; emissiveAccent: number; caliperHex: number }
> = {
  purple: { label: '星河紫', hex: 0x5c36c8, emissiveAccent: 0xa855f7, caliperHex: 0xf43f5e },
  white: { label: '宇幻白', hex: 0xe6eef8, emissiveAccent: 0x38bdf8, caliperHex: 0xef4444 },
  orange: { label: '星辉橙', hex: 0xd9561c, emissiveAccent: 0xfb923c, caliperHex: 0xfacc15 },
  obsidian: { label: '极夜黑', hex: 0x151a24, emissiveAccent: 0x38bdf8, caliperHex: 0xef4444 },
  ice: { label: '冰川蓝', hex: 0x2574b8, emissiveAccent: 0x7dd3fc, caliperHex: 0xf59e0b }
};

interface StationSpec {
  x: number; // +front, -rear
  halfW: number;
  bottomY: number;
  beltY: number;
  roofY: number;
  roofHalfW: number;
  shoulderPow: number;
}

const JIYUE_07_STATIONS: StationSpec[] = [
  // 4.95m 极越 07 超低风阻维纳斯溜背轿跑（腰线以下饱满车体，上顶玻璃单独建模杜绝 Z-fighting）
  { x: 2.46, halfW: 0.62, bottomY: 0.24, beltY: 0.44, roofY: 0.46, roofHalfW: 0.50, shoulderPow: 1.5 },
  { x: 2.30, halfW: 0.88, bottomY: 0.18, beltY: 0.58, roofY: 0.62, roofHalfW: 0.72, shoulderPow: 1.4 },
  { x: 1.96, halfW: 0.98, bottomY: 0.17, beltY: 0.72, roofY: 0.77, roofHalfW: 0.82, shoulderPow: 1.35 },
  { x: 1.48, halfW: 1.01, bottomY: 0.17, beltY: 0.82, roofY: 0.86, roofHalfW: 0.84, shoulderPow: 1.3 },
  { x: 1.00, halfW: 1.00, bottomY: 0.16, beltY: 0.88, roofY: 0.90, roofHalfW: 0.84, shoulderPow: 1.25 },
  { x: 0.46, halfW: 1.00, bottomY: 0.16, beltY: 0.91, roofY: 0.93, roofHalfW: 0.84, shoulderPow: 1.2 },
  { x: -0.18, halfW: 1.00, bottomY: 0.16, beltY: 0.92, roofY: 0.94, roofHalfW: 0.84, shoulderPow: 1.2 },
  { x: -0.88, halfW: 1.02, bottomY: 0.16, beltY: 0.95, roofY: 0.97, roofHalfW: 0.85, shoulderPow: 1.2 },
  { x: -1.52, halfW: 1.02, bottomY: 0.17, beltY: 0.98, roofY: 1.02, roofHalfW: 0.82, shoulderPow: 1.25 },
  { x: -2.02, halfW: 0.97, bottomY: 0.20, beltY: 0.98, roofY: 1.00, roofHalfW: 0.78, shoulderPow: 1.3 },
  { x: -2.32, halfW: 0.86, bottomY: 0.24, beltY: 0.94, roofY: 0.95, roofHalfW: 0.70, shoulderPow: 1.4 },
  { x: -2.44, halfW: 0.64, bottomY: 0.28, beltY: 0.84, roofY: 0.85, roofHalfW: 0.52, shoulderPow: 1.5 }
];

const JIYUE_01_STATIONS: StationSpec[] = [
  // 4.85m 极越 01 未来感机器人 SUV（高腰线宽肩肌肉感下车体，悬浮黑顶玻璃座舱单独建模）
  { x: 2.40, halfW: 0.68, bottomY: 0.28, beltY: 0.58, roofY: 0.60, roofHalfW: 0.56, shoulderPow: 1.45 },
  { x: 2.22, halfW: 0.92, bottomY: 0.22, beltY: 0.76, roofY: 0.80, roofHalfW: 0.76, shoulderPow: 1.35 },
  { x: 1.88, halfW: 1.00, bottomY: 0.21, beltY: 0.90, roofY: 0.95, roofHalfW: 0.84, shoulderPow: 1.3 },
  { x: 1.36, halfW: 1.02, bottomY: 0.20, beltY: 0.98, roofY: 1.02, roofHalfW: 0.86, shoulderPow: 1.25 },
  { x: 0.86, halfW: 1.01, bottomY: 0.20, beltY: 1.02, roofY: 1.04, roofHalfW: 0.86, shoulderPow: 1.2 },
  { x: 0.28, halfW: 1.01, bottomY: 0.20, beltY: 1.03, roofY: 1.05, roofHalfW: 0.86, shoulderPow: 1.2 },
  { x: -0.36, halfW: 1.02, bottomY: 0.20, beltY: 1.04, roofY: 1.06, roofHalfW: 0.86, shoulderPow: 1.2 },
  { x: -1.04, halfW: 1.03, bottomY: 0.20, beltY: 1.05, roofY: 1.07, roofHalfW: 0.86, shoulderPow: 1.2 },
  { x: -1.66, halfW: 1.02, bottomY: 0.21, beltY: 1.06, roofY: 1.08, roofHalfW: 0.84, shoulderPow: 1.25 },
  { x: -2.10, halfW: 0.96, bottomY: 0.25, beltY: 1.05, roofY: 1.06, roofHalfW: 0.78, shoulderPow: 1.35 },
  { x: -2.32, halfW: 0.84, bottomY: 0.30, beltY: 0.98, roofY: 1.00, roofHalfW: 0.68, shoulderPow: 1.45 },
  { x: -2.42, halfW: 0.64, bottomY: 0.35, beltY: 0.88, roofY: 0.89, roofHalfW: 0.52, shoulderPow: 1.5 }
];

interface CabinSpec {
  x: number;
  baseY: number;
  topY: number;
  baseHalfW: number;
  topHalfW: number;
}

const JIYUE_07_CABIN: CabinSpec[] = [
  { x: 1.08, baseY: 0.86, topY: 0.90, baseHalfW: 0.76, topHalfW: 0.68 },
  { x: 0.62, baseY: 0.89, topY: 1.24, baseHalfW: 0.82, topHalfW: 0.66 },
  { x: 0.08, baseY: 0.91, topY: 1.44, baseHalfW: 0.84, topHalfW: 0.63 },
  { x: -0.58, baseY: 0.92, topY: 1.42, baseHalfW: 0.84, topHalfW: 0.62 },
  { x: -1.24, baseY: 0.95, topY: 1.27, baseHalfW: 0.81, topHalfW: 0.64 },
  { x: -1.86, baseY: 0.97, topY: 1.06, baseHalfW: 0.76, topHalfW: 0.66 },
  { x: -2.08, baseY: 0.96, topY: 0.99, baseHalfW: 0.68, topHalfW: 0.60 }
];

const JIYUE_01_CABIN: CabinSpec[] = [
  { x: 0.94, baseY: 1.00, topY: 1.05, baseHalfW: 0.80, topHalfW: 0.72 },
  { x: 0.48, baseY: 1.02, topY: 1.48, baseHalfW: 0.84, topHalfW: 0.70 },
  { x: -0.18, baseY: 1.03, topY: 1.62, baseHalfW: 0.85, topHalfW: 0.68 },
  { x: -0.96, baseY: 1.04, topY: 1.60, baseHalfW: 0.85, topHalfW: 0.68 },
  { x: -1.62, baseY: 1.05, topY: 1.50, baseHalfW: 0.83, topHalfW: 0.68 },
  { x: -2.06, baseY: 1.04, topY: 1.20, baseHalfW: 0.78, topHalfW: 0.66 },
  { x: -2.18, baseY: 1.01, topY: 1.05, baseHalfW: 0.70, topHalfW: 0.60 }
];

/**
 * 封闭平滑下车身曲面网格（严格朝外 CCW 绕序 + 首尾封口，杜绝任何背面穿透）
 */
function buildLoftedBodyGeometry(stations: StationSpec[]): THREE.BufferGeometry {
  const sampleCount = 46;
  const ringPts = 28;

  const curves = {
    x: new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.x, 0))),
    halfW: new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.halfW, 0))),
    bottomY: new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.bottomY, 0))),
    beltY: new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.beltY, 0))),
    roofY: new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.roofY, 0))),
    roofHalfW: new THREE.CatmullRomCurve3(stations.map((s, i) => new THREE.Vector3(i, s.roofHalfW, 0)))
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const x = curves.x.getPoint(t).y;
    const halfW = curves.halfW.getPoint(t).y;
    const bottomY = curves.bottomY.getPoint(t).y;
    const beltY = curves.beltY.getPoint(t).y;
    const roofY = curves.roofY.getPoint(t).y;
    const roofHalfW = curves.roofHalfW.getPoint(t).y;

    for (let j = 0; j <= ringPts; j++) {
      const v = j / ringPts;
      const ang = v * Math.PI * 2;
      const sinA = Math.sin(ang);
      const cosA = Math.cos(ang);
      let y = 0;
      let z = 0;

      if (cosA >= 0) {
        const hNorm = Math.pow(cosA, 0.72);
        const wLerp = halfW + (roofHalfW - halfW) * Math.pow(hNorm, 1.35);
        const crown = Math.sin(Math.PI * 0.5 * (1 - Math.abs(sinA))) * 0.035;
        z = Math.sign(sinA) * Math.pow(Math.abs(sinA), 0.76) * wLerp;
        y = beltY + (roofY - beltY) * hNorm + crown;
      } else {
        const dNorm = Math.pow(-cosA, 0.76);
        const tuck = 1.0 - dNorm * 0.14;
        z = Math.sign(sinA) * Math.pow(Math.abs(sinA), 0.74) * halfW * tuck;
        y = beltY - (beltY - bottomY) * dNorm;
      }
      positions.push(x, y, z);
      uvs.push(t, v);
    }
  }

  const stride = ringPts + 1;
  // 严格朝外逆时针绕序 (CCW)：从车头 (+X) 向车尾 (-X) 推进，沿 +Z/-Z 绕行，外法线向外
  for (let i = 0; i < sampleCount; i++) {
    for (let j = 0; j < ringPts; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // 车头与车尾封闭端盖（确保全角度密闭无破洞）
  const frontCenterIdx = positions.length / 3;
  const fS = stations[0];
  positions.push(fS.x + 0.03, (fS.bottomY + fS.beltY) * 0.5, 0);
  uvs.push(0, 0.5);
  for (let j = 0; j < ringPts; j++) {
    indices.push(frontCenterIdx, j, j + 1);
  }

  const rearCenterIdx = positions.length / 3;
  const rS = stations[stations.length - 1];
  positions.push(rS.x - 0.03, (rS.bottomY + rS.beltY) * 0.5, 0);
  uvs.push(1, 0.5);
  const rearBase = sampleCount * stride;
  for (let j = 0; j < ringPts; j++) {
    indices.push(rearCenterIdx, rearBase + j + 1, rearBase + j);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

/**
 * 独立全景黑化穹顶座舱（坐落于腰线之上，与下车身零重叠，彻底消除 Z-fighting）
 */
function buildCabinCanopyGeometry(specs: CabinSpec[]): THREE.BufferGeometry {
  const sampleCount = 32;
  const ringPts = 20;

  const curves = {
    x: new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.x, 0))),
    baseY: new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.baseY, 0))),
    topY: new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.topY, 0))),
    baseHalfW: new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.baseHalfW, 0))),
    topHalfW: new THREE.CatmullRomCurve3(specs.map((s, i) => new THREE.Vector3(i, s.topHalfW, 0)))
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const x = curves.x.getPoint(t).y;
    const baseY = curves.baseY.getPoint(t).y;
    const topY = curves.topY.getPoint(t).y;
    const baseW = curves.baseHalfW.getPoint(t).y;
    const topW = curves.topHalfW.getPoint(t).y;

    for (let j = 0; j <= ringPts; j++) {
      const v = j / ringPts; // 0 (右侧腰线) -> 0.5 (车顶中心) -> 1.0 (左侧腰线)
      const theta = (v - 0.5) * Math.PI; // -pi/2 .. +pi/2
      const sinT = Math.sin(theta);
      const cosT = Math.max(0, Math.cos(theta));
      const hNorm = Math.pow(cosT, 0.62);
      const wLerp = baseW + (topW - baseW) * Math.pow(hNorm, 1.15);
      const z = Math.sign(sinT) * Math.pow(Math.abs(sinT), 0.78) * wLerp;
      const y = baseY + (topY - baseY) * hNorm;
      positions.push(x, y, z);
      uvs.push(t, v);
    }
  }

  const stride = ringPts + 1;
  for (let i = 0; i < sampleCount; i++) {
    for (let j = 0; j < ringPts; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 512);

  // 外层大范围柔和环境光遮蔽（AO）衰减
  const outer = ctx.createRadialGradient(128, 256, 32, 128, 256, 126);
  outer.addColorStop(0, 'rgba(2, 6, 18, 0.56)');
  outer.addColorStop(0.55, 'rgba(2, 6, 18, 0.28)');
  outer.addColorStop(1, 'rgba(2, 6, 18, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, 256, 512);

  // 内层贴地核心深影（模拟底盘与四轮近地遮挡）
  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(0.68, 1.58);
  const core = ctx.createRadialGradient(0, 0, 12, 0, 0, 108);
  core.addColorStop(0, 'rgba(0, 0, 0, 0.88)');
  core.addColorStop(0.62, 'rgba(0, 0, 0, 0.52)');
  core.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createGlowSpriteTexture(r: number, g: number, b: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, `rgba(255, 255, 255, 0.96)`);
  grad.addColorStop(0.22, `rgba(${r}, ${g}, ${b}, 0.72)`);
  grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.22)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * 专用汽车摄影棚柔光箱环境场景（供 PMREMGenerator 烘焙成高精车漆反射贴图）
 * 相比通用 RoomEnvironment，能在溜背车顶与腰线上投出真实展厅级“双条形高光带”。
 */
function buildAutomotiveStudioEnvScene(spec: StudioLightingSpec): THREE.Scene {
  const env = new THREE.Scene();
  env.background = new THREE.Color(spec.bgHex);

  const mainStripMat = new THREE.MeshBasicMaterial({ color: spec.stripMainHex });
  mainStripMat.color.multiplyScalar(3.4);

  const sideStripMat = new THREE.MeshBasicMaterial({ color: spec.stripSideHex });
  sideStripMat.color.multiplyScalar(2.4);

  const accentStripMat = new THREE.MeshBasicMaterial({ color: spec.floorRingHex });
  accentStripMat.color.multiplyScalar(1.9);

  // 顶部双长条形汽车柔光箱灯带
  for (const zOff of [-2.4, 2.4]) {
    const overhead = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.35), mainStripMat);
    overhead.position.set(0, 6.8, zOff);
    overhead.rotation.x = Math.PI / 2;
    env.add(overhead);
  }

  // 车头与车尾柔和穹顶补光板
  const frontPanel = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.6), sideStripMat);
  frontPanel.position.set(9.5, 3.2, 0);
  frontPanel.rotation.y = -Math.PI / 2;
  env.add(frontPanel);

  const rearPanel = new THREE.Mesh(new THREE.PlaneGeometry(8, 2.2), accentStripMat);
  rearPanel.position.set(-9.5, 2.8, 0);
  rearPanel.rotation.y = Math.PI / 2;
  env.add(rearPanel);

  // 车侧腰线水平反光灯带（赋予车身侧裙与翼子板流动金属光泽）
  for (const side of [-1, 1]) {
    const flank = new THREE.Mesh(new THREE.PlaneGeometry(13, 0.95), sideStripMat);
    flank.position.set(0, 2.15, side * 7.8);
    flank.rotation.y = side > 0 ? Math.PI : 0;
    env.add(flank);
  }

  // 地台微光环反射
  const floorRing = new THREE.Mesh(new THREE.RingGeometry(4.2, 5.4, 48), accentStripMat);
  floorRing.rotation.x = -Math.PI / 2;
  floorRing.position.y = -0.2;
  env.add(floorRing);

  return env;
}

function createHeadlightBeamTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) {
    const v = 1 - y / 255; // 0 at car nose (bottom), 1 at far tip (top)
    const spread = 0.22 + v * 0.78;
    const longFade = Math.pow(Math.max(0, 1 - v), 1.6) * Math.min(1, v * 8);
    for (let x = 0; x < 256; x++) {
      const u = Math.abs((x / 255) * 2 - 1);
      const sideFade = Math.pow(Math.max(0, 1 - u / spread), 2.2);
      const a = Math.max(0, Math.min(1, longFade * sideFade * 0.72));
      const idx = (y * 256 + x) * 4;
      img.data[idx + 0] = 210;
      img.data[idx + 1] = 240;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Three.js PBR 极越 07 / 极越 01 真实 3D 车模展厅（支持透明叠加壁纸、暗黑影棚、电动尾翼、AI 灯语与自定义 .glb 导入）
 */
export class ThreeCarShowcase {
  private host: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;
  private pmrem: THREE.PMREMGenerator | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private hdrEnvRT: THREE.WebGLRenderTarget | null = null;
  private hdrLoadStarted = false;

  private rootGroup: THREE.Group | null = null;
  private builtInGroup: THREE.Group | null = null;
  private customGlbGroup: THREE.Group | null = null;
  private posterEl: HTMLImageElement | null = null;
  private glbCache = new Map<string, LoadedGlbBundle>();
  private glbLoadingKeys = new Set<string>();
  private activeGlbKey: string | null = null;
  private activeGlbBundle: LoadedGlbBundle | null = null;
  private lastSyncedOpts: InteractiveWallpaperOptions | null = null;
  private studioGroup: THREE.Group | null = null;
  private studioFloorMesh: THREE.Mesh | null = null;
  private contactShadowMesh: THREE.Mesh | null = null;
  private windGroup: THREE.Group | null = null;

  // Dynamic light & PBR refs
  private ambientLight: THREE.AmbientLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private rimLight: THREE.DirectionalLight | null = null;
  private fillLight: THREE.PointLight | null = null;
  private bodyMat: THREE.MeshPhysicalMaterial | null = null;
  private caliperMat: THREE.MeshStandardMaterial | null = null;
  private drlMat: THREE.MeshStandardMaterial | null = null;
  private aiPulseMat: THREE.MeshStandardMaterial | null = null;
  private tailMat: THREE.MeshStandardMaterial | null = null;
  private beamGroup: THREE.Group | null = null;
  private glowSpritesGroup: THREE.Group | null = null;
  private spoilerMesh: THREE.Object3D | null = null;
  private wheels: THREE.Object3D[] = [];
  private windLines: THREE.Line[] = [];
  private dracoLoader: DRACOLoader | null = null;
  private onModelStatus: ((status: CarModelLoadStatus) => void) | null = null;

  private activeModelId: JiyueCarModelId = 'jiyue_07';
  private activeLighting: CarStudioLighting = 'cyber_night';
  private loadedGlbVersion = -1;
  private yaw = -0.62;
  private targetYaw = -0.62;
  private pitch = 0.24;
  private targetPitch = 0.24;
  private yawVel = 0.0028;
  private modelPopScale = 1;
  private spoilerProgress = 0;
  private animT = 0;
  private mounted = false;

  setModelStatusListener(listener: ((status: CarModelLoadStatus) => void) | null): void {
    this.onModelStatus = listener;
  }

  mount(host: HTMLElement): boolean {
    this.host = host;
    try {
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      const initW = host.clientWidth || window.innerWidth || 1280;
      const initH = host.clientHeight || window.innerHeight || 720;
      renderer.setPixelRatio(compute3dPixelRatio(initW, initH, window.devicePixelRatio || 1));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = CAR_STUDIO_LIGHTING_SPECS.cyber_night.exposure;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.className = 'cos-wallpaper-3d-canvas';

      host.innerHTML = '';
      host.appendChild(renderer.domElement);
      const poster = document.createElement('img');
      poster.className = 'cos-car-3d-poster hidden';
      poster.alt = '';
      poster.decoding = 'async';
      host.appendChild(poster);
      this.posterEl = poster;
      this.renderer = renderer;

      const scene = new THREE.Scene();
      this.scene = scene;

      // 专业汽车摄影棚柔光箱环境贴图（赋予车漆与全景玻璃真实双条形高光带）
      const pmrem = new THREE.PMREMGenerator(renderer);
      this.pmrem = pmrem;

      const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
      camera.position.set(0, 2.0, 7.6);
      this.camera = camera;

      // 三点汽车摄影棚布光（主柔光顶灯 + 轮廓冷光 + 氛围补光）
      const amb = new THREE.AmbientLight(0xdbeafe, 0.44);
      scene.add(amb);
      this.ambientLight = amb;

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.25);
      keyLight.position.set(5, 8, 6);
      scene.add(keyLight);
      this.keyLight = keyLight;

      const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.55);
      rimLight.position.set(-6, 4.5, -5);
      scene.add(rimLight);
      this.rimLight = rimLight;

      const fillLight = new THREE.PointLight(0xa855f7, 1.35, 18);
      fillLight.position.set(0, 3.2, -5.5);
      scene.add(fillLight);
      this.fillLight = fillLight;

      this.applyStudioLighting('cyber_night');
      this.loadOfficialStudioHdr();

      this.rootGroup = new THREE.Group();
      scene.add(this.rootGroup);

      this.studioGroup = this.buildStudioStage();
      this.rootGroup.add(this.studioGroup);

      this.windGroup = this.buildWindTunnelLines();
      this.rootGroup.add(this.windGroup);

      this.activateOfficialGlb('jiyue_07');
      this.resize(initW, initH);
      this.mounted = true;
      return true;
    } catch {
      this.mounted = false;
      return false;
    }
  }

  private applyStudioLighting(preset: CarStudioLighting): void {
    if (!this.scene || !this.pmrem || !this.renderer) return;
    const spec = CAR_STUDIO_LIGHTING_SPECS[preset] || CAR_STUDIO_LIGHTING_SPECS.cyber_night;
    this.activeLighting = spec.id;
    this.renderer.toneMappingExposure = spec.exposure;

    if (this.hdrEnvRT) {
      this.scene.environment = this.hdrEnvRT.texture;
    } else {
      if (this.envRT) {
        this.envRT.dispose();
        this.envRT = null;
      }
      const envScene = buildAutomotiveStudioEnvScene(spec);
      this.envRT = this.pmrem.fromScene(envScene, 0.035);
      this.scene.environment = this.envRT.texture;
      envScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (obj.material instanceof THREE.Material) obj.material.dispose();
        }
      });
    }

    if (this.ambientLight) {
      this.ambientLight.color.setHex(spec.ambientHex);
      this.ambientLight.intensity = spec.ambientIntensity;
    }
    if (this.keyLight) {
      this.keyLight.color.setHex(spec.keyHex);
      this.keyLight.intensity = spec.keyIntensity;
    }
    if (this.rimLight) {
      this.rimLight.color.setHex(spec.rimHex);
      this.rimLight.intensity = spec.rimIntensity;
    }
    if (this.fillLight) {
      this.fillLight.color.setHex(spec.fillHex);
      this.fillLight.intensity = spec.fillIntensity;
    }
  }

  isMounted(): boolean {
    return this.mounted && Boolean(this.renderer);
  }

  resize(w: number, h: number): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(320, w);
    const height = Math.max(240, h);
    this.renderer.setPixelRatio(compute3dPixelRatio(width, height, window.devicePixelRatio || 1));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  drag(dx: number, dy: number): void {
    this.targetYaw += dx * 0.0085;
    this.targetPitch = Math.max(0.08, Math.min(0.68, this.targetPitch + dy * 0.0045));
    this.yawVel = dx * 0.0038;
  }

  resetView(): void {
    this.targetYaw = -0.62;
    this.targetPitch = 0.24;
    this.yawVel = 0.0028;
  }

  syncOptions(
    opts: InteractiveWallpaperOptions,
    customGlbConfigured: boolean,
    customGlbVersion: number
  ): void {
    if (!this.scene || !this.rootGroup) return;
    this.lastSyncedOpts = opts;

    // 切换影棚光感预设（星夜展厅 / 冰川柔光 / 落日金辉）
    const targetLighting: CarStudioLighting =
      opts.carStudioLighting === 'glacier_day' || opts.carStudioLighting === 'sunset_gold'
        ? opts.carStudioLighting
        : 'cyber_night';
    if (this.activeLighting !== targetLighting) {
      this.applyStudioLighting(targetLighting);
    }

    // 切换背景（透明叠加在壁纸之上 vs 暗黑影棚展厅）
    const activeSpec = CAR_STUDIO_LIGHTING_SPECS[this.activeLighting];
    if (opts.carBackdrop === 'studio') {
      this.scene.background = new THREE.Color(activeSpec.bgHex);
      if (this.studioGroup) this.studioGroup.visible = true;
      if (this.studioFloorMesh) this.studioFloorMesh.visible = true;
    } else {
      this.scene.background = null;
      if (this.studioGroup) this.studioGroup.visible = true;
      if (this.studioFloorMesh) this.studioFloorMesh.visible = false;
    }

    // 切换车型（官方极越 07 / 官方极越 01 / 自定义 GLB）
    const targetModel: JiyueCarModelId =
      opts.carModel === 'custom_glb' && customGlbConfigured ? 'custom_glb' : opts.carModel === 'jiyue_01' ? 'jiyue_01' : 'jiyue_07';

    if (targetModel === 'custom_glb') {
      this.hidePoster();
      this.hideAllCachedGlbs('custom_glb');
      if (this.builtInGroup) this.builtInGroup.visible = false;
      if (this.customGlbGroup) this.customGlbGroup.visible = true;
      if (this.loadedGlbVersion !== customGlbVersion) {
        this.loadCustomGlb(customGlbVersion);
      }
    } else {
      if (this.customGlbGroup) this.customGlbGroup.visible = false;
      if (this.activeModelId !== targetModel || this.activeGlbKey !== targetModel) {
        this.activateOfficialGlb(targetModel);
      }
    }

    // 更新车漆、运动卡钳与真实车灯（同时覆盖官方 GLB 与兜底程序化车模）
    this.applyAppearanceToActiveModel(opts);
  }

  private applyAppearanceToActiveModel(opts: InteractiveWallpaperOptions): void {
    const paint = JIYUE_PAINT_PALETTE[opts.carColor] || JIYUE_PAINT_PALETTE.purple;
    const bundle = this.activeGlbBundle;
    if (bundle) {
      for (const m of bundle.paintMats) {
        m.color.setHex(paint.hex);
        m.metalness = Math.max(0.62, m.metalness || 0.72);
        m.roughness = Math.min(0.28, m.roughness || 0.22);
        if (m instanceof THREE.MeshPhysicalMaterial) {
          m.clearcoat = 1.0;
          m.clearcoatRoughness = 0.06;
        }
        m.envMapIntensity = 1.45;
      }
      for (const m of bundle.caliperMats) {
        m.color.setHex(paint.caliperHex);
        m.metalness = 0.45;
        m.roughness = 0.34;
      }
      for (const m of bundle.frontLightMats) {
        m.emissive.setHex(0xe8f6ff);
        m.emissiveIntensity = opts.carLights ? 2.4 : 0.12;
      }
      for (const m of bundle.rearLightMats) {
        m.emissive.setHex(0xff2a55);
        m.emissiveIntensity = opts.carLights ? 2.8 : 0.16;
      }
    }
    if (this.bodyMat) {
      this.bodyMat.color.setHex(paint.hex);
    }
    if (this.caliperMat) {
      this.caliperMat.color.setHex(paint.caliperHex);
    }
    if (this.drlMat) {
      this.drlMat.emissiveIntensity = opts.carLights ? 2.8 : 0.15;
    }
    if (this.tailMat) {
      this.tailMat.emissiveIntensity = opts.carLights ? 3.0 : 0.25;
    }
    if (this.beamGroup) {
      this.beamGroup.visible = opts.carLights;
    }
    if (this.glowSpritesGroup) {
      this.glowSpritesGroup.visible = opts.carLights;
    }
    if (this.windGroup) {
      this.windGroup.visible = opts.carWindTunnel;
    }
  }

  render(dt: number, opts: InteractiveWallpaperOptions, isDragging: boolean, fullscreenStage: boolean): void {
    if (!this.renderer || !this.scene || !this.camera || !this.rootGroup) return;
    this.animT += dt;

    if (!isDragging) {
      this.targetYaw += this.yawVel * dt * 60;
      const idleSpin = 0.0024;
      this.yawVel += (idleSpin - this.yawVel) * Math.min(1, dt * 2.4);
    }

    // 丝滑惯性阻尼插值
    const damp = Math.min(1, dt * (isDragging ? 18 : 8.5));
    this.yaw += (this.targetYaw - this.yaw) * damp;
    this.pitch += (this.targetPitch - this.pitch) * damp;
    this.modelPopScale += (1 - this.modelPopScale) * Math.min(1, dt * 7.5);

    this.rootGroup.rotation.y = this.yaw;
    this.rootGroup.scale.setScalar(this.modelPopScale);

    // 相机微俯视定位（桌面模式下稍微右偏避开左侧时钟与 Dock，全屏相框居中大气展示）
    const radius = fullscreenStage ? 6.8 : 7.6;
    const camY = 0.85 + Math.sin(this.pitch) * radius * 0.72;
    const camZ = Math.cos(this.pitch) * radius;
    this.camera.position.set(fullscreenStage ? 0 : -0.45, camY, camZ);
    this.camera.lookAt(fullscreenStage ? 0 : -0.2, 0.58, 0);

    // 车轮平顺旋转（仅在风洞流光模式下绕世界对齐的车宽 Z 轴原地转动，静止赏车稳稳落地）
    const activeWheels = this.activeGlbBundle?.wheels.length ? this.activeGlbBundle.wheels : this.wheels;
    if (this.activeGlbBundle?.wheels.length) {
      if (opts.carWindTunnel) {
        for (const w of activeWheels) {
          w.rotation.z -= dt * 9.2;
        }
      }
    } else {
      const wheelSpeed = opts.carWindTunnel ? 9.5 : 1.3;
      for (const w of activeWheels) {
        w.rotation.z -= dt * wheelSpeed;
      }
    }

    // 极越 07 电动升降尾翼平滑动画
    if (this.spoilerMesh) {
      const targetSp = opts.carSpoilerUp ? 1 : 0;
      this.spoilerProgress += (targetSp - this.spoilerProgress) * Math.min(1, dt * 5.5);
      this.spoilerMesh.position.y = 0.99 + this.spoilerProgress * 0.14;
      this.spoilerMesh.rotation.z = -0.06 - this.spoilerProgress * 0.18;
    }

    // 极越 AI 像素智驾蓝/紫呼吸脉冲灯语（同步驱动官方 GLB 像素灯与兜底灯组）
    const aiMats = this.activeGlbBundle?.aiLightMats.length ? this.activeGlbBundle.aiLightMats : this.aiPulseMat ? [this.aiPulseMat] : [];
    for (const m of aiMats) {
      if (opts.carAiPulse) {
        const pulse = 0.5 + 0.5 * Math.sin(this.animT * 3.8);
        m.emissive.setHSL(0.62 + pulse * 0.14, 0.92, 0.58);
        m.emissiveIntensity = 1.2 + pulse * 1.8;
      } else {
        m.emissiveIntensity = 0.12;
      }
    }

    // 风洞空气动力学流线脉动
    if (opts.carWindTunnel && this.windLines.length > 0) {
      for (let i = 0; i < this.windLines.length; i++) {
        const mat = this.windLines[i].material as THREE.LineBasicMaterial;
        mat.opacity = 0.35 + 0.38 * (0.5 + 0.5 * Math.sin(this.animT * 6.5 - i * 0.65));
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  private fitContactShadow(lengthX: number, widthZ: number): void {
    if (!this.contactShadowMesh) return;
    const scaleX = Math.max(0.75, Math.min(1.45, widthZ / 2.05));
    const scaleY = Math.max(0.75, Math.min(1.45, lengthX / 4.95));
    this.contactShadowMesh.scale.set(scaleX, scaleY, 1);
  }

  private buildStudioStage(): THREE.Group {
    const g = new THREE.Group();

    // 暗黑影棚磨砂展厅地台（仅在 studio 影棚模式可见）
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b1020,
      metalness: 0.35,
      roughness: 0.62
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(6.8, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.005;
    floor.visible = false;
    this.studioFloorMesh = floor;
    g.add(floor);

    // 贴地双层软阴影椭圆（在透明叠加壁纸模式下提供真实接地感，支持随导入 GLB 自动缩放）
    const shadowGeo = new THREE.PlaneGeometry(3.35, 6.35);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.9
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.rotation.z = Math.PI / 2;
    shadow.position.y = 0.01;
    this.contactShadowMesh = shadow;
    g.add(shadow);

    // 极细科技光环地台
    const radii = [2.65, 3.15];
    radii.forEach((rad, idx) => {
      const ringGeo = new THREE.RingGeometry(rad, rad + 0.028, 72);
      const ringMat = new THREE.MeshBasicMaterial({
        color: idx === 0 ? 0x7dd3fc : 0x8b5cf6,
        transparent: true,
        opacity: idx === 0 ? 0.38 : 0.22,
        side: THREE.DoubleSide,
        depthWrite: false
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      g.add(ring);
    });
    return g;
  }

  private buildWindTunnelLines(): THREE.Group {
    const g = new THREE.Group();
    this.windLines = [];
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * 0.30;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 28; s++) {
        const u = s / 28;
        const x = 3.2 - u * 6.4;
        const arch = Math.exp(-Math.pow((x + 0.12) / 1.85, 2)) * (1.28 - Math.abs(z) * 0.28);
        pts.push(new THREE.Vector3(x, 0.36 + arch, z));
      }
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: i % 2 === 0 ? 0x7dd3fc : 0xc084fc,
        transparent: true,
        opacity: 0.55
      });
      const line = new THREE.Line(geo, mat);
      this.windLines.push(line);
      g.add(line);
    }
    g.visible = false;
    return g;
  }

  private rebuildBuiltInModel(modelId: 'jiyue_07' | 'jiyue_01'): void {
    if (!this.rootGroup) return;
    if (this.builtInGroup) {
      this.rootGroup.remove(this.builtInGroup);
      this.builtInGroup = null;
    }
    this.activeModelId = modelId;
    this.wheels = [];
    this.spoilerMesh = null;

    const car = new THREE.Group();
    const is07 = modelId === 'jiyue_07';
    const stations = is07 ? JIYUE_07_STATIONS : JIYUE_01_STATIONS;

    // 1. 双层清漆金属车漆（MeshPhysicalMaterial）
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: JIYUE_PAINT_PALETTE.purple.hex,
      metalness: 0.84,
      roughness: 0.20,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5
    });
    this.bodyMat = bodyMat;

    const bodyGeo = buildLoftedBodyGeometry(stations);
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    car.add(bodyMesh);

    // 2. 独立全景黑化穹顶天幕（与下车身零重叠，高反射镜面玻璃感）
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x050914,
      metalness: 0.18,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.2,
      side: THREE.DoubleSide
    });
    const glassGeo = buildCabinCanopyGeometry(is07 ? JIYUE_07_CABIN : JIYUE_01_CABIN);
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    car.add(glassMesh);

    // 3. 贴合车身收窄轮廓的暗黑碳纤侧裙与后扩散器（绝不突出成方板）
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x0d111a, metalness: 0.45, roughness: 0.46 });
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.07, 1.88), trimMat);
    rocker.position.set(0.0, is07 ? 0.16 : 0.21, 0);
    car.add(rocker);
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 1.48), trimMat);
    diffuser.position.set(-2.14, is07 ? 0.24 : 0.30, 0);
    car.add(diffuser);

    // 4. 标志性极越前脸贯穿式 LED 日行灯 + U 型回旋镖侧翼灯组
    const drlMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.6,
      roughness: 0.1
    });
    this.drlMat = drlMat;

    const frontX = is07 ? 2.34 : 2.28;
    const frontY = is07 ? 0.56 : 0.74;
    const drlCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(frontX - 0.22, frontY - 0.04, -0.82),
      new THREE.Vector3(frontX - 0.06, frontY, -0.64),
      new THREE.Vector3(frontX + 0.02, frontY + 0.015, 0),
      new THREE.Vector3(frontX - 0.06, frontY, 0.64),
      new THREE.Vector3(frontX - 0.22, frontY - 0.04, 0.82)
    ]);
    car.add(new THREE.Mesh(new THREE.TubeGeometry(drlCurve, 32, 0.022, 8, false), drlMat));

    // U 型下折像素日行灯羽翼
    for (const side of [-1, 1]) {
      const wingCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(frontX - 0.04, frontY - 0.02, side * 0.74),
        new THREE.Vector3(frontX - 0.08, frontY - 0.16, side * 0.80),
        new THREE.Vector3(frontX - 0.18, frontY - 0.22, side * 0.72)
      ]);
      car.add(new THREE.Mesh(new THREE.TubeGeometry(wingCurve, 12, 0.018, 8, false), drlMat));
    }

    // 5. 极越标志性 AI 像素交互脉冲灯（智驾蓝/紫）
    const aiPulseMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.2,
      roughness: 0.15
    });
    this.aiPulseMat = aiPulseMat;
    for (const side of [-1, 1]) {
      const pixelPod = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.24), aiPulseMat);
      pixelPod.position.set(frontX - 0.07, frontY - 0.11, side * 0.66);
      pixelPod.rotation.y = side * -0.22;
      car.add(pixelPod);

      // 外后视镜流线底座 + 智驾小蓝灯条
      const mirror = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.16, 6, 12), trimMat);
      mirror.rotation.x = Math.PI / 2;
      mirror.position.set(is07 ? 0.68 : 0.62, is07 ? 0.94 : 1.06, side * 1.08);
      car.add(mirror);

      const mirrorLed = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.14), aiPulseMat);
      mirrorLed.position.set(is07 ? 0.73 : 0.67, is07 ? 0.94 : 1.06, side * 1.09);
      car.add(mirrorLed);
    }

    // 6. 极越标志性贯穿赤红尾灯
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0xff2e55,
      emissive: 0xff1e42,
      emissiveIntensity: 2.8,
      roughness: 0.12
    });
    this.tailMat = tailMat;
    const rearX = is07 ? -2.41 : -2.38;
    const rearY = is07 ? 0.90 : 0.98;
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rearX + 0.16, rearY - 0.04, -0.86),
      new THREE.Vector3(rearX + 0.02, rearY, -0.68),
      new THREE.Vector3(rearX - 0.03, rearY + 0.015, 0),
      new THREE.Vector3(rearX + 0.02, rearY, 0.68),
      new THREE.Vector3(rearX + 0.16, rearY - 0.04, 0.86)
    ]);
    car.add(new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 32, 0.024, 8, false), tailMat));

    // 7. 极越 07 电动升降尾翼 / 极越 01 车顶双段运动尾翼
    if (is07) {
      const spoiler = new THREE.Group();
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 1.38), trimMat);
      wing.position.set(0, 0, 0);
      spoiler.add(wing);
      const strutL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.04), trimMat);
      strutL.position.set(0.02, -0.07, 0.42);
      const strutR = strutL.clone();
      strutR.position.z = -0.42;
      spoiler.add(strutL, strutR);
      spoiler.position.set(-2.14, 0.99, 0);
      car.add(spoiler);
      this.spoilerMesh = spoiler;
    } else {
      const roofWing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 1.34), trimMat);
      roofWing.position.set(-1.98, 1.46, 0);
      roofWing.rotation.z = -0.18;
      car.add(roofWing);
    }

    // 8. 四只高精 3D 多辐深凹轮毂 + 刹车盘 + 运动卡钳
    const wheelX = is07 ? 1.50 : 1.48;
    const wheelZ = 0.94;
    const wheelRad = is07 ? 0.36 : 0.40;
    const caliperMat = new THREE.MeshStandardMaterial({
      color: JIYUE_PAINT_PALETTE.purple.caliperHex,
      metalness: 0.45,
      roughness: 0.3
    });
    this.caliperMat = caliperMat;

    const tireMat = new THREE.MeshStandardMaterial({ color: 0x10131a, roughness: 0.82, metalness: 0.08 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.92, roughness: 0.16 });
    const darkRimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 });
    const rotorMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.34 });

    const wheelCoords: Array<[number, number]> = [
      [wheelX, wheelZ],
      [wheelX, -wheelZ],
      [-wheelX, wheelZ],
      [-wheelX, -wheelZ]
    ];

    for (const [wx, wz] of wheelCoords) {
      const holder = new THREE.Group();
      holder.position.set(wx, wheelRad, wz);

      // 旋转轮体
      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelRad, wheelRad, 0.27, 32), tireMat);
      tire.rotation.x = Math.PI / 2;
      spinGroup.add(tire);

      const innerBarrel = new THREE.Mesh(new THREE.CylinderGeometry(wheelRad * 0.72, wheelRad * 0.72, 0.20, 24), darkRimMat);
      innerBarrel.rotation.x = Math.PI / 2;
      innerBarrel.position.z = -Math.sign(wz) * 0.02;
      spinGroup.add(innerBarrel);

      const outerLip = new THREE.Mesh(new THREE.TorusGeometry(wheelRad * 0.72, 0.024, 10, 32), rimMat);
      outerLip.position.z = Math.sign(wz) * 0.132;
      spinGroup.add(outerLip);

      // 10 辐精车运动辐条（外置显露，金属高光清晰可见）
      for (let sp = 0; sp < 10; sp++) {
        const a = (sp / 10) * Math.PI * 2;
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(wheelRad * 0.66, 0.030, 0.026), sp % 2 === 0 ? rimMat : darkRimMat);
        spoke.position.set(Math.cos(a) * wheelRad * 0.34, Math.sin(a) * wheelRad * 0.34, Math.sign(wz) * 0.132);
        spoke.rotation.z = a + (sp % 2 === 0 ? 0.18 : -0.18);
        spinGroup.add(spoke);
      }

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.072, 0.29, 16), rimMat);
      hub.rotation.x = Math.PI / 2;
      spinGroup.add(hub);

      // 通风刹车盘（位于辐条内侧清晰透出）
      const rotor = new THREE.Mesh(new THREE.CylinderGeometry(wheelRad * 0.56, wheelRad * 0.56, 0.03, 24), rotorMat);
      rotor.rotation.x = Math.PI / 2;
      rotor.position.z = Math.sign(wz) * 0.088;
      spinGroup.add(rotor);

      holder.add(spinGroup);
      this.wheels.push(spinGroup);

      // 静止运动刹车卡钳（位于刹车盘与辐条间鲜明透出）
      const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.06), caliperMat);
      caliper.position.set(wx > 0 ? -0.15 : 0.15, 0.04, Math.sign(wz) * 0.105);
      holder.add(caliper);

      car.add(holder);
    }

    // 9. 前大灯地面体积光束（开灯时柔和照亮前方地面）
    const beamGroup = new THREE.Group();
    const beamTex = createHeadlightBeamTexture();
    const beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      opacity: 0.62
    });
    for (const side of [-1, 1]) {
      const cone = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 3.6), beamMat);
      cone.rotation.x = -Math.PI / 2;
      cone.rotation.z = -Math.PI / 2;
      cone.position.set(frontX + 1.82, 0.05, side * 0.66);
      beamGroup.add(cone);
    }
    car.add(beamGroup);
    this.beamGroup = beamGroup;

    // 10. 零额外 Pass 物理车灯微辉光精灵（前日行灯翼端 + 贯穿赤红尾灯柔光晕）
    const glowGroup = new THREE.Group();
    const frontGlowTex = createGlowSpriteTexture(180, 232, 255);
    const frontGlowMat = new THREE.SpriteMaterial({
      map: frontGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.78
    });
    const rearGlowTex = createGlowSpriteTexture(255, 48, 88);
    const rearGlowMat = new THREE.SpriteMaterial({
      map: rearGlowTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.72
    });
    for (const side of [-1, 1]) {
      const fSprite = new THREE.Sprite(frontGlowMat);
      fSprite.position.set(frontX + 0.04, frontY - 0.04, side * 0.72);
      fSprite.scale.set(0.88, 0.56, 1);
      glowGroup.add(fSprite);

      const rSprite = new THREE.Sprite(rearGlowMat);
      rSprite.position.set(rearX - 0.04, rearY, side * 0.72);
      rSprite.scale.set(0.92, 0.46, 1);
      glowGroup.add(rSprite);
    }
    car.add(glowGroup);
    this.glowSpritesGroup = glowGroup;

    this.builtInGroup = car;
    this.rootGroup.add(car);
  }

  private loadOfficialStudioHdr(): void {
    if (this.hdrLoadStarted || !this.pmrem || !this.scene) return;
    this.hdrLoadStarted = true;
    const rgbe = new RGBELoader();
    rgbe.load(
      appendPinQuery('/models/studio.hdr'),
      (hdrTex) => {
        if (!this.mounted || !this.pmrem || !this.scene) {
          hdrTex.dispose();
          return;
        }
        const rt = this.pmrem.fromEquirectangular(hdrTex);
        hdrTex.dispose();
        if (this.hdrEnvRT) this.hdrEnvRT.dispose();
        this.hdrEnvRT = rt;
        this.scene.environment = rt.texture;
      },
      undefined,
      () => {
        // 加载失败时静默保留程序化影棚柔光箱 IBL
      }
    );
  }

  private showPoster(modelId: 'jiyue_07' | 'jiyue_01'): void {
    if (!this.posterEl) return;
    const targetSrc = appendPinQuery(BUILTIN_POSTER_URLS[modelId]);
    if (this.posterEl.dataset.src !== targetSrc) {
      this.posterEl.dataset.src = targetSrc;
      this.posterEl.src = targetSrc;
    }
    this.posterEl.classList.remove('hidden');
  }

  private hidePoster(): void {
    this.posterEl?.classList.add('hidden');
  }

  private hideAllCachedGlbs(exceptKey?: string): void {
    for (const [key, bundle] of this.glbCache.entries()) {
      bundle.group.visible = key === exceptKey;
    }
  }

  private createConfiguredGltfLoader(): GLTFLoader {
    const loader = new GLTFLoader();
    if (!this.dracoLoader) {
      const draco = new DRACOLoader();
      draco.setDecoderPath('/draco/');
      draco.setDecoderConfig({ type: 'wasm' });
      draco.preload();
      this.dracoLoader = draco;
    }
    loader.setDRACOLoader(this.dracoLoader);
    loader.setMeshoptDecoder(MeshoptDecoder);
    return loader;
  }

  private prepareGlbBundle(rawScene: THREE.Group): LoadedGlbBundle {
    rawScene.updateMatrixWorld(true);
    const orientWrap = new THREE.Group();
    orientWrap.add(rawScene);

    // 1. 精准对齐车头至 +X、车宽（轮轴）至 Z：优先依据 wheel1..4 真实轴距向量自动纠偏（兼容极越 07 56° 斜向导出与极越 01 0° 导出）
    const rawWheels: THREE.Object3D[] = [];
    rawScene.traverse((obj) => {
      if (/^wheel[1-4]$/i.test(obj.name || '')) {
        rawWheels.push(obj);
      }
    });
    if (rawWheels.length === 4) {
      const centers = rawWheels.map((w) => {
        const wb = new THREE.Box3().setFromObject(w);
        const c = new THREE.Vector3();
        wb.getCenter(c);
        return c;
      });
      // 找到距离最远的对角两轮或最短的同轴两轮：最短边必为车宽（~1.65m），与其垂直方向为车长轴（~3.0m）
      let bestPair: [number, number] = [0, 1];
      let minDist = Infinity;
      for (let i = 0; i < 4; i++) {
        for (let j = i + 1; j < 4; j++) {
          const d = Math.hypot(centers[i].x - centers[j].x, centers[i].z - centers[j].z);
          if (d > 0.4 && d < minDist) {
            minDist = d;
            bestPair = [i, j];
          }
        }
      }
      const otherIdx = [0, 1, 2, 3].filter((k) => k !== bestPair[0] && k !== bestPair[1]);
      const midA = centers[bestPair[0]].clone().add(centers[bestPair[1]]).multiplyScalar(0.5);
      const midB = centers[otherIdx[0]].clone().add(centers[otherIdx[1]]).multiplyScalar(0.5);
      // 选择使 midA -> midB 指向 +X 的轴向角
      let fx = midA.x - midB.x;
      let fz = midA.z - midB.z;
      if (fx < 0) {
        fx = -fx;
        fz = -fz;
      }
      const alignYaw = Math.atan2(fz, fx);
      if (Math.abs(alignYaw) > 0.02) {
        rawScene.rotation.y = alignYaw;
        orientWrap.updateMatrixWorld(true);
      }
    } else {
      const preBox = new THREE.Box3().setFromObject(rawScene);
      const preSize = new THREE.Vector3();
      preBox.getSize(preSize);
      if (preSize.z > preSize.x * 1.15) {
        rawScene.rotation.y = Math.PI / 2;
        orientWrap.updateMatrixWorld(true);
      }
    }

    const box = new THREE.Box3().setFromObject(orientWrap);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);
    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const normScale = 4.9 / maxDim;
    orientWrap.scale.setScalar(normScale);
    orientWrap.position.set(-center.x * normScale, -box.min.y * normScale + 0.015, -center.z * normScale);
    orientWrap.updateMatrixWorld(true);

    const paintMats: THREE.MeshStandardMaterial[] = [];
    const caliperMats: THREE.MeshStandardMaterial[] = [];
    const frontLightMats: THREE.MeshStandardMaterial[] = [];
    const rearLightMats: THREE.MeshStandardMaterial[] = [];
    const aiLightMats: THREE.MeshStandardMaterial[] = [];
    const wheels: THREE.Object3D[] = [];
    const seenMat = new Set<THREE.Material>();
    let triCount = 0;

    orientWrap.traverse((obj) => {
      const nodeName = obj.name || '';
      if (!(obj instanceof THREE.Mesh)) return;
      const geom = obj.geometry;
      if (geom?.index) {
        triCount += Math.round(geom.index.count / 3);
      } else if (geom?.attributes?.position) {
        triCount += Math.round(geom.attributes.position.count / 3);
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      const isCaliperNode = /kaqian|brembo/i.test(nodeName) || /kaqian|brembo/i.test(obj.parent?.name || '');
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial)) continue;
        m.envMapIntensity = Math.max(1.3, m.envMapIntensity || 1.0);
        if (seenMat.has(m)) continue;
        seenMat.add(m);
        const mn = (m.name || '').toLowerCase();
        if (mn.includes('car paint')) {
          paintMats.push(m);
        } else if (isCaliperNode || mn === 'material #63') {
          caliperMats.push(m);
        } else if (
          mn.includes('frontposlight') ||
          mn.includes('lowbeam') ||
          mn.includes('highbeam') ||
          mn.includes('light white') ||
          mn.includes('lightexture')
        ) {
          frontLightMats.push(m);
        } else if (
          mn.includes('behindposlight') ||
          mn.includes('behindpixlight') ||
          mn.includes('brakelight')
        ) {
          rearLightMats.push(m);
        } else if (
          mn.includes('frontpixlight') ||
          mn.includes('lmirrorlight') ||
          mn.includes('besideads') ||
          mn.includes('light purple')
        ) {
          aiLightMats.push(m);
        }
      }
    });

    // 2. 用世界对齐的中心枢轴包裹四个车轮，确保风洞模式下绕 Z 轴原地旋转零摆动、零错位
    const holder = new THREE.Group();
    holder.add(orientWrap);
    holder.updateMatrixWorld(true);
    for (const w of rawWheels) {
      const wb = new THREE.Box3().setFromObject(w);
      if (wb.isEmpty()) continue;
      const wc = new THREE.Vector3();
      wb.getCenter(wc);
      const pivot = new THREE.Group();
      pivot.position.copy(wc);
      holder.add(pivot);
      pivot.updateMatrixWorld(true);
      pivot.attach(w);
      wheels.push(pivot);
    }

    return {
      group: holder,
      paintMats,
      caliperMats,
      frontLightMats,
      rearLightMats,
      aiLightMats,
      wheels,
      scaledX: Math.max(size.x, size.z) * normScale,
      scaledZ: Math.min(size.x, size.z) * normScale,
      triCount
    };
  }

  private activateOfficialGlb(modelId: 'jiyue_07' | 'jiyue_01'): void {
    this.activeModelId = modelId;
    this.activeGlbKey = modelId;
    if (this.builtInGroup) this.builtInGroup.visible = false;

    const cached = this.glbCache.get(modelId);
    if (cached) {
      this.hidePoster();
      this.hideAllCachedGlbs(modelId);
      this.activeGlbBundle = cached;
      this.modelPopScale = 0.94;
      this.fitContactShadow(cached.scaledX, Math.max(1.78, cached.scaledZ));
      if (this.lastSyncedOpts) this.applyAppearanceToActiveModel(this.lastSyncedOpts);
      const label = modelId === 'jiyue_01' ? '极越 01' : '极越 07';
      this.onModelStatus?.({ state: 'ready', progress: 100, detail: `${label} 原厂展厅已就绪` });
      return;
    }

    this.hideAllCachedGlbs();
    this.activeGlbBundle = null;
    this.showPoster(modelId);

    if (this.glbLoadingKeys.has(modelId)) return;
    this.glbLoadingKeys.add(modelId);
    const label = modelId === 'jiyue_01' ? '极越 01' : '极越 07';
    this.onModelStatus?.({ state: 'loading', progress: 0, detail: `正在载入 ${label} 实车模型...` });

    const loader = this.createConfiguredGltfLoader();
    loader.load(
      appendPinQuery(BUILTIN_OFFICIAL_GLB_URLS[modelId]),
      (gltf) => {
        this.glbLoadingKeys.delete(modelId);
        if (!this.mounted || !this.rootGroup) return;
        const bundle = this.prepareGlbBundle(gltf.scene);
        this.glbCache.set(modelId, bundle);
        this.rootGroup.add(bundle.group);
        if (this.activeGlbKey === modelId) {
          this.hidePoster();
          this.hideAllCachedGlbs(modelId);
          this.activeGlbBundle = bundle;
          this.modelPopScale = 0.93;
          this.fitContactShadow(bundle.scaledX, Math.max(1.78, bundle.scaledZ));
          if (this.lastSyncedOpts) this.applyAppearanceToActiveModel(this.lastSyncedOpts);
          this.onModelStatus?.({ state: 'ready', progress: 100, detail: `${label} 原厂展厅已就绪` });
        } else {
          bundle.group.visible = false;
        }
      },
      (evt) => {
        if (this.activeGlbKey === modelId && evt.total > 0) {
          const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
          this.onModelStatus?.({ state: 'loading', progress: pct, detail: `正在载入 ${label} ${pct}%` });
        }
      },
      () => {
        this.glbLoadingKeys.delete(modelId);
        if (!this.mounted || this.activeGlbKey !== modelId) return;
        this.hidePoster();
        this.rebuildBuiltInModel(modelId);
        if (this.builtInGroup) this.builtInGroup.visible = true;
        if (this.lastSyncedOpts) this.applyAppearanceToActiveModel(this.lastSyncedOpts);
        this.onModelStatus?.({ state: 'ready', progress: 100, detail: `${label} 轻量展厅已就绪` });
      }
    );
  }

  private loadCustomGlb(version: number): void {
    this.loadedGlbVersion = version;
    this.activeGlbKey = 'custom_glb';
    const loader = this.createConfiguredGltfLoader();

    this.onModelStatus?.({ state: 'loading', progress: 0, detail: '正在载入自定义 3D 车模...' });
    const url = appendPinQuery(`/api/car-model.glb?v=${version || 1}`);
    loader.load(
      url,
      (gltf) => {
        if (!this.rootGroup) return;
        if (this.customGlbGroup) {
          this.rootGroup.remove(this.customGlbGroup);
          this.customGlbGroup = null;
        }
        const bundle = this.prepareGlbBundle(gltf.scene);
        this.customGlbGroup = bundle.group;
        this.activeGlbBundle = bundle;
        this.rootGroup.add(bundle.group);
        this.fitContactShadow(bundle.scaledX, Math.max(1.75, bundle.scaledZ));
        this.modelPopScale = 0.9;
        if (this.lastSyncedOpts) this.applyAppearanceToActiveModel(this.lastSyncedOpts);
        this.onModelStatus?.({ state: 'ready', progress: 100, detail: '自定义 3D 车模已就绪' });
      },
      (evt) => {
        if (evt.total > 0) {
          const pct = Math.min(99, Math.round((evt.loaded / evt.total) * 100));
          this.onModelStatus?.({ state: 'loading', progress: pct, detail: `正在载入自定义车模 ${pct}%` });
        }
      },
      () => {
        this.activateOfficialGlb('jiyue_07');
        this.onModelStatus?.({ state: 'error', detail: '自定义车模无法解析，已切换回极越 07' });
      }
    );
  }

  destroy(): void {
    this.mounted = false;
    this.glbCache.clear();
    this.glbLoadingKeys.clear();
    this.activeGlbBundle = null;
    this.posterEl?.remove();
    this.posterEl = null;
    if (this.dracoLoader) {
      this.dracoLoader.dispose();
      this.dracoLoader = null;
    }
    if (this.hdrEnvRT) {
      this.hdrEnvRT.dispose();
      this.hdrEnvRT = null;
    }
    if (this.envRT) {
      this.envRT.dispose();
      this.envRT = null;
    }
    if (this.pmrem) {
      this.pmrem.dispose();
      this.pmrem = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
  }
}
