(() => {
  'use strict';

  const canvas = document.getElementById('sceneCanvas');
  const ctx = canvas.getContext('2d', { alpha: false });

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
  const ambienceBtn = document.getElementById('ambienceBtn');
  const musicTitleEl = document.getElementById('musicTitle');
  const musicSubEl = document.getElementById('musicSub');
  const eqSpans = Array.from(document.querySelectorAll('#eqBars span'));
  const btnLightShow = document.getElementById('btnLightShow');
  const btnLanterns = document.getElementById('btnLanterns');
  const btnSlideshow = document.getElementById('btnSlideshow');
  const btnPetals = document.getElementById('btnPetals');
  const btnPure = document.getElementById('btnPure');
  const pureHintEl = document.getElementById('pureHint');
  const navPrevBtn = document.getElementById('navPrevBtn');
  const navNextBtn = document.getElementById('navNextBtn');
  const modelButtons = Array.from(document.querySelectorAll('[data-model]'));

  // Fortune modal refs
  const wishModalEl = document.getElementById('wishModal');
  const wishSealEl = document.getElementById('wishSeal');
  const wishKickerEl = document.getElementById('wishKicker');
  const wishTitleEl = document.getElementById('wishTitle');
  const wishBodyEl = document.getElementById('wishBody');
  const wishShuffleBtn = document.getElementById('wishShuffleBtn');
  const wishLanternBtn = document.getElementById('wishLanternBtn');
  const wishShowBtn = document.getElementById('wishShowBtn');
  const wishCloseBtn = document.getElementById('wishCloseBtn');

  const MODEL_KEYS = ['07', '01', '07_passion', 'robox', '01_lunar'];

  // Five bespoke 2027 Year of the Goat (丁未羊年) scenes with calibrated optical anchors
  const MODELS = {
    '07': {
      name: '极越 07',
      editionLabel: '极越 07 · 红墙金羊琉璃夜',
      kicker: 'JIYUE 07 · DINGWEI GOAT 2027',
      mood: 'dark',
      isLight: false,
      sceneFx: 'palace_lanterns',
      src: './assets/scene_07.webp',
      cropBiasY: 0.45,
      carBox: { u0: 0.15, v0: 0.42, u1: 0.65, v1: 0.79 },
      focalCenter: { u: 0.805, v: 0.520, rU: 0.095, rV: 0.17 },
      lanterns: [
        { u: 0.867, v: 0.206, r: 95 },
        { u: 0.922, v: 0.262, r: 82 }
      ],
      emblem: { u: 0.231, v: 0.638 },
      drl: [
        { u: 0.178, v: 0.600 },
        { u: 0.245, v: 0.619 },
        { u: 0.380, v: 0.588 }
      ],
      headlights: [
        { u: 0.352, v: 0.630, dirX: -0.96, dirY: 0.17, len: 0.21 },
        { u: 0.167, v: 0.624, dirX: -0.98, dirY: 0.12, len: 0.16 }
      ],
      beamRgb: [255, 248, 234],
      beamTintRgb: [251, 191, 36],
      sparkPalette: ['#fde047', '#f59e0b', '#fb7185', '#ef4444', '#fffbeb'],
      autoLanterns: true,
      simoLines: [
        'Hi SIMO · 极越 07 星际绿，红墙金羊迎新春',
        '轻触玉金瑞羊雕塑，抽取你的丁未羊年上上签',
        '红灯映翠漆，祝你三阳开泰、吉星高照'
      ]
    },
    '01': {
      name: '极越 01',
      editionLabel: '极越 01 · 江南水乡万灯夜',
      kicker: 'JIYUE 01 · LANTERN LAKE 2027',
      mood: 'aurora',
      isLight: false,
      sceneFx: 'jiangnan_lanterns',
      src: './assets/scene_01.webp',
      cropBiasY: 0.46,
      carBox: { u0: 0.11, v0: 0.38, u1: 0.63, v1: 0.81 },
      focalCenter: { u: 0.855, v: 0.630, rU: 0.09, rV: 0.14 },
      lanterns: [
        { u: 0.855, v: 0.630, r: 120 },
        { u: 0.766, v: 0.246, r: 72 }
      ],
      emblem: { u: 0.558, v: 0.613 },
      drl: [
        { u: 0.408, v: 0.562 },
        { u: 0.548, v: 0.594 },
        { u: 0.612, v: 0.570 }
      ],
      headlights: [
        { u: 0.440, v: 0.608, dirX: 0.96, dirY: 0.17, len: 0.21 },
        { u: 0.620, v: 0.596, dirX: 0.98, dirY: 0.11, len: 0.16 }
      ],
      beamRgb: [255, 248, 232],
      beamTintRgb: [251, 191, 36],
      sparkPalette: ['#fef08a', '#fbbf24', '#fb923c', '#f43f5e', '#ffffff'],
      autoLanterns: true,
      simoLines: [
        'Hi SIMO · 极越 01 星河紫，江南水乡万灯祈愿',
        '轻触夜空即可放飞一盏孔明灯，寄托羊年心愿',
        '万家灯火处，皆是团圆与顺意'
      ]
    },
    '07_passion': {
      name: '07 Passion',
      editionLabel: '极越 07 Passion · 踏雪寻梅晴雪',
      kicker: 'JIYUE 07 PASSION · PLUM & SNOW',
      mood: 'light',
      isLight: true,
      sceneFx: 'plum_snow_sun',
      src: './assets/scene_07_passion.webp',
      cropBiasY: 0.52,
      carBox: { u0: 0.15, v0: 0.48, u1: 0.60, v1: 0.82 },
      focalCenter: { u: 0.848, v: 0.565, rU: 0.095, rV: 0.16 },
      lanterns: [
        { u: 0.761, v: 0.348, r: 62 },
        { u: 0.909, v: 0.335, r: 62 }
      ],
      emblem: { u: 0.209, v: 0.680 },
      drl: [
        { u: 0.168, v: 0.648 },
        { u: 0.222, v: 0.662 },
        { u: 0.339, v: 0.636 }
      ],
      headlights: [
        { u: 0.314, v: 0.672, dirX: -0.96, dirY: 0.16, len: 0.16 },
        { u: 0.160, v: 0.666, dirX: -0.98, dirY: 0.10, len: 0.13 }
      ],
      beamRgb: [255, 252, 244],
      beamTintRgb: [217, 119, 6],
      sparkPalette: ['#be123c', '#d97706', '#f43f5e', '#b45309', '#fbbf24'],
      autoLanterns: false,
      simoLines: [
        'Hi SIMO · 极越 07 Passion，踏雪寻梅迎春来',
        '粉墙黛瓦红梅开，祝你丁未羊年喜气洋洋',
        '轻触白玉金羊雕塑，抽取你的新春吉签'
      ]
    },
    robox: {
      name: 'ROBO X',
      editionLabel: '极越 ROBO X · 赛博非遗打铁花',
      kicker: 'JIYUE ROBO X · MOLTEN GOLD 2027',
      mood: 'dark',
      isLight: false,
      sceneFx: 'iron_flower',
      src: './assets/scene_robox.webp',
      cropBiasY: 0.42,
      carBox: { u0: 0.11, v0: 0.49, u1: 0.63, v1: 0.82 },
      focalCenter: { u: 0.812, v: 0.545, rU: 0.095, rV: 0.16 },
      ironFlowerOrigin: { u: 0.685, v: 0.308 },
      emblem: { u: 0.553, v: 0.703 },
      cyanIntake: { u: 0.548, v: 0.745 },
      drl: [
        { u: 0.370, v: 0.652 },
        { u: 0.425, v: 0.706 },
        { u: 0.492, v: 0.718 }
      ],
      headlights: [
        { u: 0.398, v: 0.698, dirX: 0.96, dirY: 0.14, len: 0.22 },
        { u: 0.610, v: 0.685, dirX: 0.98, dirY: 0.10, len: 0.17 }
      ],
      beamRgb: [248, 250, 255],
      beamTintRgb: [251, 191, 36],
      sparkPalette: ['#fef08a', '#fbbf24', '#f97316', '#ef4444', '#ffffff'],
      autoLanterns: false,
      simoLines: [
        'Hi SIMO · ROBO X 全碳超跑，非遗打铁花漫天流金',
        '火树银花不夜天，祝你羊年气势如虹、扬眉吐气',
        '轻触黑曜金羊雕塑，开启新春好运签'
      ]
    },
    '01_lunar': {
      name: '01 探月版',
      editionLabel: '极越 01 探月版 · 团圆红院守岁',
      kicker: 'JIYUE 01 LUNAR · REUNION EVE',
      mood: 'hearth',
      isLight: false,
      sceneFx: 'courtyard_hearth',
      src: './assets/scene_01_lunar.webp',
      cropBiasY: 0.52,
      carBox: { u0: 0.16, v0: 0.46, u1: 0.64, v1: 0.84 },
      focalCenter: { u: 0.828, v: 0.650, rU: 0.11, rV: 0.14 },
      hearthWindow: { u: 0.195, v: 0.490 },
      lanterns: [
        { u: 0.796, v: 0.335, r: 82 },
        { u: 0.885, v: 0.398, r: 68 },
        { u: 0.941, v: 0.305, r: 85 }
      ],
      emblem: { u: 0.219, v: 0.672 },
      drl: [
        { u: 0.181, v: 0.635 },
        { u: 0.238, v: 0.651 },
        { u: 0.348, v: 0.625 }
      ],
      headlights: [
        { u: 0.324, v: 0.660, dirX: -0.95, dirY: 0.18, len: 0.20 },
        { u: 0.174, v: 0.654, dirX: -0.98, dirY: 0.12, len: 0.16 }
      ],
      beamRgb: [255, 248, 232],
      beamTintRgb: [251, 191, 36],
      sparkPalette: ['#fde68a', '#fbbf24', '#f43f5e', '#ef4444', '#ffffff'],
      autoLanterns: false,
      simoLines: [
        'Hi SIMO · 极越 01 探月版，团圆红院灯火可亲',
        '吉羊纳福，瑞雪兆丰年，欢迎平安回家过年',
        '窗内炉火正暖，祝你与家人岁岁常相伴'
      ]
    }
  };

  // 2027 丁未羊年上上签（纯正吉羊雅语，简洁走心）
  const FORTUNES = [
    {
      seal: '上上签 · 泰',
      title: '三阳开泰，万事顺遂',
      body: '丁未羊年春风启序，愿你前程万里皆坦途，阖家团圆长喜乐，满电奔赴好春光。'
    },
    {
      seal: '上上签 · 喜',
      title: '喜气洋洋，吉羊纳福',
      body: '红梅报春，万灯映雪。愿新的一年好事接踵而至，每次出发皆有惊喜与温暖同行。'
    },
    {
      seal: '上上签 · 旺',
      title: '扬眉吐气，岁岁安康',
      body: '旧岁霜雪尽消融，新春锦绣正铺陈。祝你事业步步高升，生活自在从容，财运长虹。'
    },
    {
      seal: '上上签 · 瑞',
      title: '瑞羊献瑞，山海皆平',
      body: '火树银花照彻归途，极越相伴平安每一程。愿所念皆所得，所行皆风景。'
    }
  ];

  // Offline Pentatonic Oriental Soundscape (Guzheng / Yangqin & Bianzhong Chime voicing)
  const TRACKS = [
    {
      title: '恭喜恭喜',
      bpm: 124,
      notes: [
        [76, 0.5], [76, 0.5], [79, 1], [76, 0.5], [74, 0.5], [72, 1],
        [74, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [69, 2],
        [72, 0.5], [72, 0.5], [74, 1], [76, 0.5], [79, 0.5], [81, 1],
        [79, 0.5], [76, 0.5], [74, 1], [72, 2],
        [81, 0.5], [81, 0.5], [84, 1], [81, 0.5], [79, 0.5], [76, 1],
        [74, 0.5], [76, 0.5], [79, 1], [76, 2],
        [72, 0.5], [74, 0.5], [76, 1], [79, 0.5], [76, 0.5], [74, 1], [72, 2], [0, 1]
      ]
    },
    {
      title: '步步高',
      bpm: 132,
      notes: [
        [79, 1], [81, 0.5], [84, 0.5], [79, 1], [76, 1],
        [74, 0.5], [76, 0.5], [79, 1], [76, 2],
        [79, 1], [81, 0.5], [84, 0.5], [86, 1], [84, 1],
        [81, 0.5], [79, 0.5], [76, 1], [79, 2],
        [84, 0.5], [86, 0.5], [88, 1], [86, 0.5], [84, 0.5], [81, 1],
        [79, 0.5], [81, 0.5], [84, 1], [79, 2], [0, 1]
      ]
    },
    {
      title: '春节序曲',
      bpm: 136,
      notes: [
        [79, 0.5], [81, 0.5], [79, 0.5], [76, 0.5], [79, 1], [84, 1],
        [81, 0.5], [84, 0.5], [81, 0.5], [79, 0.5], [76, 2],
        [74, 0.5], [76, 0.5], [79, 1], [76, 0.5], [74, 0.5], [72, 1],
        [74, 0.5], [76, 0.5], [74, 1], [72, 2],
        [84, 1], [86, 0.5], [84, 0.5], [81, 1], [79, 1],
        [76, 0.5], [79, 0.5], [81, 1], [79, 2], [0, 1]
      ]
    },
    {
      title: '茉莉花',
      bpm: 94,
      notes: [
        [76, 1], [76, 0.5], [79, 0.5], [81, 0.5], [84, 0.5], [84, 0.5], [81, 0.5],
        [79, 1.5], [81, 0.5], [79, 2],
        [76, 1], [76, 0.5], [79, 0.5], [81, 0.5], [84, 0.5], [84, 0.5], [81, 0.5],
        [79, 1.5], [81, 0.5], [79, 2],
        [79, 1], [79, 1], [79, 1], [76, 0.5], [79, 0.5], [81, 1], [81, 1], [79, 2],
        [76, 1], [74, 0.5], [76, 0.5], [79, 1], [76, 0.5], [74, 0.5], [72, 1.5], [74, 0.5], [72, 2], [0, 1]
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
    petalLevel: 1, // 0: 轻雪梅, 1: 飞雪梅, 2: 锦绣盈门
    pureMode: false,
    fortuneIdx: 0,
    parallaxX: 0,
    targetParallaxX: 0,
    carFlashPulse: 0,
    beatEnergy: 0,
    eqLevels: [0.18, 0.24, 0.34, 0.24, 0.18],
    hostNowPlaying: null,
    simoTimer: null,
    pureHintTimer: null,
    nextAutoLanternAt: 2.2
  };

  // Preload all 5 bespoke 2027 Goat Spring Festival photographs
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

  // Particle pools
  const skyLanterns = [];
  const petalsAndSnow = [];
  const ironSparks = [];
  const burstSparks = [];

  function initPetalsAndSnow() {
    petalsAndSnow.length = 0;
    for (let i = 0; i < 165; i++) {
      const isPetal = i % 3 === 0;
      const isGoldLeaf = !isPetal && i % 5 === 0;
      petalsAndSnow.push({
        x: Math.random() * W,
        y: Math.random() * H,
        kind: isPetal ? 'petal' : isGoldLeaf ? 'gold' : 'snow',
        r: isPetal ? 3.2 + Math.random() * 2.6 : isGoldLeaf ? 1.4 + Math.random() * 1.4 : 1.2 + Math.random() * 1.8,
        vy: isPetal ? 22 + Math.random() * 18 : isGoldLeaf ? 14 + Math.random() * 14 : 24 + Math.random() * 22,
        vx: -14 + Math.random() * 24,
        rot: Math.random() * Math.PI * 2,
        rotSpd: (Math.random() - 0.5) * 2.2,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.9 + Math.random() * 1.4,
        alpha: isPetal ? 0.62 + Math.random() * 0.32 : isGoldLeaf ? 0.52 + Math.random() * 0.38 : 0.38 + Math.random() * 0.36
      });
    }
  }

  function spawnSkyLantern(x, y, scaleOverride = null) {
    if (skyLanterns.length > 26) skyLanterns.shift();
    const scale = scaleOverride || (0.62 + Math.random() * 0.68);
    skyLanterns.push({
      x,
      y,
      scale,
      vy: -(18 + Math.random() * 16) * scale,
      vx: (Math.random() - 0.5) * 14,
      swayPhase: Math.random() * Math.PI * 2,
      swaySpeed: 0.7 + Math.random() * 0.8,
      flickerPhase: Math.random() * Math.PI * 2,
      alpha: 0
    });
  }

  function releaseLanternFleet() {
    for (let i = 0; i < 6; i++) {
      setTimeout(() => {
        const lx = W * (0.56 + Math.random() * 0.34);
        const ly = H * (0.52 + Math.random() * 0.24);
        spawnSkyLantern(lx, ly, 0.72 + Math.random() * 0.52);
      }, i * 190);
    }
  }

  function spawnFestiveBurst(x, y, count = 42) {
    const palette = MODELS[state.model].sparkPalette;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.22;
      const spd = 45 + Math.random() * 175;
      burstSparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        gravity: 96,
        drag: 0.955,
        life: 0,
        maxLife: 0.85 + Math.random() * 0.55,
        size: 1.5 + Math.random() * 2.0,
        color: palette[i % palette.length]
      });
    }
    if (burstSparks.length > 360) burstSparks.splice(0, burstSparks.length - 360);
  }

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

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (petalsAndSnow.length === 0) initPetalsAndSnow();
  }

  // =========================================================================
  // Offline Pentatonic Guzheng / Yangqin & Courtyard Hearth Audio Engine
  // =========================================================================
  class SpringFestivalSoundscape {
    constructor() {
      this.ctx = null;
      this.playing = false;
      this.ambienceOn = false;
      this.hearthNodes = null;
      this.ambienceTimer = null;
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

    // Authentic plucked Guzheng / silk-string + warm bronze chime timbre
    playPluck(midi, durationSec = 0.65, gainPeak = 0.095) {
      const ac = this.ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const freq = this.midiToFreq(midi);

      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(gainPeak, now + 0.008);
      master.gain.exponentialRampToValueAtTime(gainPeak * 0.32, now + 0.14);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.85);
      master.connect(ac.destination);

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(freq * 6.5, now);
      lp.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 0.45);
      lp.connect(master);

      const osc1 = ac.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(lp);

      const osc2 = ac.createOscillator();
      const g2 = ac.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 2.002, now);
      g2.gain.setValueAtTime(0.28, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc2.connect(g2);
      g2.connect(lp);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec + 0.9);
      osc2.stop(now + 0.4);
    }

    playPentatonicArpeggio() {
      // C-D-E-G-A-C joyous pentatonic Guzheng glissando
      [72, 74, 76, 79, 81, 84].forEach((n, idx) => {
        setTimeout(() => this.playPluck(n, 0.55, 0.072), idx * 48);
      });
    }

    playDistantCracker() {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const bursts = 2 + Math.floor(Math.random() * 3);
      for (let b = 0; b < bursts; b++) {
        setTimeout(() => {
          if (!this.ctx || this.ctx.state !== 'running') return;
          const now = this.ctx.currentTime;
          const len = Math.floor(this.ctx.sampleRate * 0.08);
          const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
          const d = buf.getChannelData(0);
          for (let i = 0; i < len; i++) {
            d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.22));
          }
          const src = this.ctx.createBufferSource();
          src.buffer = buf;
          const bp = this.ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 900 + Math.random() * 1400;
          const g = this.ctx.createGain();
          g.gain.value = 0.025 + Math.random() * 0.025;
          src.connect(bp);
          bp.connect(g);
          g.connect(this.ctx.destination);
          src.start(now);
        }, b * (65 + Math.random() * 75));
      }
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
      const durMs = Math.max(115, beats * beatMs);

      if (midi > 0) {
        this.playPluck(midi, (durMs / 1000) * 1.15, 0.095);
        if (this.noteIdx % 4 === 0) {
          this.playPluck(midi - 12, (durMs / 1000) * 1.65, 0.044);
        }
        state.beatEnergy = 1.0;
        const idx = Math.max(0, Math.min(4, Math.floor((midi - 68) / 4)));
        state.eqLevels[idx] = 1.0;
        state.eqLevels[(idx + 1) % 5] = Math.max(state.eqLevels[(idx + 1) % 5], 0.72);
      }

      this.noteIdx = (this.noteIdx + 1) % track.notes.length;
      this.timer = setTimeout(() => this.scheduleNext(), durMs);
    }

    toggleAmbience() {
      if (this.ambienceOn) this.stopAmbience();
      else this.startAmbience();
    }

    startAmbience() {
      const ac = this.ensureCtx();
      if (!ac || this.ambienceOn) return;
      this.ambienceOn = true;

      // Cozy warm courtyard hearth undertone
      const bufSize = ac.sampleRate * 3;
      const buffer = ac.createBuffer(1, bufSize, ac.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.024 * white) / 1.024;
        lastOut = data[i];
        data[i] *= 2.2;
      }
      const src = ac.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 300;

      const gain = ac.createGain();
      gain.gain.value = 0.075;

      src.connect(lp);
      lp.connect(gain);
      gain.connect(ac.destination);
      src.start();
      this.hearthNodes = { src, gain };

      const loop = () => {
        if (!this.ambienceOn) return;
        this.playDistantCracker();
        this.ambienceTimer = setTimeout(loop, 2200 + Math.random() * 3400);
      };
      loop();
      ambienceBtn.classList.add('active');
      syncMusicUi();
    }

    stopAmbience() {
      this.ambienceOn = false;
      if (this.ambienceTimer !== null) {
        clearTimeout(this.ambienceTimer);
        this.ambienceTimer = null;
      }
      if (this.hearthNodes) {
        try { this.hearthNodes.src.stop(); } catch { /* ignore */ }
        this.hearthNodes = null;
      }
      ambienceBtn.classList.remove('active');
      syncMusicUi();
    }
  }

  const audio = new SpringFestivalSoundscape();

  function syncMusicUi() {
    const track = TRACKS[audio.trackIdx];
    const isPlaying = audio.playing || Boolean(state.hostNowPlaying?.playing);
    musicPillEl.classList.toggle('playing', isPlaying);
    musicPlayIcon.innerHTML = audio.playing
      ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
      : '<polygon points="8,5 19,12 8,19" />';

    if (audio.playing) {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = audio.ambienceOn ? '古筝雅集 · 守岁暖音' : '新春古筝雅集';
    } else if (state.hostNowPlaying && state.hostNowPlaying.title) {
      musicTitleEl.textContent = state.hostNowPlaying.title;
      musicSubEl.textContent = state.hostNowPlaying.artist || '手机媒体同步';
    } else {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = audio.ambienceOn ? '守岁暖音中' : '新春古筝雅集';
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

    // 2027 丁未羊年正月初一 = 2027-02-06
    const cny2027 = new Date(2027, 1, 6, 0, 0, 0);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((cny2027.getTime() - todayStart.getTime()) / 86400000);

    const lunarDayLabels = ['初一', '初二', '初三', '初四', '初五', '初六', '初七', '初八', '初九', '初十', '十一', '十二', '十三', '十四', '元宵'];
    if (diffDays > 1) {
      holidayPillEl.textContent = `距丁未羊年春节 ${diffDays} 天`;
    } else if (diffDays === 1) {
      holidayPillEl.textContent = '除夕守岁 · 丁未迎春';
    } else if (diffDays <= 0 && diffDays >= -14) {
      const idx = -diffDays;
      holidayPillEl.textContent = idx === 14 ? '丁未羊年 · 元宵佳节' : `丁未羊年 · 正月${lunarDayLabels[idx]}`;
    } else {
      holidayPillEl.textContent = '丁未羊年 · 三阳开泰';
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

  // =========================================================================
  // 60fps Optical, Lantern, Iron-Flower & Plum-Blossom Rendering Pipeline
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
      ctx.fillStyle = spec.isLight ? '#eceff2' : '#120709';
      ctx.fillRect(0, 0, W, H);
    }

    const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.38, W * 0.5, H * 0.52, Math.max(W, H) * 0.80);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, spec.isLight ? 'rgba(28, 25, 23, 0.08)' : 'rgba(10, 3, 5, 0.36)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  function drawSceneUniqueAtmosphere(dt, t, spec) {
    ctx.save();
    ctx.globalAlpha = state.fade;

    // 1. Warm breathing silk lantern halos
    if (spec.lanterns && !spec.isLight) {
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < spec.lanterns.length; i++) {
        const ln = spec.lanterns[i];
        const lp = imageToScreen(ln.u, ln.v);
        const flicker = 0.80 + 0.14 * Math.sin(t * 3.1 + i * 2.1) + 0.06 * Math.sin(t * 7.8 + i) + state.beatEnergy * 0.16;
        const rad = ln.r * flicker;
        const g = ctx.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, rad);
        g.addColorStop(0, 'rgba(255, 214, 120, 0.30)');
        g.addColorStop(0.45, 'rgba(239, 68, 68, 0.14)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, rad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Song-dynasty courtyard villa hearth flicker on 01 Lunar
    if (spec.sceneFx === 'courtyard_hearth' && spec.hearthWindow) {
      const flicker = 0.76 + 0.14 * Math.sin(t * 6.8) + 0.10 * Math.sin(t * 12.4 + 1.1);
      const hp = imageToScreen(spec.hearthWindow.u, spec.hearthWindow.v);
      ctx.globalCompositeOperation = 'screen';
      const fg = ctx.createRadialGradient(hp.x, hp.y, 12, hp.x, hp.y, bgDrawRect.w * 0.24);
      fg.addColorStop(0, `rgba(255, 178, 72, ${(0.20 * flicker).toFixed(3)})`);
      fg.addColorStop(0.5, `rgba(239, 108, 42, ${(0.08 * flicker).toFixed(3)})`);
      fg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, bgDrawRect.w * 0.24, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Living Molten Iron Flower (非遗打铁花) cascading golden embers on ROBO X
    if (spec.sceneFx === 'iron_flower' && spec.ironFlowerOrigin) {
      const origin = imageToScreen(spec.ironFlowerOrigin.u, spec.ironFlowerOrigin.v);
      const spawnCount = state.lightShow ? 3 : 1;
      for (let s = 0; s < spawnCount; s++) {
        const ang = -Math.PI * (0.12 + Math.random() * 0.76);
        const spd = 85 + Math.random() * 210;
        ironSparks.push({
          x: origin.x + (Math.random() - 0.5) * 18,
          y: origin.y + (Math.random() - 0.5) * 10,
          px: origin.x,
          py: origin.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.75,
          size: 1.2 + Math.random() * 1.6
        });
      }
      if (ironSparks.length > 220) ironSparks.splice(0, ironSparks.length - 220);

      ctx.globalCompositeOperation = 'screen';
      for (let i = ironSparks.length - 1; i >= 0; i--) {
        const sp = ironSparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          ironSparks.splice(i, 1);
          continue;
        }
        sp.px = sp.x;
        sp.py = sp.y;
        sp.vy += 170 * dt;
        sp.vx *= Math.pow(0.985, dt * 60);
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        const alpha = (1 - sp.life / sp.maxLife) * 0.85;
        ctx.strokeStyle = sp.life < sp.maxLife * 0.4
          ? `rgba(255, 250, 210, ${alpha.toFixed(3)})`
          : `rgba(249, 115, 22, ${(alpha * 0.85).toFixed(3)})`;
        ctx.lineWidth = sp.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.px, sp.py);
        ctx.lineTo(sp.x, sp.y);
        ctx.stroke();
      }

      // ROBO X cyan intake pulse
      if (spec.cyanIntake) {
        const cp = imageToScreen(spec.cyanIntake.u, spec.cyanIntake.v);
        const cpPulse = 0.60 + 0.40 * Math.sin(t * 3.4) + state.beatEnergy * 0.3;
        const cg = ctx.createRadialGradient(cp.x, cp.y, 1, cp.x, cp.y, 24 * cpPulse);
        cg.addColorStop(0, `rgba(125, 249, 255, ${Math.min(0.75, 0.50 * cpPulse).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, 24 * cpPulse, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 4. Interactive golden pulse beacon on each scene's Year of the Goat sculpture
    if (!state.pureMode && spec.focalCenter) {
      const fc = imageToScreen(spec.focalCenter.u, spec.focalCenter.v);
      const ringPhase = (t * 0.50) % 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = spec.isLight
        ? `rgba(190, 18, 60, ${((1 - ringPhase) * 0.44).toFixed(3)})`
        : `rgba(253, 224, 71, ${((1 - ringPhase) * 0.52).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(fc.x, fc.y, 10 + ringPhase * 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = spec.isLight ? 'rgba(190, 18, 60, 0.82)' : 'rgba(254, 240, 138, 0.90)';
      ctx.beginPath();
      ctx.arc(fc.x, fc.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawOpticalHeadlightsAndDrl(t, spec) {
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

    if (spec.drl && spec.drl.length === 3 && (state.lightShow || state.carFlashPulse > 0.05)) {
      const p0 = imageToScreen(spec.drl[0].u, spec.drl[0].v);
      const p1 = imageToScreen(spec.drl[1].u, spec.drl[1].v);
      const p2 = imageToScreen(spec.drl[2].u, spec.drl[2].v);
      const sweep = (Math.sin(t * 2.2) + 1) * 0.5;
      const drlAlpha = (spec.isLight ? 0.40 : 0.78) * Math.min(1.2, clampedI);

      const drlGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
      drlGrad.addColorStop(0, `rgba(${tr},${tg},${tb},${(drlAlpha * 0.28).toFixed(3)})`);
      drlGrad.addColorStop(Math.max(0.06, sweep - 0.16), `rgba(255,255,255,${(drlAlpha * 0.55).toFixed(3)})`);
      drlGrad.addColorStop(Math.max(0.08, Math.min(0.92, sweep)), `rgba(255,255,255,${Math.min(1, drlAlpha * 1.2).toFixed(3)})`);
      drlGrad.addColorStop(Math.min(0.94, sweep + 0.16), `rgba(${tr},${tg},${tb},${(drlAlpha * 0.55).toFixed(3)})`);
      drlGrad.addColorStop(1, `rgba(${tr},${tg},${tb},${(drlAlpha * 0.28).toFixed(3)})`);

      ctx.strokeStyle = drlGrad;
      ctx.lineWidth = 7.5;
      ctx.lineCap = 'round';
      ctx.globalAlpha = state.fade * 0.34;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      ctx.stroke();

      ctx.lineWidth = 2.4;
      ctx.globalAlpha = state.fade * 0.92;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
      ctx.stroke();
      ctx.globalAlpha = state.fade;
    }

    if (spec.emblem && (state.lightShow || state.carFlashPulse > 0.05)) {
      const ep = imageToScreen(spec.emblem.u, spec.emblem.v);
      const er = 10 + clampedI * 8;
      const eg = ctx.createRadialGradient(ep.x, ep.y, 1, ep.x, ep.y, er);
      eg.addColorStop(0, `rgba(255,255,255,${Math.min(0.85, 0.35 * clampedI).toFixed(3)})`);
      eg.addColorStop(0.5, `rgba(${tr},${tg},${tb},${Math.min(0.5, 0.24 * clampedI).toFixed(3)})`);
      eg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.arc(ep.x, ep.y, er, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < spec.headlights.length; i++) {
      const hl = spec.headlights[i];
      const pt = imageToScreen(hl.u, hl.v);
      const beamLen = bgDrawRect.w * hl.len * (0.88 + clampedI * 0.18);
      const endX = pt.x + hl.dirX * beamLen;
      const endY = pt.y + hl.dirY * beamLen;
      const spreadPx = beamLen * 0.28;

      const coneAlpha = (spec.isLight ? 0.07 : 0.22) * Math.min(1.2, clampedI);
      const cone = ctx.createLinearGradient(pt.x, pt.y, endX, endY);
      cone.addColorStop(0, `rgba(${br},${bg},${bb},${coneAlpha.toFixed(3)})`);
      cone.addColorStop(0.45, `rgba(${tr},${tg},${tb},${(coneAlpha * 0.38).toFixed(3)})`);
      cone.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(endX - hl.dirY * spreadPx, endY + hl.dirX * spreadPx * 0.48);
      ctx.lineTo(endX + hl.dirY * spreadPx * 0.34, endY - hl.dirX * spreadPx * 0.32);
      ctx.closePath();
      ctx.fill();

      const glintR = 13 + clampedI * 16;
      const glint = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, glintR);
      glint.addColorStop(0, `rgba(255,255,255,${Math.min(0.92, 0.52 * clampedI).toFixed(3)})`);
      glint.addColorStop(0.35, `rgba(${tr},${tg},${tb},${Math.min(0.65, 0.28 * clampedI).toFixed(3)})`);
      glint.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glint;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, glintR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawSkyLanternsAndPetals(dt, t, spec) {
    // Gentle auto-release of silk Kongming lanterns on night scenes
    if (spec.autoLanterns && t > state.nextAutoLanternAt) {
      spawnSkyLantern(W * (0.58 + Math.random() * 0.32), H * 0.72, 0.58 + Math.random() * 0.48);
      state.nextAutoLanternAt = t + (state.model === '01' ? 4.2 : 6.8) + Math.random() * 2.5;
    }

    // 1. Rising Silk Kongming Sky Lanterns
    for (let i = skyLanterns.length - 1; i >= 0; i--) {
      const ln = skyLanterns[i];
      ln.y += ln.vy * dt;
      ln.x += (ln.vx + Math.sin(t * ln.swaySpeed + ln.swayPhase) * 14) * dt;
      ln.alpha = Math.min(1, ln.alpha + dt * 1.4);
      if (ln.y < -60) {
        skyLanterns.splice(i, 1);
        continue;
      }

      const fl = 0.86 + 0.14 * Math.sin(t * 6.5 + ln.flickerPhase);
      const w = 15 * ln.scale;
      const h = 21 * ln.scale;

      ctx.save();
      ctx.translate(ln.x, ln.y);
      ctx.rotate(Math.sin(t * ln.swaySpeed + ln.swayPhase) * 0.07);
      ctx.globalAlpha = ln.alpha * (spec.isLight ? 0.76 : 0.94);

      // Soft warm ambient halo
      if (!spec.isLight) {
        ctx.globalCompositeOperation = 'screen';
        const halo = ctx.createRadialGradient(0, 2, 2, 0, 2, w * 3.2 * fl);
        halo.addColorStop(0, 'rgba(255, 224, 130, 0.40)');
        halo.addColorStop(0.5, 'rgba(234, 88, 12, 0.15)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 2, w * 3.2 * fl, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }

      // Silk lantern body (warm amber bottom -> vermilion top)
      const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      bodyGrad.addColorStop(0, '#dc2626');
      bodyGrad.addColorStop(0.55, '#f97316');
      bodyGrad.addColorStop(1, '#fef08a');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.44, -h * 0.5);
      ctx.quadraticCurveTo(0, -h * 0.62, w * 0.44, -h * 0.5);
      ctx.quadraticCurveTo(w * 0.62, -h * 0.06, w * 0.36, h * 0.5);
      ctx.lineTo(-w * 0.36, h * 0.5);
      ctx.quadraticCurveTo(-w * 0.62, -h * 0.06, -w * 0.44, -h * 0.5);
      ctx.closePath();
      ctx.fill();

      // Inner warm flame dot
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(0, h * 0.32, 2.6 * ln.scale * fl, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    // 2. Crimson Plum Blossom Petals + Spring Snowflakes + Gold-Leaf Shimmer
    const limits = [52, 110, 165];
    const limit = limits[state.petalLevel] || 110;
    const speedMult = state.petalLevel === 2 ? 1.38 : state.petalLevel === 0 ? 0.76 : 1.0;

    for (let i = 0; i < limit; i++) {
      const p = petalsAndSnow[i];
      p.y += p.vy * speedMult * dt;
      p.x += (p.vx + Math.sin(t * p.swaySpeed + p.swayPhase) * 18) * dt;
      p.rot += p.rotSpd * dt;

      if (p.y > H + 16) {
        p.y = -16;
        p.x = Math.random() * W;
      }
      if (p.x < -18) p.x = W + 14;
      if (p.x > W + 18) p.x = -14;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha * (spec.isLight && p.kind === 'snow' ? 0.72 : 0.92);

      if (p.kind === 'petal') {
        // Refined elliptical crimson winter plum petal
        const grad = ctx.createLinearGradient(-p.r, 0, p.r, 0);
        grad.addColorStop(0, '#fb7185');
        grad.addColorStop(1, '#be123c');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.1, p.r * 0.64, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'gold') {
        const tw = 0.55 + 0.45 * Math.sin(t * 5 + p.swayPhase);
        ctx.globalAlpha *= tw;
        ctx.fillStyle = spec.isLight ? '#d97706' : '#fde047';
        ctx.fillRect(-p.r * 0.7, -p.r * 0.7, p.r * 1.4, p.r * 1.4);
      } else {
        ctx.fillStyle = spec.isLight ? 'rgba(255,255,255,0.96)' : 'rgba(255,250,245,0.86)';
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 3. Celebratory Gold & Crimson Burst Sparks
    ctx.save();
    ctx.globalCompositeOperation = spec.isLight ? 'source-over' : 'screen';
    for (let i = burstSparks.length - 1; i >= 0; i--) {
      const p = burstSparks[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        burstSparks.splice(i, 1);
        continue;
      }
      p.px = p.x;
      p.py = p.y;
      const dragStep = Math.pow(p.drag, dt * 60);
      p.vx *= dragStep;
      p.vy = p.vy * dragStep + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(0.8, p.size * alpha);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const t = now / 1000;
    const spec = MODELS[state.model];

    state.parallaxX += (state.targetParallaxX - state.parallaxX) * 0.08;
    state.carFlashPulse = Math.max(0, state.carFlashPulse - dt * 1.45);
    state.beatEnergy = Math.max(0, state.beatEnergy - dt * 2.4);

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
    drawOpticalHeadlightsAndDrl(t, spec);
    drawSkyLanternsAndPetals(dt, t, spec);

    requestAnimationFrame(frame);
  }

  // =========================================================================
  // Controls, Gestures & Five-Model Switching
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
    state.carFlashPulse = 0.85;

    const spec = MODELS[key];
    applyBodyMood(spec.mood);
    modelButtons.forEach((b) => b.classList.toggle('active', b.dataset.model === key));
    updateClock();
    if (!silent) showSimo(spec.simoLines[0], 3400);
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
      showSimo('展厅自动轮播已开启 · 丁未羊年五车巡展');
      state.slideshowTimer = setInterval(() => {
        const nextIdx = (MODEL_KEYS.indexOf(state.model) + 1) % MODEL_KEYS.length;
        selectModel(MODEL_KEYS[nextIdx], true);
      }, 15000);
    } else {
      showSimo('已暂停展厅轮播');
    }
  }

  function openFortuneCard() {
    const spec = MODELS[state.model];
    const f = FORTUNES[state.fortuneIdx % FORTUNES.length];
    wishSealEl.textContent = f.seal;
    wishKickerEl.textContent = spec.kicker;
    wishTitleEl.textContent = f.title;
    wishBodyEl.textContent = f.body;
    wishModalEl.classList.add('open');
  }

  function closeFortuneCard() {
    wishModalEl.classList.remove('open');
  }

  function togglePureMode(force) {
    state.pureMode = typeof force === 'boolean' ? force : !state.pureMode;
    document.body.classList.toggle('pure-mode', state.pureMode);
    btnPure.classList.toggle('active', state.pureMode);
    if (state.pureMode) {
      closeFortuneCard();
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
      state.carFlashPulse = 1.25;
      audio.playPentatonicArpeggio();
      const fc = imageToScreen(MODELS[state.model].focalCenter.u, MODELS[state.model].focalCenter.v);
      spawnFestiveBurst(fc.x, fc.y - 30, 38);
      showSimo(`${MODELS[state.model].name} 新春迎宾灯语秀已点亮`);
    } else {
      showSimo('灯语秀已切为静谧常亮');
    }
  });

  btnLanterns.addEventListener('click', () => {
    audio.playPentatonicArpeggio();
    releaseLanternFleet();
    showSimo('孔明祈福灯缓缓升空，愿岁岁平安顺遂');
  });

  btnSlideshow.addEventListener('click', toggleSlideshow);

  const petalLabels = ['轻雪梅', '飞雪梅', '锦绣雪'];
  btnPetals.addEventListener('click', () => {
    state.petalLevel = (state.petalLevel + 1) % 3;
    btnPetals.textContent = petalLabels[state.petalLevel];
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

  ambienceBtn.addEventListener('click', () => {
    audio.toggleAmbience();
    showSimo(audio.ambienceOn ? '守岁暖音已开启' : '守岁暖音已关闭');
  });

  wishShuffleBtn.addEventListener('click', () => {
    state.fortuneIdx = (state.fortuneIdx + 1) % FORTUNES.length;
    openFortuneCard();
    audio.playPluck(84, 0.55, 0.085);
  });

  wishLanternBtn.addEventListener('click', () => {
    closeFortuneCard();
    audio.playPentatonicArpeggio();
    releaseLanternFleet();
    showSimo('祈福孔明灯已放飞，丁未羊年万事胜意', 4000);
  });

  wishShowBtn.addEventListener('click', () => {
    closeFortuneCard();
    state.lightShow = true;
    btnLightShow.classList.add('active');
    state.carFlashPulse = 1.25;
    audio.playPentatonicArpeggio();
    if (!audio.playing) audio.startMusic();
    releaseLanternFleet();
    showSimo('新春全车灯语秀与古筝雅集已开启');
  });

  wishCloseBtn.addEventListener('click', closeFortuneCard);
  wishModalEl.addEventListener('click', (e) => {
    if (e.target === wishModalEl) closeFortuneCard();
  });

  // Pointer gestures
  let dragging = false;
  let downX = 0;
  let downY = 0;
  let downTime = 0;

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    downX = e.clientX;
    downY = e.clientY;
    downTime = performance.now();
    try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - downX;
    state.targetParallaxX = Math.max(-1, Math.min(1, dx / Math.max(240, W * 0.25)));
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    const dx = e.clientX - downX;
    const dy = e.clientY - downY;
    const dtMs = performance.now() - downTime;
    const dist = Math.hypot(dx, dy);
    state.targetParallaxX = 0;

    if (dist > 72 && Math.abs(dx) > Math.abs(dy) * 1.35 && dtMs < 700) {
      stepModel(dx < 0 ? 1 : -1);
      return;
    }

    if (dist < 18 && dtMs < 460) {
      if (state.pureMode) {
        togglePureMode(false);
        return;
      }

      const spec = MODELS[state.model];
      const u = (e.clientX - bgDrawRect.x) / Math.max(1, bgDrawRect.w);
      const v = (e.clientY - bgDrawRect.y) / Math.max(1, bgDrawRect.h);

      const fc = spec.focalCenter;
      if (fc && Math.abs(u - fc.u) < fc.rU && Math.abs(v - fc.v) < fc.rV) {
        audio.playPentatonicArpeggio();
        openFortuneCard();
        return;
      }

      const cb = spec.carBox;
      if (u >= cb.u0 && u <= cb.u1 && v >= cb.v0 && v <= cb.v1) {
        state.carFlashPulse = 1.25;
        audio.playPentatonicArpeggio();
        const line = spec.simoLines[Math.floor(Math.random() * spec.simoLines.length)];
        showSimo(line, 3600);
        return;
      }

      // Tap anywhere in sky/scene -> release a glowing silk Kongming lantern + golden spark flourish
      spawnSkyLantern(e.clientX, e.clientY, 0.86 + Math.random() * 0.34);
      spawnFestiveBurst(e.clientX, e.clientY, 22);
      audio.playPluck([72, 74, 76, 79, 81, 84][Math.floor(Math.random() * 6)], 0.55, 0.068);
    }
  });

  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    state.targetParallaxX = 0;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (wishModalEl.classList.contains('open')) closeFortuneCard();
      else if (state.pureMode) togglePureMode(false);
    } else if (e.key === 'ArrowRight') {
      stepModel(1);
    } else if (e.key === 'ArrowLeft') {
      stepModel(-1);
    } else if (e.key === ' ') {
      e.preventDefault();
      audio.playPentatonicArpeggio();
      releaseLanternFleet();
    }
  });

  window.addEventListener('resize', resize);

  // Boot
  resize();
  initPetalsAndSnow();
  updateClock();
  syncMusicUi();
  setInterval(updateClock, 1000);
  pollHostNowPlaying();
  setInterval(pollHostNowPlaying, 6000);
  setTimeout(() => showSimo('Hi SIMO · 丁未羊年新春快乐，轻触金羊雕塑可抽取上上签', 4400), 700);
  requestAnimationFrame(frame);
})();
