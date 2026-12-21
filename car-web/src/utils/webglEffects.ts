import type { WebTheme } from './theme';

export type WebGLEffectMode = 'rain' | 'aurora' | 'snow' | 'clear' | 'fluid';

/**
 * 针对 4K 超宽车机屏（如 4064×1920）智能封顶 WebGL 片元缓冲区长边，
 * 在硬件线性采样下保持肉眼近无损观感，同时将片元着色器像素量降低 ~75%，稳住 60fps 并防发烫。
 */
export function computeClampedGlBufferSize(
  width: number,
  height: number,
  dpr: number,
  maxLongEdge = 1920
): { width: number; height: number } {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const safeDpr = Math.max(0.5, Math.min(2, dpr || 1));
  let rw = Math.max(1, Math.floor(safeW * safeDpr));
  let rh = Math.max(1, Math.floor(safeH * safeDpr));
  const longEdge = Math.max(rw, rh);
  if (longEdge > maxLongEdge) {
    const scale = maxLongEdge / longEdge;
    rw = Math.max(1, Math.round(rw * scale));
    rh = Math.max(1, Math.round(rh * scale));
  }
  return { width: rw, height: rh };
}

interface TrailPoint {
  x: number; // 0..1
  y: number; // 0..1
  age: number; // seconds
  strength: number;
}

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

