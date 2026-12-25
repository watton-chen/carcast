(() => {
  'use strict';

  const canvas = document.getElementById('sceneCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const frostCanvas = document.getElementById('frostCanvas');
  const frostCtx = frostCanvas.getContext('2d');

  // DOM refs
  const clockTimeEl = document.getElementById('clockTime');
  const clockDateEl = document.getElementById('clockDate');
  const holidayPillEl = document.getElementById('holidayPill');
  const simoBubbleEl = document.getElementById('simoBubble');
  const simoTextEl = document.getElementById('simoText');
  const musicPillEl = document.getElementById('musicPill');
  const musicPlayBtn = document.getElementById('musicPlayBtn');
  const musicPlayIcon = document.getElementById('musicPlayIcon');
  const musicNextBtn = document.getElementById('musicNextBtn');
  const hearthBtn = document.getElementById('hearthBtn');
  const musicTitleEl = document.getElementById('musicTitle');
  const musicSubEl = document.getElementById('musicSub');
  const eqSpans = Array.from(document.querySelectorAll('#eqBars span'));
  const btnLightShow = document.getElementById('btnLightShow');
  const btnSlideshow = document.getElementById('btnSlideshow');
  const btnFrost = document.getElementById('btnFrost');
  const btnSnow = document.getElementById('btnSnow');
  const btnPure = document.getElementById('btnPure');
  const pureHintEl = document.getElementById('pureHint');
  const navPrevBtn = document.getElementById('navPrevBtn');
  const navNextBtn = document.getElementById('navNextBtn');
  const modelButtons = Array.from(document.querySelectorAll('[data-model]'));

  // Wish card modal refs
  const wishModalEl = document.getElementById('wishModal');
  const wishKickerEl = document.getElementById('wishKicker');
  const wishTitleEl = document.getElementById('wishTitle');
  const wishBodyEl = document.getElementById('wishBody');
  const wishShuffleBtn = document.getElementById('wishShuffleBtn');
  const wishSleighBtn = document.getElementById('wishSleighBtn');
  const wishShowBtn = document.getElementById('wishShowBtn');
  const wishCloseBtn = document.getElementById('wishCloseBtn');

  // Five bespoke museum-grade Jiyue Christmas scenes with calibrated DRL, emblem, headlight & atmosphere anchors
  const MODEL_KEYS = ['07', '01', '07_passion', 'robox', '01_lunar'];

  const MODELS = {
    '07': {
      name: '极越 07',
      editionLabel: '极越 07 · 星际绿',
      kicker: 'JIYUE 07 · STARLIGHT EMERALD',
      mood: 'dark',
      isLight: false,
      sceneFx: 'aurora_violet',
      src: './assets/scene_07.webp',
      cropBiasY: 0.25,
      drawWingTopper: true,
      treeTip: { u: 0.805, v: 0.112 },
      treeRect: { u0: 0.69, v0: 0.11, u1: 0.93, v1: 0.72 },
      giftCenter: { u: 0.80, v: 0.745, rU: 0.11, rV: 0.085 },
      carBox: { u0: 0.15, v0: 0.43, u1: 0.63, v1: 0.79 },
      emblem: { u: 0.228, v: 0.632 },
      drl: [
        { u: 0.180, v: 0.595 },
        { u: 0.245, v: 0.614 },
        { u: 0.362, v: 0.590 }
      ],
      headlights: [
        { u: 0.340, v: 0.625, dirX: -0.96, dirY: 0.18, len: 0.22 },
        { u: 0.168, v: 0.618, dirX: -0.98, dirY: 0.12, len: 0.18 }
      ],
      beamRgb: [248, 250, 255],
      beamTintRgb: [192, 132, 252],
      snowColor: 'rgba(244, 248, 255, 0.92)',
      sparkleColors: ['#fde68a', '#fbbf24', '#c084fc', '#f43f5e', '#ffffff'],
      simoLines: [
        'Hi SIMO · 极越 07 星际绿，0.198 Cd 维纳斯曲线',
        '极夜冰湖迎宾灯语已响应，祝你圣诞快乐',
        '星光与雪色，伴你温柔同行'
      ]
    },
    '01': {
      name: '极越 01',
      editionLabel: '极越 01 · 星河紫',
      kicker: 'JIYUE 01 · NEBULA VIOLET',
      mood: 'aurora',
      isLight: false,
      sceneFx: 'aurora_emerald',
      src: './assets/scene_01.webp',
      cropBiasY: 0.22,
      drawWingTopper: true,
      treeTip: { u: 0.805, v: 0.106 },
      treeRect: { u0: 0.69, v0: 0.10, u1: 0.93, v1: 0.72 },
      giftCenter: { u: 0.80, v: 0.755, rU: 0.11, rV: 0.085 },
      carBox: { u0: 0.16, v0: 0.41, u1: 0.64, v1: 0.81 },
      emblem: { u: 0.228, v: 0.626 },
      drl: [
        { u: 0.184, v: 0.592 },
        { u: 0.244, v: 0.610 },
        { u: 0.362, v: 0.586 }
      ],
      headlights: [
        { u: 0.336, v: 0.618, dirX: -0.96, dirY: 0.18, len: 0.22 },
        { u: 0.175, v: 0.612, dirX: -0.98, dirY: 0.12, len: 0.18 }
      ],
      beamRgb: [238, 255, 250],
      beamTintRgb: [52, 211, 153],
      snowColor: 'rgba(236, 253, 245, 0.92)',
      sparkleColors: ['#fde047', '#34d399', '#c084fc', '#f43f5e', '#ffffff'],
      simoLines: [
        'Hi SIMO · 极越 01 星河紫，北极极光已点亮',
        '纯视觉 AI 汽车机器人，护航每一程冰雪旅途',
        '愿北极光为你带来一整年的好运'
      ]
    },
    '07_passion': {
      name: '07 Passion',
      editionLabel: '极越 07 Passion · 钛晶灰',
      kicker: 'JIYUE 07 PASSION · ALPINE FROST',
      mood: 'light',
      isLight: true,
      sceneFx: 'alpine_sunbeam',
      src: './assets/scene_07_passion.webp',
      cropBiasY: 0.34,
      drawWingTopper: true,
      treeTip: { u: 0.788, v: 0.102 },
      treeRect: { u0: 0.66, v0: 0.10, u1: 0.93, v1: 0.78 },
      giftCenter: { u: 0.775, v: 0.835, rU: 0.11, rV: 0.085 },
      carBox: { u0: 0.13, v0: 0.50, u1: 0.59, v1: 0.83 },
      emblem: { u: 0.197, v: 0.688 },
      drl: [
        { u: 0.148, v: 0.658 },
        { u: 0.214, v: 0.672 },
        { u: 0.324, v: 0.650 }
      ],
      headlights: [
        { u: 0.302, v: 0.680, dirX: -0.96, dirY: 0.16, len: 0.18 },
        { u: 0.140, v: 0.674, dirX: -0.98, dirY: 0.10, len: 0.15 }
      ],
      beamRgb: [255, 252, 240],
      beamTintRgb: [251, 191, 36],
      snowColor: 'rgba(255, 255, 255, 0.96)',
      sparkleColors: ['#e11d48', '#d97706', '#7c3aed', '#0284c7', '#fbbf24'],
      simoLines: [
        'Hi SIMO · 极越 07 Passion，双电机性能版雪境启程',
        '瑞士雪山晨光已就绪，祝你圣诞喜乐',
        '主动尾翼与紫色卡钳，静待下一段飞驰'
      ]
    },
    robox: {
      name: 'ROBO X',
      editionLabel: '极越 ROBO X · 全碳 AI 超跑',
      kicker: 'JIYUE ROBO X · AI HYPERCAR',
      mood: 'dark',
      isLight: false,
      sceneFx: 'robox_cryo',
      src: './assets/scene_robox.webp',
      cropBiasY: 0.34,
      drawWingTopper: false,
      treeTip: { u: 0.829, v: 0.195 },
      treeRect: { u0: 0.70, v0: 0.18, u1: 0.96, v1: 0.73 },
      giftCenter: { u: 0.825, v: 0.745, rU: 0.115, rV: 0.085 },
      carBox: { u0: 0.12, v0: 0.43, u1: 0.67, v1: 0.79 },
      emblem: { u: 0.200, v: 0.676 },
      cyanIntake: { u: 0.202, v: 0.706 },
      drl: [
        { u: 0.268, v: 0.672 },
        { u: 0.335, v: 0.660 },
        { u: 0.391, v: 0.610 }
      ],
      headlights: [
        { u: 0.358, v: 0.648, dirX: -0.96, dirY: 0.14, len: 0.24 },
        { u: 0.140, v: 0.652, dirX: -0.98, dirY: 0.10, len: 0.18 }
      ],
      beamRgb: [242, 248, 255],
      beamTintRgb: [168, 85, 247],
      snowColor: 'rgba(244, 248, 255, 0.92)',
      sparkleColors: ['#fde047', '#c084fc', '#38bdf8', '#f43f5e', '#ffffff'],
      simoLines: [
        'Hi SIMO · ROBO X 全碳纤维 AI 超跑，1.9 秒破百',
        '四电机赛道基因，雪夜星巅蓄势待发',
        '来自未来的圣诞礼物，愿你永远热泪盈眶'
      ]
    },
    '01_lunar': {
      name: '01 探月版',
      editionLabel: '极越 01 探月版 · 极地星白',
      kicker: 'JIYUE 01 · LUNAR EDITION',
      mood: 'hearth',
      isLight: false,
      sceneFx: 'chalet_hearth',
      src: './assets/scene_01_lunar.webp',
      cropBiasY: 0.36,
      drawWingTopper: true,
      treeTip: { u: 0.801, v: 0.095 },
      treeRect: { u0: 0.67, v0: 0.09, u1: 0.93, v1: 0.78 },
      giftCenter: { u: 0.785, v: 0.835, rU: 0.115, rV: 0.085 },
      carBox: { u0: 0.15, v0: 0.44, u1: 0.63, v1: 0.84 },
      emblem: { u: 0.205, v: 0.665 },
      hearthWindow: { u: 0.175, v: 0.545 },
      drl: [
        { u: 0.168, v: 0.632 },
        { u: 0.228, v: 0.646 },
        { u: 0.336, v: 0.620 }
      ],
      headlights: [
        { u: 0.312, v: 0.656, dirX: -0.95, dirY: 0.18, len: 0.20 },
        { u: 0.162, v: 0.645, dirX: -0.98, dirY: 0.12, len: 0.16 }
      ],
      beamRgb: [255, 248, 232],
      beamTintRgb: [251, 191, 36],
      snowColor: 'rgba(255, 250, 242, 0.92)',
      sparkleColors: ['#fde68a', '#fbbf24', '#f43f5e', '#ffffff', '#fed7aa'],
      simoLines: [
        'Hi SIMO · 极越 01 探月限定版，暖炉木屋欢迎归来',
        '窗外落雪纷纷，屋里炉火正暖，圣诞快乐',
        '向星辰大海出发，也随时享受此刻松弛'
      ]
    }
  };

  const WISHES = [
    {
      title: '星夜赴约，圣诞快乐',
      body: '愿每一次出发都有星光引路，每一次归途皆有暖意相伴。极越伴你穿越凛冬，奔赴热爱。'
    },
    {
      title: '极光之下，一路坦途',
      body: '窗外是瑞雪与北极光，车内是静谧与温暖。祝你新的一年灵感满格，电量长青。'
    },
    {
      title: 'Hi SIMO，点亮冬日惊喜',
      body: '把世间美好装进后备箱，把温暖灯光留给同行人。祝你平安喜乐，岁岁常欢愉。'
    },
    {
      title: '驭光向未来，岁末皆安',
      body: '愿你此刻听见的每一段旋律都轻盈温柔，驶过的每一程风景都自在从容。'
    }
  ];

  // Offline polyphonic Celesta Music Box melodies (4 classics, MIDI notes, 0 = rest)
  const TRACKS = [
    {
      title: '铃儿响叮当',
      bpm: 136,
      notes: [
        [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2],
        [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
        [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
        [76, 1], [74, 1], [74, 1], [76, 1], [74, 2], [79, 2],
        [76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2],
        [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4],
        [77, 1], [77, 1], [77, 1.5], [77, 0.5], [77, 1], [76, 1], [76, 1], [76, 0.5], [76, 0.5],
        [79, 1], [79, 1], [77, 1], [74, 1], [72, 4]
      ]
    },
    {
      title: '祝你圣诞快乐',
      bpm: 130,
      notes: [
        [67, 1], [72, 1], [72, 0.5], [74, 0.5], [72, 0.5], [71, 0.5], [69, 1], [69, 1],
        [69, 1], [74, 1], [74, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [71, 1], [67, 1],
        [67, 1], [76, 1], [76, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], [72, 1], [69, 1],
        [67, 0.5], [67, 0.5], [69, 1], [74, 1], [71, 1], [72, 2], [0, 1]
      ]
    },
    {
      title: '平安夜',
      bpm: 90,
      notes: [
        [79, 1.5], [81, 0.5], [79, 1], [76, 3],
        [79, 1.5], [81, 0.5], [79, 1], [76, 3],
        [86, 2], [86, 1], [83, 3],
        [84, 2], [84, 1], [79, 3],
        [81, 2], [81, 1], [84, 1.5], [83, 0.5], [81, 1],
        [79, 1.5], [81, 0.5], [79, 1], [76, 3]
      ]
    },
    {
      title: '雪绒花',
      bpm: 102,
      notes: [
        [76, 2], [79, 1], [86, 3], [84, 2], [79, 1], [77, 3],
        [76, 2], [76, 1], [76, 1], [77, 1], [79, 1], [81, 3], [79, 3],
        [76, 2], [79, 1], [86, 3], [84, 2], [79, 1], [77, 3],
        [76, 2], [79, 1], [79, 1], [81, 1], [83, 1], [84, 4], [0, 2]
      ]
    }
  ];

  // Runtime state
  const state = {
    model: '07',
    prevModel: null,
    fade: 1,
    lightShow: true,
    slideshow: false,
    slideshowTimer: null,
    frostActive: false,
    snowLevel: 1,
    pureMode: false,
    wishIdx: 0,
    parallaxX: 0,
    targetParallaxX: 0,
    windBoost: 0,
    carFlashPulse: 0,
    treeWave: 0,
    beatEnergy: 0,
    eqLevels: [0.18, 0.24, 0.34, 0.24, 0.18],
    hostNowPlaying: null,
    simoTimer: null,
    pureHintTimer: null,
    // Santa sleigh silhouette flight state
    sleigh: {
      active: false,
      progress: 0, // 0 -> 1 across upper sky
      nextAutoAt: 22 // seconds after boot
    }
  };

  // Preload all 5 bespoke Jiyue Christmas photographs
  const images = {};
  MODEL_KEYS.forEach((key) => {
    const img = new Image();
    img.decoding = 'async';
    img.src = MODELS[key].src;
    images[key] = img;
  });

  // Viewport & world-to-screen mapping
  let W = 1280;
  let H = 720;
  let DPR = 1;
  let bgDrawRect = { x: 0, y: 0, w: 1280, h: 720 };
  let activeBeamPolys = [];

  // Particle pools
  const snowFlakes = [];
  const sparkles = [];
  const treeTwinkles = [];
  const iceGlints = [];
  const cryoMist = [];

  function initTreeTwinkles() {
    treeTwinkles.length = 0;
    for (let i = 0; i < 34; i++) {
      const f = (i + 0.35) / 34;
      const halfSpread = 0.012 + f * 0.095;
      treeTwinkles.push({
        f,
        du: (Math.random() * 2 - 1) * halfSpread,
        phase: Math.random() * Math.PI * 2,
        speed: 1.7 + Math.random() * 2.6,
        r: 2.0 + Math.random() * 2.6
      });
    }
  }

  function initIceGlintsAndMist() {
    iceGlints.length = 0;
    for (let i = 0; i < 28; i++) {
      iceGlints.push({
        u: 0.06 + Math.random() * 0.88,
        v: 0.64 + Math.random() * 0.30,
        phase: Math.random() * Math.PI * 2,
        speed: 1.4 + Math.random() * 2.4
      });
    }
    cryoMist.length = 0;
    for (let i = 0; i < 14; i++) {
      cryoMist.push({
        x: Math.random(),
        y: 0.72 + Math.random() * 0.22,
        w: 0.14 + Math.random() * 0.16,
        h: 0.04 + Math.random() * 0.04,
        vx: 0.018 + Math.random() * 0.025,
        alpha: 0.04 + Math.random() * 0.06
      });
    }
  }

  function initSnow() {
    snowFlakes.length = 0;
    for (let i = 0; i < 240; i++) {
      const layer = i < 115 ? 0 : i < 205 ? 1 : 2;
      snowFlakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        layer,
        r: layer === 0 ? 1.0 + Math.random() * 0.9 : layer === 1 ? 1.9 + Math.random() * 1.4 : 4.6 + Math.random() * 4.4,
        vy: layer === 0 ? 15 + Math.random() * 15 : layer === 1 ? 32 + Math.random() * 22 : 52 + Math.random() * 34,
        vx: -11 + Math.random() * 22,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.7 + Math.random() * 1.4,
        alpha: layer === 0 ? 0.28 + Math.random() * 0.22 : layer === 1 ? 0.56 + Math.random() * 0.28 : 0.16 + Math.random() * 0.18
      });
    }
  }

  function spawnSparkles(x, y, count = 24, paletteOverride = null, gravity = 110) {
    const colors = paletteOverride || MODELS[state.model].sparkleColors;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.38;
      const spd = 42 + Math.random() * 190;
      sparkles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 38,
        gravity,
        size: 1.5 + Math.random() * 2.6,
        life: 0,
        maxLife: 0.68 + Math.random() * 0.68,
        color: colors[i % colors.length]
      });
    }
  }

  function spawnTrailSparkle(x, y, vx = 0, vy = 0, color = '#fde68a', size = 2.0) {
    if (sparkles.length > 260) return;
    sparkles.push({
      x,
      y,
      vx: vx + (Math.random() - 0.5) * 28,
      vy: vy + (Math.random() - 0.5) * 24 + 12,
      gravity: 34,
      size,
      life: 0,
      maxLife: 0.65 + Math.random() * 0.5,
      color
    });
  }

  function spawnTreeCascade(spec) {
    const tip = imageToScreen(spec.treeTip.u, spec.treeTip.v);
    const base = imageToScreen(spec.giftCenter.u, spec.treeRect.v1);
    for (let i = 0; i < 36; i++) {
      const f = i / 36;
      const spiral = f * Math.PI * 6;
      const spread = (1 - f) * (bgDrawRect.w * 0.08);
      sparkles.push({
        x: base.x + (tip.x - base.x) * f + Math.sin(spiral) * spread,
        y: base.y + (tip.y - base.y) * f,
        vx: Math.cos(spiral) * 30,
        vy: -32 - Math.random() * 44,
        gravity: 40,
        size: 2.0 + Math.random() * 2.2,
        life: -f * 0.45,
        maxLife: 0.85,
        color: i % 3 === 0 ? '#fde68a' : i % 3 === 1 ? '#ffffff' : '#c084fc'
      });
    }
  }

  // Smart cover projection with gentle Ken Burns breathing + 4.5% parallax overscan
  function computeBgRect(img, cropBiasY, t) {
    const breath = 1 + 0.0055 * Math.sin(t * 0.22);
    const overscan = 1.045 * breath;
    const targetW = W * overscan;
    const targetH = H * overscan;
    const imgRatio = (img && img.naturalWidth > 0) ? img.naturalWidth / img.naturalHeight : 16 / 9;
    const viewRatio = targetW / targetH;

    let drawW, drawH;
    if (viewRatio > imgRatio) {
      drawW = targetW;
      drawH = drawW / imgRatio;
    } else {
      drawH = targetH;
      drawW = drawH * imgRatio;
    }
    const maxShiftX = (drawW - W) * 0.42;
    const idlePanX = Math.sin(t * 0.14) * Math.min(12, maxShiftX * 0.22);
    const x = (W - drawW) * 0.5 + state.parallaxX * maxShiftX + idlePanX;
    const y = (H - drawH) * cropBiasY;
    return { x, y, w: drawW, h: drawH };
  }

  function imageToScreen(u, v) {
    return {
      x: bgDrawRect.x + u * bgDrawRect.w,
      y: bgDrawRect.y + v * bgDrawRect.h
    };
  }

  function seedFrostVeil() {
    if (!frostCtx) return;
    frostCtx.clearRect(0, 0, W, H);
    const isLight = MODELS[state.model].isLight;
    const veil = frostCtx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.16, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
    veil.addColorStop(0, isLight ? 'rgba(240, 248, 255, 0.34)' : 'rgba(204, 224, 248, 0.25)');
    veil.addColorStop(0.55, isLight ? 'rgba(226, 239, 255, 0.62)' : 'rgba(186, 214, 245, 0.46)');
    veil.addColorStop(1, isLight ? 'rgba(210, 230, 252, 0.84)' : 'rgba(165, 200, 240, 0.70)');
    frostCtx.fillStyle = veil;
    frostCtx.fillRect(0, 0, W, H);

    for (let i = 0; i < 400; i++) {
      const rx = Math.random() * W;
      const ry = Math.random() * H;
      const rad = 1.2 + Math.random() * 4.2;
      frostCtx.fillStyle = `rgba(255, 255, 255, ${(0.08 + Math.random() * 0.15).toFixed(2)})`;
      frostCtx.beginPath();
      frostCtx.arc(rx, ry, rad, 0, Math.PI * 2);
      frostCtx.fill();
    }
  }

  function wipeFrostAt(x, y, radius = 64) {
    if (!frostCtx || !state.frostActive) return;
    frostCtx.save();
    frostCtx.globalCompositeOperation = 'destination-out';
    const g = frostCtx.createRadialGradient(x, y, radius * 0.15, x, y, radius);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.52)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    frostCtx.fillStyle = g;
    frostCtx.beginPath();
    frostCtx.arc(x, y, radius, 0, Math.PI * 2);
    frostCtx.fill();
    frostCtx.restore();
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

    frostCanvas.width = Math.round(W * DPR);
    frostCanvas.height = Math.round(H * DPR);
    frostCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (state.frostActive) seedFrostVeil();

    if (snowFlakes.length === 0) initSnow();
  }

  // =========================================================================
  // Offline Dual Audio Engine: Celesta + Warm Pad + Sleigh Bells + Hearth
  // =========================================================================
  class HolidaySoundscape {
    constructor() {
      this.ctx = null;
      this.playing = false;
      this.hearthOn = false;
      this.hearthNodes = null;
      this.hearthTimer = null;
      this.trackIdx = 0;
      this.noteIdx = 0;
      this.timer = null;
    }

    ensureCtx() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    midiToFreq(m) {
      return 440 * Math.pow(2, (m - 69) / 12);
    }

    playChime(midi, durationSec = 0.65, gainPeak = 0.10) {
      const ac = this.ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const freq = this.midiToFreq(midi);

      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(gainPeak, now + 0.014);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.72);
      master.connect(ac.destination);

      const osc1 = ac.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(master);

      const osc2 = ac.createOscillator();
      const g2 = ac.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.22, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      osc2.connect(g2);
      g2.connect(master);

      // Subtle warm detuned bell shimmer
      const osc3 = ac.createOscillator();
      const g3 = ac.createGain();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 1.003, now);
      g3.gain.setValueAtTime(0.18, now);
      g3.gain.exponentialRampToValueAtTime(0.001, now + durationSec + 0.45);
      osc3.connect(g3);
      g3.connect(master);

      osc1.start(now);
      osc2.start(now);
      osc3.start(now);
      osc1.stop(now + durationSec + 0.75);
      osc2.stop(now + 0.36);
      osc3.stop(now + durationSec + 0.5);
    }

    playWelcomeChord() {
      [72, 76, 79, 84].forEach((n, idx) => {
        setTimeout(() => this.playChime(n, 0.55, 0.075), idx * 58);
      });
    }

    playSleighBells() {
      const ac = this.ensureCtx();
      if (!ac) return;
      [0, 140, 290, 480].forEach((delayMs, i) => {
        setTimeout(() => {
          if (!this.ctx) return;
          const now = this.ctx.currentTime;
          const len = Math.floor(this.ctx.sampleRate * 0.14);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let k = 0; k < len; k++) {
            d[k] = (Math.random() * 2 - 1) * Math.exp(-k / (len * 0.28));
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 5400 + i * 420;
          bp.Q.value = 6.5;
          const g = this.ctx.createGain();
          g.gain.value = 0.055;
          src.connect(bp);
          bp.connect(g);
          g.connect(this.ctx.destination);
          src.start(now);
          this.playChime(88 + (i % 2) * 3, 0.35, 0.032);
        }, delayMs);
      });
    }

    toggleMusic() {
      if (this.playing) this.stopMusic();
      else this.startMusic();
    }

    startMusic() {
      this.ensureCtx();
      this.playing = true;
      this.scheduleNext();
      syncMusicUi();
    }

    stopMusic() {
      this.playing = false;
      if (this.timer !== null) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      syncMusicUi();
    }

    nextTrack() {
      this.trackIdx = (this.trackIdx + 1) % TRACKS.length;
      this.noteIdx = 0;
      if (this.playing) {
        if (this.timer !== null) clearTimeout(this.timer);
        this.scheduleNext();
      }
      syncMusicUi();
    }

    scheduleNext() {
      if (!this.playing) return;
      const track = TRACKS[this.trackIdx];
      const [midi, beats] = track.notes[this.noteIdx];
      const beatMs = (60 / track.bpm) * 1000;
      const durMs = Math.max(120, beats * beatMs);

      if (midi > 0) {
        this.playChime(midi, (durMs / 1000) * 1.15, 0.10);
        if (this.noteIdx % 4 === 0) {
          this.playChime(midi - 12, (durMs / 1000) * 1.75, 0.044);
        }
        state.beatEnergy = 1.0;
        const idx = Math.max(0, Math.min(4, Math.floor((midi - 66) / 4)));
        state.eqLevels[idx] = 1.0;
        state.eqLevels[(idx + 1) % 5] = Math.max(state.eqLevels[(idx + 1) % 5], 0.72);
      }

      this.noteIdx = (this.noteIdx + 1) % track.notes.length;
      this.timer = setTimeout(() => this.scheduleNext(), durMs);
    }

    toggleHearth() {
      if (this.hearthOn) this.stopHearth();
      else this.startHearth();
    }

    startHearth() {
      const ac = this.ensureCtx();
      if (!ac || this.hearthOn) return;
      this.hearthOn = true;

      const bufSize = ac.sampleRate * 3;
      const buffer = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.025 * white) / 1.025;
        lastOut = data[i];
        data[i] *= 2.4;
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;

      const gain = ac.createGain();
      gain.gain.value = 0.09;

      src.connect(lp);
      lp.connect(gain);
      gain.connect(ac.destination);
      src.start();
      this.hearthNodes = { src, gain };

      const crackle = () => {
        if (!this.hearthOn || !this.ctx) return;
        const now = this.ctx.currentTime;
        const popBuf = this.ctx.createBuffer(1, 220, this.ctx.sampleRate);
        const d = popBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) {
          d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 35);
        }
        const pop = this.ctx.createBufferSource();
        pop.buffer = popBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1800 + Math.random() * 2200;
        const g = this.ctx.createGain();
        g.gain.value = 0.03 + Math.random() * 0.05;
        pop.connect(bp);
        bp.connect(g);
        g.connect(this.ctx.destination);
        pop.start(now);

        this.hearthTimer = setTimeout(crackle, 240 + Math.random() * 980);
      };
      crackle();
      hearthBtn.classList.add('active');
      syncMusicUi();
    }

    stopHearth() {
      this.hearthOn = false;
      if (this.hearthTimer !== null) {
        clearTimeout(this.hearthTimer);
        this.hearthTimer = null;
      }
      if (this.hearthNodes) {
        try { this.hearthNodes.src.stop(); } catch { /* ignore */ }
        this.hearthNodes = null;
      }
      hearthBtn.classList.remove('active');
      syncMusicUi();
    }
  }

  const audio = new HolidaySoundscape();

  function syncMusicUi() {
    const track = TRACKS[audio.trackIdx];
    const isPlaying = audio.playing || Boolean(state.hostNowPlaying?.playing);
    musicPillEl.classList.toggle('playing', isPlaying);
    musicPlayIcon.innerHTML = audio.playing
      ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
      : '<polygon points="8,5 19,12 8,19" />';

    if (audio.playing) {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = audio.hearthOn ? '八音盒 · 炉火' : '圣诞八音盒';
    } else if (state.hostNowPlaying && state.hostNowPlaying.title) {
      musicTitleEl.textContent = state.hostNowPlaying.title;
      musicSubEl.textContent = state.hostNowPlaying.artist || '手机媒体同步';
    } else {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = audio.hearthOn ? '炉火白噪中' : '圣诞八音盒';
    }
  }

  function showSimo(message, durationMs = 3400) {
    simoTextEl.textContent = message;
    simoBubbleEl.classList.add('visible');
    if (state.simoTimer !== null) clearTimeout(state.simoTimer);
    state.simoTimer = setTimeout(() => {
      simoBubbleEl.classList.remove('visible');
    }, durationMs);
  }

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    clockTimeEl.textContent = `${hh}:${mm}`;

    const month = now.getMonth() + 1;
    const day = now.getDate();
    clockDateEl.textContent = `${month}月${day}日 · ${MODELS[state.model].editionLabel}`;

    if (month === 12 && (day === 24 || day === 25 || day === 26)) {
      holidayPillEl.textContent = day === 24 ? '平安夜快乐' : '圣诞快乐';
    } else {
      const target = new Date(now.getFullYear(), 11, 25);
      if (now > target) target.setFullYear(now.getFullYear() + 1);
      const diff = Math.ceil((target.getTime() - now.getTime()) / 86400000);
      holidayPillEl.textContent = `距圣诞 ${diff} 天`;
    }
  }

  async function pollHostNowPlaying() {
    try {
      const qs = window.location.search || '';
      const res = await fetch(`/api/now-playing${qs}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.title) {
        state.hostNowPlaying = data;
        syncMusicUi();
      }
    } catch {
      // Standalone mode
    }
  }

  function launchSleigh(withAudio = true) {
    state.sleigh.active = true;
    state.sleigh.progress = 0;
    if (withAudio) audio.playSleighBells();
  }

  // =========================================================================
  // Cinema-Grade Optical & Scene-Unique Atmosphere Pipeline (60fps)
  // =========================================================================

  function drawHeroScene(dt, t) {
    const spec = MODELS[state.model];
    const curImg = images[state.model];
    bgDrawRect = computeBgRect(curImg, spec.cropBiasY, t);

    if (state.fade < 1 && state.prevModel) {
      state.fade = Math.min(1, state.fade + dt * 1.45);
      const prevSpec = MODELS[state.prevModel];
      const prevImg = images[state.prevModel];
      if (prevImg && prevImg.complete && prevImg.naturalWidth > 0) {
        const pr = computeBgRect(prevImg, prevSpec.cropBiasY, t);
        ctx.drawImage(prevImg, pr.x, pr.y, pr.w, pr.h);
      }
    }

    if (curImg && curImg.complete && curImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = state.fade;
      ctx.drawImage(curImg, bgDrawRect.x, bgDrawRect.y, bgDrawRect.w, bgDrawRect.h);
      ctx.restore();
    } else {
      ctx.fillStyle = spec.isLight ? '#dce8f6' : '#080b18';
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle cinema edge vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.38, W * 0.5, H * 0.52, Math.max(W, H) * 0.80);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, spec.isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(2, 4, 12, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  // Per-scene living atmospheric FX (firelight flicker, cryo ground mist, alpine diamond dust, aurora breath)
  function drawSceneUniqueAtmosphere(dt, t, spec) {
    ctx.save();
    ctx.globalAlpha = state.fade;

    if (spec.sceneFx === 'chalet_hearth' && spec.hearthWindow) {
      // Organic warm fireplace flicker breathing inside the glass chalet & spilling onto wet snow
      const flicker = 0.72 + 0.16 * Math.sin(t * 7.3) + 0.12 * Math.sin(t * 13.1 + 1.2);
      const hp = imageToScreen(spec.hearthWindow.u, spec.hearthWindow.v);
      ctx.globalCompositeOperation = 'screen';
      const fireGlow = ctx.createRadialGradient(hp.x, hp.y, 12, hp.x, hp.y, bgDrawRect.w * 0.24);
      fireGlow.addColorStop(0, `rgba(255, 168, 62, ${(0.22 * flicker).toFixed(3)})`);
      fireGlow.addColorStop(0.45, `rgba(245, 130, 42, ${(0.10 * flicker).toFixed(3)})`);
      fireGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fireGlow;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, bgDrawRect.w * 0.24, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.sceneFx === 'robox_cryo') {
      // Sweeping low-lying cryo snow mist across black ice + pulsing cyan intake blade
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < cryoMist.length; i++) {
        const m = cryoMist[i];
        m.x += m.vx * dt;
        if (m.x > 1.2) m.x = -0.25;
        const mx = m.x * W;
        const my = m.y * H;
        const mw = m.w * W;
        const mh = m.h * H;
        const g = ctx.createRadialGradient(mx, my, 4, mx, my, mw);
        g.addColorStop(0, `rgba(186, 214, 255, ${m.alpha.toFixed(3)})`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(1, mh / mw);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, mw, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (spec.cyanIntake) {
        const cp = imageToScreen(spec.cyanIntake.u, spec.cyanIntake.v);
        const cpPulse = 0.55 + 0.45 * Math.sin(t * 3.4) + state.beatEnergy * 0.35;
        const cg = ctx.createRadialGradient(cp.x, cp.y, 1, cp.x, cp.y, 26 * cpPulse);
        cg.addColorStop(0, `rgba(125, 249, 255, ${(0.55 * Math.min(1.2, cpPulse)).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, 26 * cpPulse, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (spec.sceneFx === 'alpine_sunbeam') {
      // Soft diagonal Alpine winter morning sunbeam + diamond ice-crystal sparkles
      const sunGrad = ctx.createLinearGradient(W * 0.05, 0, W * 0.55, H * 0.65);
      sunGrad.addColorStop(0, 'rgba(255, 248, 228, 0.14)');
      sunGrad.addColorStop(0.55, 'rgba(255, 240, 210, 0.04)');
      sunGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, W, H * 0.72);
    } else {
      // Subtle breathing aurora luminescence over the upper sky
      ctx.globalCompositeOperation = 'screen';
      const breath = 0.5 + 0.5 * Math.sin(t * 0.75);
      const ax = W * (0.42 + 0.04 * Math.sin(t * 0.32));
      const ay = H * 0.24;
      const ag = ctx.createRadialGradient(ax, ay, 20, ax, ay, W * 0.36);
      const col = spec.sceneFx === 'aurora_emerald' ? '52, 211, 153' : '168, 85, 247';
      ag.addColorStop(0, `rgba(${col}, ${(0.08 + breath * 0.06).toFixed(3)})`);
      ag.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = ag;
      ctx.fillRect(0, 0, W, H * 0.6);
    }

    // Subtle crystalline ice surface glints across all frozen-lake scenes
    ctx.globalCompositeOperation = spec.isLight ? 'source-over' : 'screen';
    for (let i = 0; i < iceGlints.length; i++) {
      const gl = iceGlints[i];
      const v = Math.pow(Math.max(0, Math.sin(t * gl.speed + gl.phase)), 8);
      if (v < 0.12) continue;
      const pt = imageToScreen(gl.u, gl.v);
      ctx.fillStyle = spec.isLight
        ? `rgba(255, 255, 255, ${(v * 0.85).toFixed(3)})`
        : `rgba(232, 242, 255, ${(v * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.1 + v * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Poetic silhouetted Santa sleigh & reindeer gliding gently across the upper starry sky
  function drawSantaSleigh(dt, t, spec) {
    if (!state.sleigh.active) {
      if (t > state.sleigh.nextAutoAt) {
        launchSleigh(false);
        state.sleigh.nextAutoAt = t + 48;
      }
      return;
    }

    state.sleigh.progress += dt * 0.085; // ~11.8s graceful sky crossing
    if (state.sleigh.progress >= 1.08) {
      state.sleigh.active = false;
      return;
    }

    const p = state.sleigh.progress;
    const sx = W * (-0.08 + p * 1.16);
    const sy = H * (0.24 - Math.sin(p * Math.PI) * 0.10 + Math.sin(p * Math.PI * 5) * 0.008);
    const fadeEdge = Math.min(1, p * 7, (1.06 - p) * 7);

    // Emit delicate golden stardust wake behind the sleigh
    if (Math.random() < 0.65) {
      spawnTrailSparkle(sx - 24, sy + 4, -22, 6, spec.isLight ? '#d97706' : '#fde68a', 1.6);
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.08 * Math.cos(p * Math.PI));
    ctx.globalAlpha = Math.max(0, fadeEdge * (spec.isLight ? 0.62 : 0.84));

    // Soft glowing moonlight rim around sleigh
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
    glow.addColorStop(0, spec.isLight ? 'rgba(217, 119, 6, 0.20)' : 'rgba(253, 230, 138, 0.24)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.fill();

    // Minimalist refined silhouette (sleigh + 3 leaping reindeer + delicate reins)
    const ink = spec.isLight ? '#1e293b' : '#fef3c7';
    ctx.fillStyle = ink;
    ctx.strokeStyle = ink;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Sleigh runner & curved body (facing right)
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-36, 9);
    ctx.quadraticCurveTo(-18, 12, -4, 7);
    ctx.quadraticCurveTo(0, 4, 2, 1);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-33, 6);
    ctx.quadraticCurveTo(-35, -3, -27, -5);
    ctx.lineTo(-22, 0);
    ctx.lineTo(-10, -2);
    ctx.quadraticCurveTo(-5, -5, -4, 5);
    ctx.closePath();
    ctx.fill();

    // Reins curve
    ctx.lineWidth = 0.9;
    ctx.globalAlpha *= 0.65;
    ctx.beginPath();
    ctx.moveTo(-5, 1);
    ctx.quadraticCurveTo(22, 4, 52, -2);
    ctx.stroke();
    ctx.globalAlpha /= 0.65;

    // 3 stylized leaping reindeer silhouettes
    [14, 32, 50].forEach((rx, idx) => {
      const bob = Math.sin(t * 9 + idx * 1.4) * 1.8;
      ctx.save();
      ctx.translate(rx, -1 + bob);
      // Torso
      ctx.beginPath();
      ctx.ellipse(0, 0, 5.5, 2.2, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Neck & head
      ctx.beginPath();
      ctx.moveTo(3, -1);
      ctx.lineTo(6.5, -5.5);
      ctx.lineTo(9, -5);
      ctx.lineTo(6.5, -3);
      ctx.lineTo(4.5, 1);
      ctx.closePath();
      ctx.fill();
      // Antlers & legs
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(6.5, -5.5);
      ctx.lineTo(5.8, -8.5);
      ctx.moveTo(6.5, -5.5);
      ctx.lineTo(8.2, -8);
      ctx.moveTo(-4, 1);
      ctx.lineTo(-7.5, 5.5);
      ctx.moveTo(3.5, 1);
      ctx.lineTo(7, 4.8);
      ctx.stroke();
      ctx.restore();
    });

    // Subtle Rudolph crimson star glint at lead reindeer nose
    ctx.fillStyle = '#f43f5e';
    ctx.beginPath();
    ctx.arc(60, -6 + Math.sin(t * 9 + 2.8) * 1.8, 1.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // Calibrated full-width Jiyue DRL Lightbar Sweep + Headlight Pixel Beams + V-Wing Emblem Pulse
  function drawOpticalHeadlightsAndDrl(t, spec) {
    activeBeamPolys = [];
    const pulse =
      (state.lightShow ? 0.56 + 0.34 * Math.sin(t * 2.8) : 0.22) +
      state.carFlashPulse * 1.2 +
      state.beatEnergy * 0.42;
    const clampedI = Math.min(1.65, pulse);
    const [br, bg, bb] = spec.beamRgb;
    const [tr, tg, tb] = spec.beamTintRgb;

    ctx.save();
    ctx.globalAlpha = state.fade;
    ctx.globalCompositeOperation = spec.isLight ? 'source-over' : 'screen';

    // 1. Real-Time Sweeping Full-Width Jiyue DRL Lightbar (synced to light show & music)
    if (spec.drl && spec.drl.length === 3 && (state.lightShow || state.carFlashPulse > 0.05)) {
      const p0 = imageToScreen(spec.drl[0].u, spec.drl[0].v);
      const p1 = imageToScreen(spec.drl[1].u, spec.drl[1].v);
      const p2 = imageToScreen(spec.drl[2].u, spec.drl[2].v);
      const sweep = (Math.sin(t * 2.2) + 1) * 0.5;
      const drlAlpha = (spec.isLight ? 0.42 : 0.78) * Math.min(1.2, clampedI);

      const drlGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
      drlGrad.addColorStop(0, `rgba(${tr},${tg},${tb},${(drlAlpha * 0.25).toFixed(3)})`);
      drlGrad.addColorStop(Math.max(0.06, sweep - 0.16), `rgba(255,255,255,${(drlAlpha * 0.55).toFixed(3)})`);
      drlGrad.addColorStop(Math.max(0.08, Math.min(0.92, sweep)), `rgba(255,255,255,${Math.min(1, drlAlpha * 1.2).toFixed(3)})`);
      drlGrad.addColorStop(Math.min(0.94, sweep + 0.16), `rgba(${tr},${tg},${tb},${(drlAlpha * 0.55).toFixed(3)})`);
      drlGrad.addColorStop(1, `rgba(${tr},${tg},${tb},${(drlAlpha * 0.25).toFixed(3)})`);

      // Soft outer halo stroke
      ctx.strokeStyle = drlGrad;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.globalAlpha = state.fade * 0.35;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      ctx.stroke();

      // Razor-sharp inner lightbar core
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = state.fade * 0.92;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      ctx.stroke();
      ctx.globalAlpha = state.fade;
    }

    // 2. Subtle Jiyue V-Wing Nose Emblem Breath
    if (spec.emblem && (state.lightShow || state.carFlashPulse > 0.05)) {
      const ep = imageToScreen(spec.emblem.u, spec.emblem.v);
      const er = 10 + clampedI * 8;
      const eg = ctx.createRadialGradient(ep.x, ep.y, 1, ep.x, ep.y, er);
      eg.addColorStop(0, `rgba(255,255,255,${Math.min(0.85, 0.35 * clampedI).toFixed(3)})`);
      eg.addColorStop(0.5, `rgba(${tr},${tg},${tb},${Math.min(0.5, 0.22 * clampedI).toFixed(3)})`);
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, er, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Volumetric Headlight Cones + Anamorphic Pixel Flares
    for (let i = 0; i < spec.headlights.length; i++) {
      const hl = spec.headlights[i];
      const pt = imageToScreen(hl.u, hl.v);
      const beamLen = bgDrawRect.w * hl.len * (0.88 + clampedI * 0.18);
      const endX = pt.x + hl.dirX * beamLen;
      const endY = pt.y + hl.dirY * beamLen;
      const spreadPx = beamLen * 0.30;

      activeBeamPolys.push({ hx: pt.x, hy: pt.y, endX, endY });

      const coneAlpha = (spec.isLight ? 0.08 : 0.26) * Math.min(1.25, clampedI);
      const cone = ctx.createLinearGradient(pt.x, pt.y, endX, endY);
      cone.addColorStop(0, `rgba(${br},${bg},${bb},${coneAlpha.toFixed(3)})`);
      cone.addColorStop(0.45, `rgba(${tr},${tg},${tb},${(coneAlpha * 0.38).toFixed(3)})`);
      cone.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(endX - hl.dirY * spreadPx, endY + hl.dirX * spreadPx * 0.50);
      ctx.lineTo(endX + hl.dirY * spreadPx * 0.34, endY - hl.dirX * spreadPx * 0.32);
      ctx.closePath();
      ctx.fill();

      const glintR = 14 + clampedI * 18;
      const glint = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, glintR);
      glint.addColorStop(0, `rgba(255,255,255,${Math.min(0.95, 0.55 * clampedI).toFixed(3)})`);
      glint.addColorStop(0.35, `rgba(${tr},${tg},${tb},${Math.min(0.7, 0.32 * clampedI).toFixed(3)})`);
      glint.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, glintR, 0, Math.PI * 2);
      ctx.fill();

      if (state.carFlashPulse > 0.08 || (state.lightShow && state.beatEnergy > 0.45)) {
        const streakW = glintR * 3.8;
        const streak = ctx.createLinearGradient(pt.x - streakW, pt.y, pt.x + streakW, pt.y);
        streak.addColorStop(0, 'rgba(255,255,255,0)');
        streak.addColorStop(0.5, `rgba(255,255,255,${Math.min(0.88, state.carFlashPulse * 0.8 + state.beatEnergy * 0.32).toFixed(3)})`);
        streak.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(pt.x - streakW, pt.y - 1.3, streakW * 2, 2.6);
      }
    }
    ctx.restore();
  }

  function drawLivingTreeOpticalLayer(t, spec) {
    const tip = imageToScreen(spec.treeTip.u, spec.treeTip.v);
    const treeTop = imageToScreen(spec.treeTip.u, spec.treeRect.v0);
    const treeBot = imageToScreen(spec.treeTip.u, spec.treeRect.v1);
    const treeH = treeBot.y - treeTop.y;

    ctx.save();
    ctx.globalAlpha = state.fade;
    ctx.globalCompositeOperation = spec.isLight ? 'source-over' : 'screen';

    for (let i = 0; i < treeTwinkles.length; i++) {
      const tw = treeTwinkles[i];
      const waveBoost =
        state.treeWave > 0 && Math.abs(tw.f - (1 - state.treeWave)) < 0.18
          ? (1 - Math.abs(tw.f - (1 - state.treeWave)) / 0.18) * 1.4
          : 0;
      const pulse = Math.max(0, Math.sin(t * tw.speed + tw.phase));
      const alpha = Math.min(1, (pulse * pulse * 0.58 + state.beatEnergy * 0.28 + waveBoost) * (spec.isLight ? 0.48 : 0.78));
      if (alpha < 0.08) continue;

      const sx = bgDrawRect.x + (spec.treeTip.u + tw.du) * bgDrawRect.w;
      const sy = treeTop.y + tw.f * treeH;
      const rad = tw.r * (2.0 + alpha * 1.6);
      const g = ctx.createRadialGradient(sx, sy, 0.4, sx, sy, rad);
      g.addColorStop(0, `rgba(255, 252, 232, ${alpha.toFixed(3)})`);
      g.addColorStop(0.4, `rgba(251, 191, 36, ${(alpha * 0.42).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    const starSize = Math.max(16, Math.min(26, bgDrawRect.w * 0.0128));
    const starPulse = 0.88 + 0.14 * Math.sin(t * 2.4) + state.beatEnergy * 0.24 + state.treeWave * 0.35;

    ctx.save();
    ctx.translate(tip.x, tip.y - (spec.drawWingTopper ? starSize * 0.12 : 0));

    const flareW = starSize * 4.8 * starPulse;
    const hFlare = ctx.createLinearGradient(-flareW, 0, flareW, 0);
    hFlare.addColorStop(0, 'rgba(255, 240, 190, 0)');
    hFlare.addColorStop(0.35, 'rgba(251, 191, 36, 0.26)');
    hFlare.addColorStop(0.5, 'rgba(255, 253, 240, 0.90)');
    hFlare.addColorStop(0.65, 'rgba(192, 132, 252, 0.24)');
    hFlare.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = hFlare;
    ctx.fillRect(-flareW, -1.4, flareW * 2, 2.8);

    const aura = ctx.createRadialGradient(0, 0, 1, 0, 0, starSize * 2.5 * starPulse);
    aura.addColorStop(0, 'rgba(255, 252, 235, 0.92)');
    aura.addColorStop(0.30, 'rgba(251, 191, 36, 0.42)');
    aura.addColorStop(0.65, spec.isLight ? 'rgba(107, 33, 217, 0.10)' : 'rgba(168, 85, 247, 0.20)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, starSize * 2.5 * starPulse, 0, Math.PI * 2);
    ctx.fill();

    if (spec.drawWingTopper) {
      ctx.globalCompositeOperation = 'source-over';
      const sc = (starSize * 1.38) / 600;
      ctx.scale(sc, sc);
      ctx.translate(-512, -556);

      ctx.strokeStyle = 'rgba(254, 243, 199, 0.90)';
      ctx.lineWidth = 34;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(372, 338);
      ctx.quadraticCurveTo(512, 248, 652, 338);
      ctx.stroke();

      const wingGrad = ctx.createLinearGradient(220, 440, 800, 740);
      wingGrad.addColorStop(0, '#fffbeb');
      wingGrad.addColorStop(0.45, '#fde047');
      wingGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = wingGrad;
      ctx.beginPath();
      ctx.moveTo(216, 446);
      ctx.lineTo(434, 446);
      ctx.lineTo(512, 586);
      ctx.lineTo(590, 446);
      ctx.lineTo(808, 446);
      ctx.lineTo(732, 544);
      ctx.lineTo(626, 544);
      ctx.lineTo(512, 746);
      ctx.lineTo(398, 544);
      ctx.lineTo(292, 544);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(512, 456, 28, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (!state.pureMode) {
      const gc = imageToScreen(spec.giftCenter.u, spec.giftCenter.v);
      const ringPhase = (t * 0.52) % 1;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = spec.isLight
        ? `rgba(200, 30, 58, ${((1 - ringPhase) * 0.44).toFixed(3)})`
        : `rgba(253, 224, 71, ${((1 - ringPhase) * 0.48).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(gc.x, gc.y, 9 + ringPhase * 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = spec.isLight ? 'rgba(200, 30, 58, 0.78)' : 'rgba(254, 240, 138, 0.88)';
      ctx.beginPath();
      ctx.arc(gc.x, gc.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function isInHeadlightBeam(px, py) {
    for (let i = 0; i < activeBeamPolys.length; i++) {
      const b = activeBeamPolys[i];
      if (px > b.hx + 10 || px < b.endX - 24) continue;
      const f = (b.hx - px) / Math.max(1, b.hx - b.endX);
      if (f < 0 || f > 1) continue;
      const centerY = b.hy + (b.endY - b.hy) * f;
      const halfSpan = 20 + f * 84;
      if (Math.abs(py - centerY) < halfSpan) return true;
    }
    return false;
  }

  function drawSnowAndSparkles(dt, t, spec) {
    const counts = [70, 155, 240];
    const limit = counts[state.snowLevel] || 155;
    const speedMult = state.snowLevel === 2 ? 1.52 : state.snowLevel === 0 ? 0.72 : 1.0;

    for (let i = 0; i < limit; i++) {
      const f = snowFlakes[i];
      f.y += f.vy * speedMult * dt;
      f.x += (f.vx + Math.sin(t * f.swaySpeed + f.swayPhase) * 16 + state.windBoost) * dt;

      if (f.y > H + 16) {
        f.y = -16;
        f.x = Math.random() * W;
      }
      if (f.x < -20) f.x = W + 16;
      if (f.x > W + 20) f.x = -16;

      const lit = !spec.isLight && f.layer > 0 && isInHeadlightBeam(f.x, f.y);
      const alpha = lit ? Math.min(1, f.alpha + 0.42) : f.alpha;

      if (f.layer === 2) {
        const g = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.82).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(240, 246, 255, ${(alpha * 0.34).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = lit ? '#fffdf5' : spec.snowColor;
        ctx.beginPath();
        ctx.arc(f.x, f.y, lit ? f.r * 1.35 : f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const p = sparkles[i];
      p.life += dt;
      if (p.life < 0) continue;
      if (p.life >= p.maxLife) {
        sparkles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity !== undefined ? p.gravity : 110) * dt;
      const alpha = 1 - p.life / p.maxLife;
      const r = p.size * alpha + 0.9;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 2.3, p.y);
      ctx.lineTo(p.x + r * 2.3, p.y);
      ctx.moveTo(p.x, p.y - r * 2.3);
      ctx.lineTo(p.x, p.y + r * 2.3);
      ctx.stroke();
      ctx.restore();
    }
  }

  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const t = now / 1000;
    const spec = MODELS[state.model];

    state.parallaxX += (state.targetParallaxX - state.parallaxX) * 0.08;
    state.windBoost *= Math.pow(0.25, dt);
    state.carFlashPulse = Math.max(0, state.carFlashPulse - dt * 1.45);
    state.beatEnergy = Math.max(0, state.beatEnergy - dt * 2.4);
    if (state.treeWave > 0) state.treeWave = Math.max(0, state.treeWave - dt * 0.65);

    for (let i = 0; i < eqSpans.length; i++) {
      if (audio.playing || state.hostNowPlaying?.playing) {
        const idle = 0.22 + 0.16 * Math.sin(t * 4.5 + i * 1.1);
        state.eqLevels[i] = Math.max(idle, state.eqLevels[i] - dt * 2.2);
      } else {
        state.eqLevels[i] += (0.20 - state.eqLevels[i]) * 0.15;
      }
      eqSpans[i].style.transform = `scaleY(${(0.35 + state.eqLevels[i] * 3.1).toFixed(2)})`;
    }

    drawHeroScene(dt, t);
    drawSceneUniqueAtmosphere(dt, t, spec);
    drawSantaSleigh(dt, t, spec);
    drawOpticalHeadlightsAndDrl(t, spec);
    drawLivingTreeOpticalLayer(t, spec);
    drawSnowAndSparkles(dt, t, spec);

    requestAnimationFrame(frame);
  }

  // =========================================================================
  // Controls, Gestures & Five-Model Gallery Switching
  // =========================================================================

  function applyBodyMood(mood) {
    document.body.classList.remove('mood-dark', 'mood-aurora', 'mood-hearth', 'mood-light');
    document.body.classList.add(`mood-${mood}`);
  }

  function selectModel(key, silent = false) {
    if (!MODELS[key] || key === state.model) return;
    state.prevModel = state.model;
    state.model = key;
    state.fade = 0;
    state.carFlashPulse = 0.82;

    const spec = MODELS[key];
    applyBodyMood(spec.mood);
    modelButtons.forEach((b) => b.classList.toggle('active', b.dataset.model === key));
    if (state.frostActive) seedFrostVeil();
    updateClock();
    if (!silent) {
      showSimo(spec.simoLines[0], 3400);
    }
  }

  function stepModel(delta) {
    const idx = MODEL_KEYS.indexOf(state.model);
    const nextIdx = (idx + delta + MODEL_KEYS.length) % MODEL_KEYS.length;
    selectModel(MODEL_KEYS[nextIdx]);
  }

  function toggleSlideshow() {
    state.slideshow = !state.slideshow;
    btnSlideshow.classList.toggle('active', state.slideshow);
    if (state.slideshowTimer !== null) {
      clearInterval(state.slideshowTimer);
      state.slideshowTimer = null;
    }
    if (state.slideshow) {
      showSimo('展厅自动轮播已开启 · 五款极越车型巡展');
      state.slideshowTimer = setInterval(() => {
        const nextIdx = (MODEL_KEYS.indexOf(state.model) + 1) % MODEL_KEYS.length;
        selectModel(MODEL_KEYS[nextIdx], true);
      }, 15000);
    } else {
      showSimo('已暂停展厅轮播');
    }
  }

  function openWishCard() {
    const spec = MODELS[state.model];
    const wish = WISHES[state.wishIdx % WISHES.length];
    wishKickerEl.textContent = spec.kicker;
    wishTitleEl.textContent = wish.title;
    wishBodyEl.textContent = wish.body;
    wishModalEl.classList.add('open');
  }

  function closeWishCard() {
    wishModalEl.classList.remove('open');
  }

  function togglePureMode(force) {
    state.pureMode = typeof force === 'boolean' ? force : !state.pureMode;
    document.body.classList.toggle('pure-mode', state.pureMode);
    btnPure.classList.toggle('active', state.pureMode);
    if (state.pureMode) {
      closeWishCard();
      pureHintEl.classList.add('show');
      if (state.pureHintTimer !== null) clearTimeout(state.pureHintTimer);
      state.pureHintTimer = setTimeout(() => pureHintEl.classList.remove('show'), 2400);
    } else {
      pureHintEl.classList.remove('show');
    }
  }

  modelButtons.forEach((btn) => btn.addEventListener('click', () => selectModel(btn.dataset.model)));
  navPrevBtn.addEventListener('click', () => stepModel(-1));
  navNextBtn.addEventListener('click', () => stepModel(1));

  btnLightShow.addEventListener('click', () => {
    state.lightShow = !state.lightShow;
    btnLightShow.classList.toggle('active', state.lightShow);
    if (state.lightShow) {
      state.carFlashPulse = 1.18;
      state.treeWave = 1.0;
      spawnTreeCascade(MODELS[state.model]);
      audio.playWelcomeChord();
      showSimo(`${MODELS[state.model].name} 圣诞灯语秀已点亮`);
    } else {
      showSimo('灯语秀已切为静谧常亮');
    }
  });

  btnSlideshow.addEventListener('click', toggleSlideshow);

  btnFrost.addEventListener('click', () => {
    state.frostActive = !state.frostActive;
    btnFrost.classList.toggle('active', state.frostActive);
    document.body.classList.toggle('frost-active', state.frostActive);
    if (state.frostActive) {
      seedFrostVeil();
      showSimo('划动屏幕即可擦除冬日冰霜');
    }
  });

  const snowLabels = ['轻雪', '瑞雪', '漫雪'];
  btnSnow.addEventListener('click', () => {
    state.snowLevel = (state.snowLevel + 1) % 3;
    btnSnow.textContent = snowLabels[state.snowLevel];
  });

  btnPure.addEventListener('click', () => togglePureMode(true));

  musicPlayBtn.addEventListener('click', () => {
    audio.toggleMusic();
    if (audio.playing) showSimo(`正在演奏：${TRACKS[audio.trackIdx].title}`);
  });

  musicNextBtn.addEventListener('click', () => {
    audio.nextTrack();
    showSimo(`已切换：${TRACKS[audio.trackIdx].title}`);
  });

  hearthBtn.addEventListener('click', () => {
    audio.toggleHearth();
    showSimo(audio.hearthOn ? '炉火白噪已开启' : '炉火白噪已关闭');
  });

  wishShuffleBtn.addEventListener('click', () => {
    state.wishIdx = (state.wishIdx + 1) % WISHES.length;
    openWishCard();
    audio.playChime(84, 0.55, 0.08);
  });

  wishSleighBtn.addEventListener('click', () => {
    closeWishCard();
    launchSleigh(true);
    showSimo('驯鹿雪橇正掠过极光夜空，许个愿吧', 4200);
  });

  wishShowBtn.addEventListener('click', () => {
    closeWishCard();
    state.lightShow = true;
    btnLightShow.classList.add('active');
    state.carFlashPulse = 1.25;
    state.treeWave = 1.0;
    spawnTreeCascade(MODELS[state.model]);
    audio.playWelcomeChord();
    if (!audio.playing) audio.startMusic();
    showSimo('全车灯语秀与圣诞八音盒已开启');
  });

  wishCloseBtn.addEventListener('click', closeWishCard);
  wishModalEl.addEventListener('click', (ev) => {
    if (ev.target === wishModalEl) closeWishCard();
  });

  // Keyboard shortcuts for desktop/car-keyboard navigation
  window.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowLeft') stepModel(-1);
    else if (ev.key === 'ArrowRight') stepModel(1);
    else if (ev.key === 'Escape') {
      if (wishModalEl.classList.contains('open')) closeWishCard();
      else if (state.pureMode) togglePureMode(false);
    }
  });

  // Pointer Gestures: Swipe-to-Switch Car, Finger Stardust Trail, Frost Wipe, & World Hit-Tests
  let dragging = false;
  let dragStartX = 0;
  let dragStartTime = 0;
  let dragMoved = false;

  canvas.addEventListener('pointerdown', (ev) => {
    dragging = true;
    dragStartX = ev.clientX;
    dragStartTime = performance.now();
    dragMoved = false;
    if (state.frostActive) wipeFrostAt(ev.clientX, ev.clientY, 68);
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    if (state.frostActive) {
      wipeFrostAt(ev.clientX, ev.clientY, 64);
      if (Math.random() < 0.35) spawnTrailSparkle(ev.clientX, ev.clientY, 0, 0, '#e0f2fe', 1.8);
      dragMoved = true;
      return;
    }
    const dx = ev.clientX - dragStartX;
    if (Math.abs(dx) > 8) dragMoved = true;
    state.targetParallaxX = Math.max(-1, Math.min(1, dx / (W * 0.35)));
    state.windBoost = Math.max(-240, Math.min(240, dx * 0.72));
    if (Math.random() < 0.45) {
      const col = MODELS[state.model].isLight ? '#d97706' : '#fde68a';
      spawnTrailSparkle(ev.clientX, ev.clientY, dx * 0.08, -10, col, 1.7);
    }
  });

  function endDrag(ev) {
    if (!dragging) return;
    dragging = false;
    state.targetParallaxX = 0;

    if (dragMoved && !state.frostActive && ev) {
      const dx = ev.clientX - dragStartX;
      const elapsed = performance.now() - dragStartTime;
      // Fast horizontal flick (>125px in <420ms) smoothly switches between the 5 Jiyue models
      if (Math.abs(dx) > 125 && elapsed < 420) {
        stepModel(dx < 0 ? 1 : -1);
      }
      return;
    }

    if (!dragMoved && ev) {
      if (state.pureMode) {
        togglePureMode(false);
        return;
      }
      const x = ev.clientX;
      const y = ev.clientY;
      const spec = MODELS[state.model];

      // 1. Tap real velvet gift boxes under tree -> Wish Card
      const gc = imageToScreen(spec.giftCenter.u, spec.giftCenter.v);
      const gRx = spec.giftCenter.rU * bgDrawRect.w;
      const gRy = spec.giftCenter.rV * bgDrawRect.h;
      if (Math.abs(x - gc.x) <= gRx && Math.abs(y - gc.y) <= gRy) {
        spawnSparkles(gc.x, gc.y, 40);
        audio.playWelcomeChord();
        openWishCard();
        return;
      }

      // 2. Tap Jiyue hero car -> DRL/Headlight welcome flash + model-specific SIMO greeting
      const c0 = imageToScreen(spec.carBox.u0, spec.carBox.v0);
      const c1 = imageToScreen(spec.carBox.u1, spec.carBox.v1);
      if (x >= c0.x && x <= c1.x && y >= c0.y && y <= c1.y) {
        state.carFlashPulse = 1.3;
        spawnSparkles(x, y, 26);
        audio.playWelcomeChord();
        showSimo(spec.simoLines[Math.floor(Math.random() * spec.simoLines.length)]);
        return;
      }

      // 3. Tap Christmas tree -> upward spiral stardust cascade
      const t0 = imageToScreen(spec.treeRect.u0, spec.treeRect.v0);
      const t1 = imageToScreen(spec.treeRect.u1, spec.treeRect.v1);
      if (x >= t0.x && x <= t1.x && y >= t0.y && y <= t1.y) {
        state.treeWave = 1.0;
        spawnTreeCascade(spec);
        audio.playChime(84, 0.75, 0.10);
        showSimo('极越星冠圣诞树已点亮');
        return;
      }

      // 4. Tap upper starry sky -> summon Santa sleigh silhouette easter egg!
      if (y < H * 0.36 && !state.sleigh.active) {
        spawnSparkles(x, y, 20);
        launchSleigh(true);
        showSimo('驯鹿雪橇正掠过极光夜空，许个愿吧', 4000);
        return;
      }

      spawnSparkles(x, y, 16);
    }
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    state.targetParallaxX = 0;
  });

  // Boot
  initTreeTwinkles();
  initIceGlintsAndMist();
  resize();
  window.addEventListener('resize', resize, { passive: true });
  updateClock();
  syncMusicUi();
  setInterval(updateClock, 15000);
  void pollHostNowPlaying();
  setInterval(pollHostNowPlaying, 12000);
  setTimeout(() => showSimo('Hi SIMO · 圣诞快乐，轻触车辆、星空或礼盒探索彩蛋', 4200), 650);
  requestAnimationFrame(frame);
})();
