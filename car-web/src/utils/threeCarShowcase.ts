import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { InteractiveCarColor, InteractiveWallpaperOptions, JiyueCarModelId } from '../types';
import { appendPinQuery } from './auth';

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
  const g = ctx.createRadialGradient(128, 256, 28, 128, 256, 126);
  g.addColorStop(0, 'rgba(0,0,0,0.78)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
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

  private rootGroup: THREE.Group | null = null;
  private builtInGroup: THREE.Group | null = null;
  private customGlbGroup: THREE.Group | null = null;
  private studioGroup: THREE.Group | null = null;
  private windGroup: THREE.Group | null = null;

  // Dynamic PBR refs
  private bodyMat: THREE.MeshPhysicalMaterial | null = null;
  private caliperMat: THREE.MeshStandardMaterial | null = null;
  private drlMat: THREE.MeshStandardMaterial | null = null;
  private aiPulseMat: THREE.MeshStandardMaterial | null = null;
  private tailMat: THREE.MeshStandardMaterial | null = null;
  private beamGroup: THREE.Group | null = null;
  private spoilerMesh: THREE.Object3D | null = null;
  private wheels: THREE.Object3D[] = [];
  private windLines: THREE.Line[] = [];

  private activeModelId: JiyueCarModelId = 'jiyue_07';
  private loadedGlbVersion = -1;
  private yaw = -0.62;
  private pitch = 0.24;
  private yawVel = 0.0028;
  private spoilerProgress = 0;
  private animT = 0;
  private mounted = false;

  mount(host: HTMLElement): boolean {
    this.host = host;
    try {
      const renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.className = 'cos-wallpaper-3d-canvas';

      host.innerHTML = '';
      host.appendChild(renderer.domElement);
      this.renderer = renderer;

      const scene = new THREE.Scene();
      this.scene = scene;

      // 专业影棚柔光箱环境贴图（赋予车漆与全景玻璃真实流动反射）
      const pmrem = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      this.envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = this.envRT.texture;
      roomEnv.dispose();
      this.pmrem = pmrem;

      const camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 60);
      camera.position.set(0, 2.0, 7.6);
      this.camera = camera;

      // 三点汽车摄影棚布光（主柔光顶灯 + 轮廓冷光 + 暖色补光）
      const amb = new THREE.AmbientLight(0xdbeafe, 0.42);
      scene.add(amb);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
      keyLight.position.set(5, 8, 6);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x7dd3fc, 1.45);
      rimLight.position.set(-6, 4.5, -5);
      scene.add(rimLight);

      const fillLight = new THREE.PointLight(0xa855f7, 1.2, 18);
      fillLight.position.set(0, 3.2, -5.5);
      scene.add(fillLight);

      this.rootGroup = new THREE.Group();
      scene.add(this.rootGroup);

      this.studioGroup = this.buildStudioStage();
      this.rootGroup.add(this.studioGroup);

      this.windGroup = this.buildWindTunnelLines();
      this.rootGroup.add(this.windGroup);

      this.rebuildBuiltInModel('jiyue_07');
      this.resize(host.clientWidth || window.innerWidth, host.clientHeight || window.innerHeight);
      this.mounted = true;
      return true;
    } catch {
      this.mounted = false;
      return false;
    }
  }

  isMounted(): boolean {
    return this.mounted && Boolean(this.renderer);
  }

  resize(w: number, h: number): void {
    if (!this.renderer || !this.camera) return;
    const width = Math.max(320, w);
    const height = Math.max(240, h);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  drag(dx: number, dy: number): void {
    this.yaw += dx * 0.0085;
    this.pitch = Math.max(0.08, Math.min(0.68, this.pitch + dy * 0.0045));
    this.yawVel = dx * 0.0038;
  }

  resetView(): void {
    this.yaw = -0.62;
    this.pitch = 0.24;
    this.yawVel = 0.003;
  }

  syncOptions(
    opts: InteractiveWallpaperOptions,
    customGlbConfigured: boolean,
    customGlbVersion: number
  ): void {
    if (!this.scene || !this.rootGroup) return;

    // 切换背景（透明叠加在壁纸之上 vs 暗黑影棚展厅）
    if (opts.carBackdrop === 'studio') {
      this.scene.background = new THREE.Color(0x050914);
      if (this.studioGroup) this.studioGroup.visible = true;
    } else {
      this.scene.background = null;
      if (this.studioGroup) this.studioGroup.visible = true;
    }

    // 切换车型（极越 07 / 极越 01 / 自定义 GLB）
    const targetModel: JiyueCarModelId =
      opts.carModel === 'custom_glb' && customGlbConfigured ? 'custom_glb' : opts.carModel === 'jiyue_01' ? 'jiyue_01' : 'jiyue_07';

    if (targetModel === 'custom_glb') {
      if (this.builtInGroup) this.builtInGroup.visible = false;
      if (this.customGlbGroup) this.customGlbGroup.visible = true;
      if (this.loadedGlbVersion !== customGlbVersion) {
        this.loadCustomGlb(customGlbVersion);
      }
    } else {
      if (this.customGlbGroup) this.customGlbGroup.visible = false;
      if (this.activeModelId !== targetModel || !this.builtInGroup) {
        this.rebuildBuiltInModel(targetModel);
      }
      if (this.builtInGroup) this.builtInGroup.visible = true;
    }

    // 更新车漆与运动卡钳
    const paint = JIYUE_PAINT_PALETTE[opts.carColor] || JIYUE_PAINT_PALETTE.purple;
    if (this.bodyMat) {
      this.bodyMat.color.setHex(paint.hex);
    }
    if (this.caliperMat) {
      this.caliperMat.color.setHex(paint.caliperHex);
    }
    if (this.drlMat) {
      this.drlMat.emissiveIntensity = opts.carLights ? 2.6 : 0.15;
    }
    if (this.tailMat) {
      this.tailMat.emissiveIntensity = opts.carLights ? 2.8 : 0.25;
    }
    if (this.beamGroup) {
      this.beamGroup.visible = opts.carLights;
    }
    if (this.windGroup) {
      this.windGroup.visible = opts.carWindTunnel;
    }
  }

  render(dt: number, opts: InteractiveWallpaperOptions, isDragging: boolean, fullscreenStage: boolean): void {
    if (!this.renderer || !this.scene || !this.camera || !this.rootGroup) return;
    this.animT += dt;

    if (!isDragging) {
      this.yaw += this.yawVel * dt * 60;
      const idleSpin = 0.0024;
      this.yawVel += (idleSpin - this.yawVel) * Math.min(1, dt * 2.4);
    }

    this.rootGroup.rotation.y = this.yaw;

    // 相机微俯视定位（桌面模式下稍微右偏避开左侧时钟与 Dock，全屏相框居中大气展示）
    const radius = fullscreenStage ? 6.8 : 7.6;
    const camY = 0.85 + Math.sin(this.pitch) * radius * 0.72;
    const camZ = Math.cos(this.pitch) * radius;
    this.camera.position.set(fullscreenStage ? 0 : -0.45, camY, camZ);
    this.camera.lookAt(fullscreenStage ? 0 : -0.2, 0.58, 0);

    // 车轮平顺旋转
    const wheelSpeed = opts.carWindTunnel ? 9.5 : 1.3;
    for (const w of this.wheels) {
      w.rotation.z -= dt * wheelSpeed;
    }

    // 极越 07 电动升降尾翼平滑动画
    if (this.spoilerMesh) {
      const targetSp = opts.carSpoilerUp ? 1 : 0;
      this.spoilerProgress += (targetSp - this.spoilerProgress) * Math.min(1, dt * 5.5);
      this.spoilerMesh.position.y = 0.99 + this.spoilerProgress * 0.14;
      this.spoilerMesh.rotation.z = -0.06 - this.spoilerProgress * 0.18;
    }

    // 极越 AI 像素智驾蓝/紫呼吸脉冲灯语
    if (this.aiPulseMat) {
      if (opts.carAiPulse) {
        const pulse = 0.5 + 0.5 * Math.sin(this.animT * 3.8);
        this.aiPulseMat.emissive.setHSL(0.56 + pulse * 0.18, 0.95, 0.56);
        this.aiPulseMat.emissiveIntensity = 1.4 + pulse * 1.8;
      } else {
        this.aiPulseMat.emissiveIntensity = 0.08;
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

  private buildStudioStage(): THREE.Group {
    const g = new THREE.Group();

    // 贴地软阴影椭圆（在透明叠加壁纸模式下提供真实接地感）
    const shadowGeo = new THREE.PlaneGeometry(3.2, 6.2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.85
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.rotation.z = Math.PI / 2;
    shadow.position.y = 0.01;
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

    this.builtInGroup = car;
    this.rootGroup.add(car);
  }

  private loadCustomGlb(version: number): void {
    this.loadedGlbVersion = version;
    const loader = new GLTFLoader();
    const url = appendPinQuery(`/api/car-model.glb?v=${version || 1}`);
    loader.load(
      url,
      (gltf) => {
        if (!this.rootGroup) return;
        if (this.customGlbGroup) {
          this.rootGroup.remove(this.customGlbGroup);
          this.customGlbGroup = null;
        }
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const normScale = 4.9 / maxDim;
        model.scale.setScalar(normScale);
        model.position.set(-center.x * normScale, -box.min.y * normScale + 0.02, -center.z * normScale);
        model.traverse((obj) => {
          if (obj instanceof THREE.Mesh && obj.material instanceof THREE.MeshStandardMaterial) {
            obj.material.envMapIntensity = Math.max(1.2, obj.material.envMapIntensity || 1.0);
          }
        });
        const holder = new THREE.Group();
        holder.add(model);
        this.customGlbGroup = holder;
        this.rootGroup.add(holder);
      },
      undefined,
      () => {
        // 加载失败时自动回退至内置极越 07 PBR 车模
        if (this.builtInGroup) this.builtInGroup.visible = true;
      }
    );
  }

  destroy(): void {
    this.mounted = false;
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