// 逼真雨滴玻璃 + 擦雾交互着色器（透明叠合于任意照片/视频壁纸之上）
const RAIN_FRAG_SRC = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uLight;
uniform sampler2D uFogTex;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 rainLayer(vec2 uv, float t, float scale) {
  vec2 aspect = vec2(2.0, 1.0);
  vec2 st = uv * scale * aspect;
  st.y += t * 0.24;
  vec2 id = floor(st);
  float n = hash12(id);
  st.y += n;
  id = floor(st);
  vec2 gv = fract(st) - 0.5;

  float ti = t + n * 6.2831;
  float y = -sin(ti + sin(ti + sin(ti) * 0.5)) * 0.42;
  float x = (hash12(id + 13.7) - 0.5) * 0.65;
  float w = uv.y * 10.0;
  x += (0.4 - abs(x)) * sin(3.0 * w) * pow(sin(w), 6.0) * 0.28;

  vec2 p = (gv - vec2(x, y)) / aspect;
  float d = length(p);
  float drop = smoothstep(0.055, 0.018, d);

  // 拖尾细水珠
  vec2 trailPos = (gv - vec2(x, t * 0.24)) / aspect;
  trailPos.y = (fract(trailPos.y * 8.0) - 0.5) / 8.0;
  float trailMask = smoothstep(-0.02, 0.04, gv.y - y) * smoothstep(0.48, y, gv.y);
  float trailDrop = smoothstep(0.026, 0.008, length(trailPos)) * trailMask * 0.85;

  // 湿润水痕
  float fogTrail = smoothstep(-0.04, 0.04, gv.y - y) * smoothstep(0.5, y, gv.y);
  fogTrail *= smoothstep(0.048, 0.015, abs(gv.x - x));

  // 水珠法线近似用于折射高光
  vec2 normal = p * drop * 16.0 + trailPos * trailDrop * 18.0;
  float mask = clamp(drop + trailDrop, 0.0, 1.0);
  return vec3(normal, mask + fogTrail * 0.35);
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 uvA = vec2(uv.x * aspect, uv.y);

  // 采样离屏手指擦雾蒙版（1 = 有雾气，0 = 已被手指擦净）
  float fogMask = texture2D(uFogTex, vec2(uv.x, 1.0 - uv.y)).r;

  // 静止微凝水珠层
  vec2 sUv = uvA * 18.0;
  vec2 sId = floor(sUv);
  vec2 sGv = fract(sUv) - 0.5;
  float sn = hash12(sId);
  vec2 sOff = vec2(sn - 0.5, fract(sn * 31.7) - 0.5) * 0.58;
  float sRad = 0.06 + fract(sn * 17.3) * 0.09;
  float sDist = length(sGv - sOff);
  float staticDrop = smoothstep(sRad, sRad * 0.25, sDist) * smoothstep(0.25, 0.9, sn);
  vec2 staticNorm = (sGv - sOff) * staticDrop * 6.0;

  // 两层重力滑落大雨滴
  vec3 l1 = rainLayer(uvA, uTime * 0.82, 3.2);
  vec3 l2 = rainLayer(uvA + vec2(1.7, 0.4), uTime * 0.62, 5.4);

  vec2 norm = staticNorm * 0.45 + l1.xy * 1.1 + l2.xy * 0.78;
  float dropBody = clamp(staticDrop * 0.55 + l1.z + l2.z * 0.85, 0.0, 1.0);
  float wetClear = clamp(l1.z * 1.15 + l2.z * 0.85, 0.0, 1.0);

  // 雾气凝结感（水滴滑过或手指擦过的轨迹自动变清透）
  float effectiveFog = fogMask * (1.0 - wetClear * 0.78);
  vec3 fogTint = mix(vec3(0.76, 0.85, 0.96), vec3(0.92, 0.96, 1.0), uLight);
  float grain = (hash12(uv * uRes * 0.35 + fract(uTime) * 0.1) - 0.5) * 0.05;

  // 水珠顶部菲涅尔高光 + 底部深色焦散阴影（让水珠在任意壁纸上极具立体玻璃感）
  vec2 lightDir = normalize(vec2(-0.45, 0.85));
  float spec = pow(max(0.0, dot(normalize(vec3(norm, 0.55)), normalize(vec3(lightDir, 0.72)))), 18.0);
  float rim = smoothstep(0.08, 0.65, length(norm));
  float bottomShade = smoothstep(0.0, 0.55, -norm.y) * rim;

  vec3 waterColor = mix(vec3(0.06, 0.12, 0.22), vec3(0.92, 0.97, 1.0), clamp(0.45 + spec * 1.6 - bottomShade * 0.65, 0.0, 1.0));
  waterColor += vec3(0.85, 0.95, 1.0) * spec * 1.25;

  // 擦雾边缘湿润微光
  float edgeGlow = smoothstep(0.05, 0.4, fogMask) * smoothstep(0.85, 0.35, fogMask) * 0.12;

  float fogAlpha = effectiveFog * mix(0.40, 0.34, uLight) + edgeGlow;
  float dropAlpha = clamp(rim * 0.68 + spec * 0.92 + bottomShade * 0.34, 0.0, 0.94);

  vec3 outCol = mix(fogTint + grain, waterColor, clamp(dropAlpha / max(0.001, fogAlpha + dropAlpha), 0.0, 1.0));
  float outAlpha = clamp(fogAlpha + dropAlpha * (1.0 - fogAlpha * 0.45), 0.0, 0.92);

  gl_FragColor = vec4(outCol * outAlpha, outAlpha);
}
`;

// 体积极光 FBM 着色器（透明发光叠加在壁纸之上）
const AURORA_FRAG_SRC = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uPointer;
uniform float uLight;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.04;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = vUv;
  float pDist = length(uv - uPointer);
  float bend = exp(-pDist * 3.8) * 0.16;

  vec3 accum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float speed = 0.14 + fi * 0.05;
    vec2 q = vec2(uv.x * (2.2 + fi * 0.7) + uTime * speed, uv.y * 1.4 - fi * 0.3);
    float n = fbm(q + vec2(fbm(q * 1.3 - uTime * 0.08), bend * 2.4));
    float ribbonY = 0.42 + fi * 0.16 + (n - 0.5) * 0.34 + sin(uv.x * 4.5 + uTime * 0.4 + fi) * 0.06;
    float curtain = exp(-abs(uv.y - ribbonY) * (7.5 - fi * 1.1));
    float verticalRays = 0.55 + 0.45 * noise(vec2(uv.x * 26.0 + uTime * 0.6, fi * 5.0));
    float intensity = curtain * verticalRays * smoothstep(0.05, 0.35, uv.y) * smoothstep(0.98, 0.62, uv.y);

    vec3 colA = vec3(0.08, 0.92, 0.64); // 极光翡翠
    vec3 colB = vec3(0.22, 0.68, 0.98); // 冰川青蓝
    vec3 colC = vec3(0.66, 0.34, 0.98); // 极越幻紫
    vec3 bandCol = mix(colA, colB, clamp(uv.x + fi * 0.2, 0.0, 1.0));
    bandCol = mix(bandCol, colC, clamp((uv.y - 0.45) * 1.8, 0.0, 1.0));
    accum += bandCol * intensity * (0.58 - fi * 0.1);
  }

  // 触控微光增强
  accum += vec3(0.45, 0.85, 1.0) * exp(-pDist * 6.5) * 0.32;
  float alpha = clamp(max(accum.r, max(accum.g, accum.b)) * mix(0.88, 0.58, uLight), 0.0, 0.86);
  gl_FragColor = vec4(accum * alpha, alpha);
}
`;

