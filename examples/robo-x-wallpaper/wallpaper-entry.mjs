import * as THREE from '../../car-web/node_modules/three/build/three.module.js';
import { createRoboXHypercar, ROBO_X_PAINTS } from './roboXGeometry.mjs';

/**
 * 极越 ROBO X 风格 3D 交互壁纸（单文件离线版，完美适配 JY Cast「HTML 活壁纸」与 jycast:state 协议）
 */

function createShadowTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  const outer = ctx.createRadialGradient(128, 256, 26, 128, 256, 126);
  outer.addColorStop(0, 'rgba(0,0,0,0.68)');
  outer.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  outer.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, 256, 512);

  ctx.save();
  ctx.translate(128, 256);
  ctx.scale(0.68, 1.56);
  const core = ctx.createRadialGradient(0, 0, 10, 0, 0, 108);
  core.addColorStop(0, 'rgba(0,0,0,0.92)');
  core.addColorStop(0.65, 'rgba(0,0,0,0.52)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createGlowTex(r, g, b) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g1 = ctx.createRadialGradient(64, 64, 3, 64, 64, 62);
  g1.addColorStop(0, 'rgba(255,255,255,0.98)');
  g1.addColorStop(0.24, `rgba(${r},${g},${b},0.72)`);
  g1.addColorStop(0.56, `rgba(${r},${g},${b},0.22)`);
  g1.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function buildStudioEnv(lightMode) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(lightMode ? 0x1e293b : 0x050812);

  const mainMat = new THREE.MeshBasicMaterial({ color: lightMode ? 0xffffff : 0xf4f8ff });
  mainMat.color.multiplyScalar(lightMode ? 3.8 : 3.5);
  const sideMat = new THREE.MeshBasicMaterial({ color: lightMode ? 0xe0f2fe : 0x7dd3fc });
  sideMat.color.multiplyScalar(2.6);
  const accentMat = new THREE.MeshBasicMaterial({ color: 0x8b5cf6 });
  accentMat.color.multiplyScalar(2.2);

  for (const zOff of [-2.3, 2.3]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(14, 1.3), mainMat);
    strip.position.set(0, 6.4, zOff);
    strip.rotation.x = Math.PI / 2;
    env.add(strip);
  }
  for (const side of [-1, 1]) {
    const flank = new THREE.Mesh(new THREE.PlaneGeometry(13, 0.9), sideMat);
    flank.position.set(0, 2.0, side * 7.6);
    flank.rotation.y = side > 0 ? Math.PI : 0;
    env.add(flank);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(4.0, 5.2, 48), accentMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.2;
  env.add(ring);
  return env;
}

