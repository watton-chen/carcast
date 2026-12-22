import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const assetsDir = path.join(__dirname, 'assets');

const customPhotoArg = process.argv[2];
const heroPath = customPhotoArg ? path.resolve(customPhotoArg) : path.join(assetsDir, 'robo_x_hero.webp');
const depthPath = path.join(assetsDir, 'robo_x_depth.webp');

const ext = path.extname(heroPath).toLowerCase();
const heroMime =
  ext === '.png' ? 'image/png' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/webp';
const heroDataUri = `data:${heroMime};base64,${fs.readFileSync(heroPath).toString('base64')}`;
const depthDataUri = `data:image/webp;base64,${fs.readFileSync(depthPath).toString('base64')}`;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
  <title>ROBO X · 2.5D 影棚实拍交互壁纸</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; -webkit-tap-highlight-color: transparent; }
    html, body, #stage {
      width: 100%;
      height: 100%;
      overflow: hidden;
      background: #04060c;
      font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "SF Pro Display", sans-serif;
    }
    #stage {
      position: relative;
      touch-action: none;
      cursor: grab;
    }
    #stage:active { cursor: grabbing; }
    #glCanvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      display: block;
    }
    .hud-wrap {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translate3d(-50%, 0, 0);
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 7px 10px;
      border-radius: 999px;
      background: rgba(10, 14, 24, 0.56);
      backdrop-filter: blur(18px) saturate(145%);
      -webkit-backdrop-filter: blur(18px) saturate(145%);
      border: 1px solid rgba(255, 255, 255, 0.16);
      z-index: 10;
      max-width: 94vw;
      overflow-x: auto;
      opacity: 1;
      transition: opacity 0.45s ease, transform 0.45s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .hud-wrap.is-idle {
      opacity: 0;
      transform: translate3d(-50%, 10px, 0);
      pointer-events: none;
    }
    .hud-wrap button {
      appearance: none;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.07);
      color: #e2e8f0;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 13px;
      border-radius: 999px;
      cursor: pointer;
      white-space: nowrap;
      transition: transform 0.16s ease, opacity 0.16s ease;
    }
    .hud-wrap button:active { transform: scale(0.95); }
    .hud-wrap button.active {
      background: linear-gradient(135deg, #8b46f7, #6b21d9);
      border-color: rgba(255, 255, 255, 0.34);
      color: #ffffff;
    }
    .sep {
      width: 1px;
      height: 18px;
      background: rgba(255, 255, 255, 0.16);
      flex-shrink: 0;
    }
    .hint-pill {
      position: fixed;
      top: 18px;
      left: 50%;
      transform: translate3d(-50%, 0, 0);
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 500;
      color: rgba(241, 245, 249, 0.85);
      background: rgba(10, 14, 24, 0.5);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      border: 1px solid rgba(255, 255, 255, 0.13);
      pointer-events: none;
      opacity: 1;
      transition: opacity 0.5s ease;
    }
    .hint-pill.is-idle { opacity: 0; }
  </style>
</head>
<body>
  <div id="stage">
    <canvas id="glCanvas"></canvas>
    <div class="hint-pill" id="hintPill">划屏体验 2.5D 景深视差 · 轻点车身唤醒车灯流光</div>
    <div class="hud-wrap" id="hud">
      <button data-atmo="studio" class="active">清透影棚</button>
      <button data-atmo="rain">暗夜微雨</button>
      <button data-atmo="dust">光尘赛道</button>
      <span class="sep"></span>
      <button id="btnWake">车灯唤醒</button>
      <button id="btnGlow" class="active">星紫底盘</button>
      <button id="btnSweep" class="active">车身扫光</button>
    </div>
  </div>
  <script>
    (function () {
      const HERO_SRC = ${JSON.stringify(heroDataUri)};
      const DEPTH_SRC = ${JSON.stringify(depthDataUri)};

      const canvas = document.getElementById('glCanvas');
      const stage = document.getElementById('stage');
      const hud = document.getElementById('hud');
      const hintPill = document.getElementById('hintPill');

      const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
      if (!gl) {
        stage.style.background = 'url(' + HERO_SRC + ') center/cover no-repeat';
        return;
      }

      const VERT = \`
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = aPos * 0.5 + 0.5;
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      \`;

      const FRAG = \`
        precision highp float;
        varying vec2 vUv;
        uniform sampler2D uColorTex;
        uniform sampler2D uDepthTex;
        uniform vec2 uRes;
        uniform vec2 uImgSize;
        uniform vec2 uParallax;   // -1..1
        uniform float uTime;
        uniform float uWake;      // 0..1 headlight welcome surge
        uniform float uGlowMode;  // 0=off, 1=purple, 2=cyan
        uniform float uSweepOn;   // 0..1
        uniform float uAtmo;      // 0=studio, 1=rain, 2=dust
        uniform float uMusic;     // 0..1 music reactive pulse

        float hash12(vec2 p) {
          vec3 p3 = fract(vec3(p.xyx) * 0.1031);
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z);
        }

        // Cover-fit UV 映射（适配 21:9 超宽车机屏与 16:9 屏，且预留 4% 视差安全边距避免露边）
        vec2 coverUv(vec2 uv) {
          float screenAspect = uRes.x / max(1.0, uRes.y);
          float imgAspect = uImgSize.x / max(1.0, uImgSize.y);
          vec2 s = uv - 0.5;
          if (screenAspect > imgAspect) {
            s.y *= imgAspect / screenAspect;
          } else {
            s.x *= screenAspect / imgAspect;
          }
          // 轻微向画面中下部聚焦，让超宽车机屏完整展现整车与地面倒影
          s.y += (screenAspect > imgAspect) ? 0.045 : 0.0;
          s *= 0.94;
          return s + 0.5;
        }

        // 精细雨滴玻璃折射层（用于「暗夜微雨」模式）
        vec3 rainDropLayer(vec2 uv, float t, float scale) {
          vec2 asp = vec2(2.0, 1.0);
          vec2 st = uv * scale * asp;
          st.y += t * 0.22;
          vec2 id = floor(st);
          float n = hash12(id);
          st.y += n;
          id = floor(st);
          vec2 gv = fract(st) - 0.5;
          float ti = t + n * 6.2831;
          float y = -sin(ti + sin(ti + sin(ti) * 0.5)) * 0.42;
          float x = (hash12(id + 17.3) - 0.5) * 0.62;
          float w = uv.y * 9.0;
          x += (0.4 - abs(x)) * sin(3.0 * w) * pow(sin(w), 6.0) * 0.24;
          vec2 p = (gv - vec2(x, y)) / asp;
          float d = length(p);
          float drop = smoothstep(0.052, 0.016, d);
          vec2 trailP = (gv - vec2(x, t * 0.22)) / asp;
          trailP.y = (fract(trailP.y * 8.0) - 0.5) / 8.0;
          float trailMask = smoothstep(-0.02, 0.04, gv.y - y) * smoothstep(0.46, y, gv.y);
          float trail = smoothstep(0.024, 0.008, length(trailP)) * trailMask * 0.78;
          vec2 normal = p * drop * 15.0 + trailP * trail * 16.0;
          return vec3(normal, clamp(drop + trail, 0.0, 1.0));
        }

        // 精准车灯变形宽银幕眩光（克制锐利，峰值唤醒也绝不过曝死白）
        vec3 headlightFlare(vec2 uv, vec2 pos, float intensity, vec3 tint) {
          vec2 d = uv - pos;
          d.x *= uImgSize.x / max(1.0, uImgSize.y);
          float core = exp(-dot(d, d) * 620.0) * 0.82;
          float halo = exp(-dot(d, d) * 42.0) * 0.24;
          // 电影级极细水平拉丝变形光晕
          float streak = exp(-abs(d.y) * 95.0) * exp(-abs(d.x) * 5.2) * 0.56;
          return (vec3(1.0, 0.99, 1.0) * core + tint * (halo + streak)) * intensity;
        }

        void main() {
          vec2 baseUv = coverUv(vec2(vUv.x, 1.0 - vUv.y));

          // 1. 多步深度视差偏移（6 步逼近，避免边缘撕裂重影）
          vec2 offsetMax = uParallax * vec2(0.024, 0.014);
          vec2 pUv = baseUv;
          float dSample = 0.0;
          for (int i = 0; i < 6; i++) {
            dSample = texture2D(uDepthTex, clamp(pUv, 0.002, 0.998)).r;
            pUv = baseUv - offsetMax * (dSample - 0.45);
          }

          // 2. 可选「暗夜微雨」真实玻璃水珠折射
          vec2 rainOff = vec2(0.0);
          float rainSpec = 0.0;
          if (uAtmo > 0.5 && uAtmo < 1.5) {
            vec2 rUv = vec2(vUv.x * (uRes.x / max(1.0, uRes.y)), vUv.y);
            vec3 r1 = rainDropLayer(rUv, uTime * 0.78, 3.0);
            vec3 r2 = rainDropLayer(rUv + vec2(1.4, 0.6), uTime * 0.56, 5.2);
            rainOff = (r1.xy * 0.012 + r2.xy * 0.008);
            rainSpec = clamp(r1.z * 0.55 + r2.z * 0.4, 0.0, 1.0);
          }

          vec2 finalUv = clamp(pUv + rainOff, 0.002, 0.998);
          vec3 col = texture2D(uColorTex, finalUv).rgb;
          float luma = dot(col, vec3(0.299, 0.587, 0.114));

          // 3. 车身影棚流光扫光（仅作用于前景车身曲线，按真实碳纤反光权重自然贴合）
          if (uSweepOn > 0.5) {
            float carMask = smoothstep(0.52, 0.80, dSample) * smoothstep(0.79, 0.70, finalUv.y);
            float sweepPos = fract(uTime * 0.14) * 1.9 - 0.45;
            float diag = finalUv.x * 0.88 + finalUv.y * 0.35;
            float band = exp(-pow((diag - sweepPos) * 7.5, 2.0));
            float wakeBand = uWake * exp(-pow((diag - (1.0 - uWake * 1.15)) * 6.0, 2.0));
            vec3 sweepCol = mix(vec3(0.75, 0.88, 1.0), vec3(0.68, 0.48, 1.0), 0.38);
            col += sweepCol * (band * 0.24 + wakeBand * 0.42) * carMask * (0.35 + luma * 1.6);
          }

          // 4. 精准绑定双前灯坐标的 LED 车灯呼吸 + 唤醒电影拉丝眩光
          vec2 hlNear = vec2(0.585, 0.620);
          vec2 hlFar  = vec2(0.825, 0.590);
          float idleBreath = 0.24 + 0.10 * sin(uTime * 2.1);
          float hlPower = idleBreath + uWake * 0.72 + uMusic * 0.22;
          vec3 hlTint = mix(vec3(0.55, 0.88, 1.0), vec3(0.68, 0.45, 1.0), uWake * 0.35);
          col += headlightFlare(finalUv, hlNear, hlPower, hlTint);
          col += headlightFlare(finalUv, hlFar, hlPower * 0.82, hlTint);

          // 车头地面反光柔晕增强
          vec2 floorBounce = (finalUv - vec2(0.67, 0.83)) * vec2(1.8, 5.2);
          float bounceMask = exp(-dot(floorBounce, floorBounce) * 1.6);
          col += hlTint * bounceMask * (0.08 + uWake * 0.26);

          // 5. 极越紫 / 冰川青底盘氛围灯（跟随音乐节拍轻柔呼吸，精准投射在底盘与地面之间）
          if (uGlowMode > 0.5) {
            vec2 gPos = (finalUv - vec2(0.53, 0.755)) * vec2(1.9, 10.5);
            float underShape = exp(-dot(gPos, gPos) * 1.55);
            // 仅照亮底盘下沿与地面，不覆盖车身上半部分
            float floorOnly = smoothstep(0.68, 0.75, finalUv.y);
            float beat = 0.72 + 0.28 * sin(uTime * (2.6 + uMusic * 5.2));
            vec3 glowCol = (uGlowMode < 1.5)
              ? mix(vec3(0.48, 0.20, 0.96), vec3(0.24, 0.72, 0.98), 0.22 + 0.22 * sin(uTime * 1.3))
              : vec3(0.18, 0.78, 0.98);
            col += glowCol * underShape * floorOnly * beat * (0.34 + uMusic * 0.26 + uWake * 0.22);

            // 前轮极越紫六活塞卡钳微弱光晕呼应
            vec2 calD = (finalUv - vec2(0.448, 0.628)) * vec2(12.0, 7.0);
            float calGlow = exp(-dot(calD, calD) * 2.2);
            col += vec3(0.58, 0.24, 1.0) * calGlow * (0.14 + uMusic * 0.18);
          }

          // 6. 可选「光尘赛道」体积漂浮微粒
          if (uAtmo > 1.5) {
            for (int i = 0; i < 16; i++) {
              float fi = float(i);
              float sx = fract(hash12(vec2(fi, 3.1)) + uTime * (0.025 + 0.02 * hash12(vec2(fi, 7.7))));
              float sy = fract(hash12(vec2(fi, 9.4)) + sin(uTime * 0.6 + fi) * 0.03);
              vec2 dp = (vUv - vec2(sx, sy)) * vec2(uRes.x / max(1.0, uRes.y), 1.0);
              float mote = exp(-dot(dp, dp) * 9000.0);
              vec3 mCol = (mod(fi, 2.0) < 0.5) ? vec3(0.66, 0.45, 1.0) : vec3(0.35, 0.85, 1.0);
              col += mCol * mote * (0.55 + 0.45 * sin(uTime * 3.0 + fi));
            }
          }

          // 暗夜微雨玻璃高光
          if (rainSpec > 0.01) {
            col += vec3(0.75, 0.88, 1.0) * rainSpec * 0.14;
          }

          // 电影感边缘柔化暗角，与车机屏幕自然融合
          vec2 vig = vUv - 0.5;
          col *= 1.0 - dot(vig, vig) * 0.34;

          gl_FragColor = vec4(col, 1.0);
        }
      \`;

      function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          console.error(gl.getShaderInfoLog(s));
        }
        return s;
      }

      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      gl.useProgram(prog);

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const posLoc = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      function makeTexture(unit, src, onLoad) {
        const tex = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([8, 10, 18, 255]));
        const img = new Image();
        img.onload = function () {
          gl.activeTexture(gl.TEXTURE0 + unit);
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          if (onLoad) onLoad(img);
        };
        img.src = src;
        return tex;
      }

      let imgW = 1344, imgH = 756;
      let loadedCount = 0;
      const colorTex = makeTexture(0, HERO_SRC, (im) => { imgW = im.naturalWidth || 1344; imgH = im.naturalHeight || 756; loadedCount++; });
      const depthTex = makeTexture(1, DEPTH_SRC, () => { loadedCount++; });

      const uColorTex = gl.getUniformLocation(prog, 'uColorTex');
      const uDepthTex = gl.getUniformLocation(prog, 'uDepthTex');
      const uRes = gl.getUniformLocation(prog, 'uRes');
      const uImgSize = gl.getUniformLocation(prog, 'uImgSize');
      const uParallax = gl.getUniformLocation(prog, 'uParallax');
      const uTime = gl.getUniformLocation(prog, 'uTime');
      const uWake = gl.getUniformLocation(prog, 'uWake');
      const uGlowMode = gl.getUniformLocation(prog, 'uGlowMode');
      const uSweepOn = gl.getUniformLocation(prog, 'uSweepOn');
      const uAtmo = gl.getUniformLocation(prog, 'uAtmo');
      const uMusic = gl.getUniformLocation(prog, 'uMusic');

      gl.uniform1i(uColorTex, 0);
      gl.uniform1i(uDepthTex, 1);

      let px = 0, py = 0, targetPx = 0, targetPy = 0;
      let wakeEnergy = 0.9; // 开屏自动播放一次车灯迎宾唤醒
      let glowMode = 1;     // 0=off, 1=purple, 2=cyan
      let sweepOn = true;
      let atmoMode = 0;     // 0=studio, 1=rain, 2=dust
      let musicPlaying = false;
      let paused = false;
      let burnInGuard = true;
      let dragging = false;
      let lastInteract = Date.now();
      let idleHudTimer = null;

      function wakeHud() {
        lastInteract = Date.now();
        hud.classList.remove('is-idle');
        hintPill.classList.remove('is-idle');
        if (idleHudTimer) clearTimeout(idleHudTimer);
        idleHudTimer = setTimeout(() => {
          hud.classList.add('is-idle');
          hintPill.classList.add('is-idle');
        }, 4800);
      }
      wakeHud();

      function resize() {
        const w = Math.max(320, window.innerWidth);
        const h = Math.max(240, window.innerHeight);
        const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        let rw = Math.floor(w * dpr);
        let rh = Math.floor(h * dpr);
        const longEdge = Math.max(rw, rh);
        if (longEdge > 1920) {
          const s = 1920 / longEdge;
          rw = Math.round(rw * s);
          rh = Math.round(rh * s);
        }
        canvas.width = rw;
        canvas.height = rh;
        gl.viewport(0, 0, rw, rh);
      }
      resize();
      window.addEventListener('resize', resize, { passive: true });

      let downX = 0, downY = 0, moved = false;
      stage.addEventListener('pointerdown', (e) => {
        wakeHud();
        if (e.target.closest && e.target.closest('#hud')) return;
        dragging = true;
        moved = false;
        downX = e.clientX;
        downY = e.clientY;
        targetPx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
        targetPy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      });
      window.addEventListener('pointermove', (e) => {
        if (dragging) {
          if (Math.hypot(e.clientX - downX, e.clientY - downY) > 10) moved = true;
          targetPx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
          targetPy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
          lastInteract = Date.now();
        } else if (e.pointerType === 'mouse') {
          targetPx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 1.1;
          targetPy = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 1.1;
        }
      });
      window.addEventListener('pointerup', () => {
        if (dragging && !moved) {
          wakeEnergy = 1.0; // 轻点车身触发迎宾车灯流光唤醒
        }
        dragging = false;
      });

      hud.querySelectorAll('[data-atmo]').forEach((btn) => {
        btn.addEventListener('click', () => {
          wakeHud();
          const m = btn.dataset.atmo;
          atmoMode = m === 'rain' ? 1 : m === 'dust' ? 2 : 0;
          hud.querySelectorAll('[data-atmo]').forEach((b) => b.classList.toggle('active', b === btn));
        });
      });

      document.getElementById('btnWake').addEventListener('click', () => {
        wakeHud();
        wakeEnergy = 1.0;
      });

      const glowBtn = document.getElementById('btnGlow');
      glowBtn.addEventListener('click', () => {
        wakeHud();
        glowMode = (glowMode + 1) % 3;
        glowBtn.classList.toggle('active', glowMode > 0);
        glowBtn.textContent = glowMode === 1 ? '星紫底盘' : glowMode === 2 ? '冰青底盘' : '底盘：关';
      });

      const sweepBtn = document.getElementById('btnSweep');
      sweepBtn.addEventListener('click', () => {
        wakeHud();
        sweepOn = !sweepOn;
        sweepBtn.classList.toggle('active', sweepOn);
        sweepBtn.textContent = sweepOn ? '车身扫光' : '扫光：关';
      });

      // 接入 JY Cast 座舱状态联动（播歌律动 / LTPO 防烧屏 / 息屏暂停）
      window.addEventListener('message', (ev) => {
        const msg = ev.data;
        if (!msg || msg.type !== 'jycast:state') return;
        paused = Boolean(msg.paused);
        burnInGuard = msg.burnInGuard !== false;
        musicPlaying = Boolean(msg.playing);
      });

      let lastTs = performance.now();
      let animT = 0;
      let musicSmooth = 0;

      function tick(now) {
        requestAnimationFrame(tick);
        if (paused || document.hidden) return;
        const idleMs = Date.now() - lastInteract;
        const fps = dragging || wakeEnergy > 0.05 || atmoMode > 0 || musicPlaying ? 60 : burnInGuard && idleMs > 16000 ? 20 : 35;
        const dtMs = now - lastTs;
        if (dtMs < 1000 / fps - 1) return;
        lastTs = now;
        const dt = Math.min(0.06, Math.max(0.008, dtMs / 1000));
        animT += dt;

        // 无人操作时轻柔电影感 8 字缓慢呼吸视差
        if (!dragging && idleMs > 2500) {
          targetPx = Math.sin(animT * 0.45) * 0.48;
          targetPy = Math.sin(animT * 0.28) * 0.28;
        }
        const damp = Math.min(1, dt * (dragging ? 12 : 4.2));
        px += (targetPx - px) * damp;
        py += (targetPy - py) * damp;

        wakeEnergy = Math.max(0, wakeEnergy - dt * 0.58);
        musicSmooth += ((musicPlaying ? 1 : 0) - musicSmooth) * Math.min(1, dt * 4);

        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, colorTex);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, depthTex);

        gl.uniform2f(uRes, canvas.width, canvas.height);
        gl.uniform2f(uImgSize, imgW, imgH);
        gl.uniform2f(uParallax, px, py);
        gl.uniform1f(uTime, animT);
        gl.uniform1f(uWake, wakeEnergy);
        gl.uniform1f(uGlowMode, glowMode);
        gl.uniform1f(uSweepOn, sweepOn ? 1.0 : 0.0);
        gl.uniform1f(uAtmo, atmoMode);
        gl.uniform1f(uMusic, musicSmooth);

        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      requestAnimationFrame(tick);
    })();
  </script>
</body>
</html>`;

const outPath = path.join(__dirname, 'robo-x-25d-wallpaper.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log('Built 2.5D Photorealistic HTML Wallpaper:', outPath, (fs.statSync(outPath).size / 1024).toFixed(1), 'KB');