// Curl-Noise 流体丝绸光场 + 触控焦散水波（透明叠加于任意壁纸之上）
const FLUID_FRAG_SRC = `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uLight;
uniform float uIntensity;
uniform vec4 uTrails[12]; // xy = uv, z = age, w = strength

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(41.1, 289.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = vec2(vUv.x * aspect, vUv.y);

  // Domain-warped 流体丝绸速度场
  vec2 q = vec2(fbm(p * 1.45 + vec2(uTime * 0.14, -uTime * 0.09)), fbm(p * 1.45 + vec2(5.2, 1.3) - uTime * 0.11));
  vec2 r = vec2(fbm(p * 1.8 + 2.6 * q + vec2(1.7, 9.2) + uTime * 0.12), fbm(p * 1.8 + 2.6 * q + vec2(8.3, 2.8) - uTime * 0.10));
  float f = fbm(p * 1.5 + 2.2 * r);

  // 丝绸折光脊线
  float silk = pow(clamp(sin(f * 8.5 + r.x * 3.0) * 0.5 + 0.5, 0.0, 1.0), 3.0);
  vec3 c1 = mix(vec3(0.22, 0.74, 0.98), vec3(0.08, 0.52, 0.92), uLight);
  vec3 c2 = mix(vec3(0.58, 0.28, 0.98), vec3(0.48, 0.26, 0.88), uLight);
  vec3 c3 = mix(vec3(0.12, 0.88, 0.68), vec3(0.16, 0.72, 0.74), uLight);

  vec3 col = mix(c1, c2, clamp(q.x * 1.25, 0.0, 1.0));
  col = mix(col, c3, clamp(r.y * 0.9, 0.0, 1.0));
  vec3 silkGlow = col * (silk * 0.52 + f * 0.22) * uIntensity;

  // 触控尾迹流光与水波焦散环
  vec3 touchAccum = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    vec4 tr = uTrails[i];
    if (tr.w <= 0.001) continue;
    vec2 tp = vec2(tr.x * aspect, tr.y);
    float d = length(p - tp);
    float fade = exp(-tr.z * 1.35) * tr.w;
    float orb = exp(-d * 6.5) * fade * 0.85;
    float rippleR = 0.04 + tr.z * 0.34;
    float ring = exp(-pow((d - rippleR) * 26.0, 2.0)) * fade * 0.72;
    vec3 tCol = mix(vec3(0.45, 0.88, 1.0), vec3(0.82, 0.48, 1.0), clamp(tr.z * 0.6, 0.0, 1.0));
    touchAccum += tCol * (orb + ring);
  }

  vec3 finalCol = silkGlow + touchAccum;
  float alpha = clamp(max(finalCol.r, max(finalCol.g, finalCol.b)) * mix(0.76, 0.48, uLight), 0.0, 0.86);
  gl_FragColor = vec4(finalCol * alpha, alpha);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type);
  if (!sh) return null;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh);
    return null;
  }
  return sh;
}

function linkProgram(gl: WebGLRenderingContext, fragSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

/**
 * WebGL GPU 逼真特效渲染器（支持细雨擦雾折射玻璃、体积极光、流体丝绸光场）
 * 若浏览器禁用 WebGL，isReady() 返回 false，调用方自动回退 Canvas 2D。
 */
export class WebGLEffectRenderer {
  private canvas: HTMLCanvasElement | null = null;
  private gl: WebGLRenderingContext | null = null;
  private quadBuf: WebGLBuffer | null = null;
  private programs: Partial<Record<'rain' | 'aurora' | 'fluid', WebGLProgram>> = {};

  private fogCanvas: HTMLCanvasElement | null = null;
  private fogCtx: CanvasRenderingContext2D | null = null;
  private fogTex: WebGLTexture | null = null;
  private fogDirty = true;

  private trails: TrailPoint[] = [];
  private pointerUvX = 0.5;
  private pointerUvY = 0.5;
  private ready = false;

  mount(canvas: HTMLCanvasElement): boolean {
    this.canvas = canvas;
    try {
      const gl =
        (canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false }) as WebGLRenderingContext | null) ||
        (canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true }) as WebGLRenderingContext | null);
      if (!gl) return false;
      this.gl = gl;

      const rainP = linkProgram(gl, RAIN_FRAG_SRC);
      const auroraP = linkProgram(gl, AURORA_FRAG_SRC);
      const fluidP = linkProgram(gl, FLUID_FRAG_SRC);
      if (!rainP || !auroraP || !fluidP) return false;
      this.programs = { rain: rainP, aurora: auroraP, fluid: fluidP };

      this.quadBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      // 离屏 512x256 水雾贴图
      this.fogCanvas = document.createElement('canvas');
      this.fogCanvas.width = 512;
      this.fogCanvas.height = 256;
      this.fogCtx = this.fogCanvas.getContext('2d');
      this.resetFog();

      this.fogTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.uploadFogTexture();

      this.ready = true;
      return true;
    } catch {
      this.ready = false;
      return false;
    }
  }

  isReady(): boolean {
    return this.ready && Boolean(this.gl);
  }

  resize(width: number, height: number, dpr: number): void {
    if (!this.canvas || !this.gl) return;
    const { width: rw, height: rh } = computeClampedGlBufferSize(width, height, dpr, 1920);
    if (this.canvas.width !== rw || this.canvas.height !== rh) {
      this.canvas.width = rw;
      this.canvas.height = rh;
    }
    this.gl.viewport(0, 0, rw, rh);
  }

  resetFog(): void {
    if (!this.fogCanvas || !this.fogCtx) return;
    this.fogCtx.globalCompositeOperation = 'source-over';
    this.fogCtx.fillStyle = '#d8d8d8';
    this.fogCtx.fillRect(0, 0, this.fogCanvas.width, this.fogCanvas.height);
    this.fogDirty = true;
  }

  wipeFogUv(u: number, v: number, radiusPx: number, viewW: number): void {
    if (!this.fogCanvas || !this.fogCtx) return;
    const cx = u * this.fogCanvas.width;
    const cy = v * this.fogCanvas.height;
    const r = Math.max(10, (radiusPx / Math.max(1, viewW)) * this.fogCanvas.width);
    const grad = this.fogCtx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r);
    grad.addColorStop(0, 'rgba(0,0,0,0.95)');
    grad.addColorStop(0.65, 'rgba(0,0,0,0.55)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    this.fogCtx.save();
    this.fogCtx.globalCompositeOperation = 'source-over';
    this.fogCtx.fillStyle = grad;
    this.fogCtx.beginPath();
    this.fogCtx.arc(cx, cy, r, 0, Math.PI * 2);
    this.fogCtx.fill();
    this.fogCtx.restore();
    this.fogDirty = true;
  }

  pushTrail(u: number, v: number, strength = 1.0): void {
    this.pointerUvX = u;
    this.pointerUvY = 1 - v; // WebGL Y up
    this.trails.unshift({ x: u, y: 1 - v, age: 0, strength });
    if (this.trails.length > 12) this.trails.pop();
  }

  setPointer(u: number, v: number): void {
    this.pointerUvX = u;
    this.pointerUvY = 1 - v;
  }

  render(mode: 'rain' | 'aurora' | 'fluid', time: number, dt: number, theme: WebTheme, intensity = 0.85): void {
    const gl = this.gl;
    const prog = this.programs[mode];
    if (!gl || !prog || !this.canvas || !this.quadBuf) return;

    // 衰减触控尾迹
    for (let i = this.trails.length - 1; i >= 0; i--) {
      this.trails[i].age += dt;
      if (this.trails[i].age > 3.2) this.trails.splice(i, 1);
    }

    // 细雨模式：水雾缓慢自然回凝（约 18 秒恢复）
    if (mode === 'rain' && this.fogCanvas && this.fogCtx) {
      this.fogCtx.globalCompositeOperation = 'source-over';
      this.fogCtx.fillStyle = `rgba(216, 216, 216, ${(dt * 0.055).toFixed(4)})`;
      this.fogCtx.fillRect(0, 0, this.fogCanvas.width, this.fogCanvas.height);
      this.fogDirty = true;
      if (this.fogDirty) {
        this.uploadFogTexture();
      }
    }

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    const posLoc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, 'uRes');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uLight = gl.getUniformLocation(prog, 'uLight');
    if (uRes) gl.uniform2f(uRes, this.canvas.width, this.canvas.height);
    if (uTime) gl.uniform1f(uTime, time);
    if (uLight) gl.uniform1f(uLight, theme === 'light' ? 1.0 : 0.0);

    if (mode === 'rain' && this.fogTex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.fogTex);
      const uFog = gl.getUniformLocation(prog, 'uFogTex');
      if (uFog) gl.uniform1i(uFog, 0);
    } else if (mode === 'aurora') {
      const uPtr = gl.getUniformLocation(prog, 'uPointer');
      if (uPtr) gl.uniform2f(uPtr, this.pointerUvX, this.pointerUvY);
    } else if (mode === 'fluid') {
      const uInt = gl.getUniformLocation(prog, 'uIntensity');
      if (uInt) gl.uniform1f(uInt, intensity);
      const flat = new Float32Array(12 * 4);
      for (let i = 0; i < Math.min(12, this.trails.length); i++) {
        flat[i * 4 + 0] = this.trails[i].x;
        flat[i * 4 + 1] = this.trails[i].y;
        flat[i * 4 + 2] = this.trails[i].age;
        flat[i * 4 + 3] = this.trails[i].strength;
      }
      const uTr = gl.getUniformLocation(prog, 'uTrails');
      if (uTr) gl.uniform4fv(uTr, flat);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private uploadFogTexture(): void {
    if (!this.gl || !this.fogTex || !this.fogCanvas) return;
    this.gl.bindTexture(this.gl.TEXTURE_2D, this.fogTex);
    this.gl.texImage2D(this.gl.TEXTURE_2D, 0, this.gl.RGBA, this.gl.RGBA, this.gl.UNSIGNED_BYTE, this.fogCanvas);
    this.fogDirty = false;
  }

  destroy(): void {
    if (this.gl) {
      Object.values(this.programs).forEach((p) => {
        if (p) this.gl?.deleteProgram(p);
      });
      if (this.quadBuf) this.gl.deleteBuffer(this.quadBuf);
      if (this.fogTex) this.gl.deleteTexture(this.fogTex);
    }
    this.programs = {};
    this.ready = false;
  }
}