function init() {
  const stage = document.getElementById('stage');
  const hud = document.getElementById('hud');

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050812);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = pmrem.fromScene(buildStudioEnv(false), 0.035);
  scene.environment = envRT.texture;

  const camera = new THREE.PerspectiveCamera(32, window.innerWidth / window.innerHeight, 0.1, 60);
  camera.position.set(0, 1.55, 6.6);

  const amb = new THREE.AmbientLight(0xdbeafe, 0.48);
  const key = new THREE.DirectionalLight(0xffffff, 2.4);
  key.position.set(5, 8, 6);
  const rim = new THREE.DirectionalLight(0x7dd3fc, 1.7);
  rim.position.set(-6, 4.2, -5);
  const fill = new THREE.PointLight(0x8b5cf6, 1.5, 18);
  fill.position.set(0, 2.8, -5.2);
  scene.add(amb, key, rim, fill);

  const root = new THREE.Group();
  scene.add(root);

  // 展厅地台 + 双层接触阴影 + 科技双光环
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x090d1a, metalness: 0.42, roughness: 0.56 });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(7.2, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.005;
  root.add(floor);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 6.0),
    new THREE.MeshBasicMaterial({ map: createShadowTex(), transparent: true, depthWrite: false, opacity: 0.92 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.z = Math.PI / 2;
  shadow.position.y = 0.01;
  root.add(shadow);

  [
    { r: 2.58, color: 0x7dd3fc, op: 0.42 },
    { r: 3.05, color: 0x8b5cf6, op: 0.26 }
  ].forEach((cfg) => {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(cfg.r, cfg.r + 0.025, 72),
      new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: cfg.op, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.016;
    root.add(ring);
  });

  // 超跑主体
  const { car, refs } = createRoboXHypercar('carbon');
  root.add(car);

  // 车灯柔和辉光精灵
  const glowGroup = new THREE.Group();
  const fGlowMat = new THREE.SpriteMaterial({ map: createGlowTex(180, 232, 255), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.82 });
  const rGlowMat = new THREE.SpriteMaterial({ map: createGlowTex(255, 36, 78), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.76 });
  for (const side of [-1, 1]) {
    const fs = new THREE.Sprite(fGlowMat);
    fs.position.set(2.14, 0.42, side * 0.72);
    fs.scale.set(0.9, 0.52, 1);
    glowGroup.add(fs);

    const rs = new THREE.Sprite(rGlowMat);
    rs.position.set(-2.26, 0.72, side * 0.62);
    rs.scale.set(0.95, 0.42, 1);
    glowGroup.add(rs);
  }
  car.add(glowGroup);

  // 风洞流线
  const windGroup = new THREE.Group();
  const windLines = [];
  for (let i = 0; i < 7; i++) {
    const z = (i - 3) * 0.28;
    const pts = [];
    for (let s = 0; s <= 32; s++) {
      const u = s / 32;
      const x = 3.1 - u * 6.2;
      const arch = Math.exp(-Math.pow((x + 0.1) / 1.75, 2)) * (1.02 - Math.abs(z) * 0.22);
      pts.push(new THREE.Vector3(x, 0.26 + arch, z));
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color: i % 2 === 0 ? 0x38bdf8 : 0xa855f7, transparent: true, opacity: 0.55 })
    );
    windLines.push(line);
    windGroup.add(line);
  }
  windGroup.visible = false;
  root.add(windGroup);

  // 状态
  let yaw = -0.68;
  let targetYaw = -0.68;
  let pitch = 0.22;
  let targetPitch = 0.22;
  let yawVel = 0.0024;
  let lightsOn = true;
  let windOn = false;
  let transparentBg = false;
  let paused = false;
  let burnInGuard = true;
  let musicPlaying = false;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let lastInteract = Date.now();
  let animT = 0;

  function resize() {
    const w = Math.max(320, window.innerWidth);
    const h = Math.max(240, window.innerHeight);
    const maxPixels = 2_250_000;
    const rawDpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const dpr = w * h * rawDpr * rawDpr <= maxPixels ? rawDpr : Math.max(0.75, Math.sqrt(maxPixels / (w * h)));
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  // 触控 360° 赏车 + 双击复位
  let lastTap = 0;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('#hud')) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    lastInteract = Date.now();
    const now = Date.now();
    if (now - lastTap < 300) {
      targetYaw = -0.68;
      targetPitch = 0.22;
      yawVel = 0.0024;
    }
    lastTap = now;
  });
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    targetYaw += dx * 0.0085;
    targetPitch = Math.max(0.06, Math.min(0.62, targetPitch + dy * 0.0045));
    yawVel = dx * 0.0036;
    lastInteract = Date.now();
  });
  window.addEventListener('pointerup', () => { dragging = false; });

  // HUD 交互绑定
  function setPaint(key) {
    const p = ROBO_X_PAINTS[key] || ROBO_X_PAINTS.carbon;
    refs.bodyMat.color.setHex(p.hex);
    refs.bodyMat.metalness = p.metalness;
    refs.bodyMat.roughness = p.roughness;
    refs.caliperMat.color.setHex(p.caliperHex);
    hud.querySelectorAll('[data-paint]').forEach((b) => b.classList.toggle('active', b.dataset.paint === key));
  }

  hud.querySelectorAll('[data-paint]').forEach((b) => {
    b.addEventListener('click', () => {
      lastInteract = Date.now();
      setPaint(b.dataset.paint);
    });
  });

  const lightBtn = document.getElementById('btnLights');
  lightBtn.addEventListener('click', () => {
    lightsOn = !lightsOn;
    refs.drlMat.emissiveIntensity = lightsOn ? 3.0 : 0.15;
    refs.tailMat.emissiveIntensity = lightsOn ? 3.2 : 0.2;
    glowGroup.visible = lightsOn;
    lightBtn.classList.toggle('active', lightsOn);
    lightBtn.textContent = lightsOn ? '车灯：开' : '车灯：关';
  });

  const windBtn = document.getElementById('btnWind');
  windBtn.addEventListener('click', () => {
    windOn = !windOn;
    windGroup.visible = windOn;
    windBtn.classList.toggle('active', windOn);
    windBtn.textContent = windOn ? '风洞：开' : '风洞：关';
  });

  const bgBtn = document.getElementById('btnBg');
  bgBtn.addEventListener('click', () => {
    transparentBg = !transparentBg;
    scene.background = transparentBg ? null : new THREE.Color(0x050812);
    floor.visible = !transparentBg;
    bgBtn.classList.toggle('active', transparentBg);
    bgBtn.textContent = transparentBg ? '透明叠壁纸' : '暗黑影棚';
  });

  // 接收 JY Cast 座舱状态联动（主题、音乐节拍、LTPO 防烧屏与暂停）
  window.addEventListener('message', (ev) => {
    const msg = ev.data;
    if (!msg || msg.type !== 'jycast:state') return;
    paused = Boolean(msg.paused);
    burnInGuard = msg.burnInGuard !== false;
    musicPlaying = Boolean(msg.playing);
    const isLight = msg.theme === 'light';
    const isAmoled = msg.theme === 'amoled';
    if (!transparentBg) {
      scene.background = new THREE.Color(isAmoled ? 0x000000 : isLight ? 0xe8eef8 : 0x050812);
      floorMat.color.setHex(isAmoled ? 0x000000 : isLight ? 0xdbe5f5 : 0x090d1a);
    }
    envRT.dispose();
    envRT = pmrem.fromScene(buildStudioEnv(isLight), 0.035);
    scene.environment = envRT.texture;
  });

  let lastFrame = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    if (paused || document.hidden) return;
    const idleMs = Date.now() - lastInteract;
    const targetFps = dragging || musicPlaying ? 60 : burnInGuard && idleMs > 18000 ? 18 : 30;
    const dtMs = now - lastFrame;
    if (dtMs < 1000 / targetFps - 1) return;
    lastFrame = now;
    const dt = Math.min(0.06, Math.max(0.008, dtMs / 1000));
    animT += dt;

    if (!dragging) {
      targetYaw += yawVel * dt * 60;
      yawVel += (0.0022 - yawVel) * Math.min(1, dt * 2.2);
    }
    const damp = Math.min(1, dt * (dragging ? 18 : 8));
    yaw += (targetYaw - yaw) * damp;
    pitch += (targetPitch - pitch) * damp;
    root.rotation.y = yaw;

    const radius = 6.35;
    camera.position.set(0, 0.72 + Math.sin(pitch) * radius * 0.68, Math.cos(pitch) * radius);
    camera.lookAt(0, 0.52, 0);

    // 车轮平顺转动 + 音乐/风洞律动
    const wheelSpeed = windOn ? 10.5 : musicPlaying ? 3.2 : 1.1;
    for (const w of refs.wheels) w.rotation.z -= dt * wheelSpeed;

    // 极越 SIMO AI 像素灯呼吸（播歌时节奏加快）
    const pulse = 0.5 + 0.5 * Math.sin(animT * (musicPlaying ? 6.4 : 3.2));
    refs.aiPulseMat.emissive.setHSL(0.57 + pulse * 0.18, 0.95, 0.56);
    refs.aiPulseMat.emissiveIntensity = lightsOn ? 1.5 + pulse * 2.1 : 0.1;

    // 风洞尾翼微动与流线脉动
    refs.rearWingGroup.position.y = windOn ? 0.05 + Math.sin(animT * 2.5) * 0.006 : 0;
    if (windOn) {
      for (let i = 0; i < windLines.length; i++) {
        windLines[i].material.opacity = 0.32 + 0.42 * (0.5 + 0.5 * Math.sin(animT * 7.2 - i * 0.65));
      }
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(tick);
}

init();
