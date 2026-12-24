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
  const btnXray = document.getElementById('btnXray');
  const btnFrost = document.getElementById('btnFrost');
  const btnSnow = document.getElementById('btnSnow');
  const btnPure = document.getElementById('btnPure');
  const pureHintEl = document.getElementById('pureHint');
  const carButtons = Array.from(document.querySelectorAll('[data-car]'));
  const themeButtons = Array.from(document.querySelectorAll('[data-theme]'));

  // Wish card modal refs
  const wishModalEl = document.getElementById('wishModal');
  const wishTitleEl = document.getElementById('wishTitle');
  const wishBodyEl = document.getElementById('wishBody');
  const wishShuffleBtn = document.getElementById('wishShuffleBtn');
  const wishShowBtn = document.getElementById('wishShowBtn');
  const wishCloseBtn = document.getElementById('wishCloseBtn');

  // 3 cinema-grade photorealistic winter showcase scenes with calibrated image-space anchors
  const SCENES = {
    violet: {
      name: '极夜紫金',
      isLight: false,
      bgSrc: './assets/bg_violet_night.webp',
      cropBiasY: 0.22, // preserves full tree crown + gift boxes on 21:9 (2032x960)
      treeTip: { u: 0.785, v: 0.105 },
      treeRect: { u0: 0.66, v0: 0.10, u1: 0.91, v1: 0.73 },
      giftCenter: { u: 0.790, v: 0.760, rU: 0.125, rV: 0.085 },
      carAnchor: { u: 0.365, v: 0.760 },
      envTint: 'rgba(16, 22, 56, 0.27)',
      rimWarm: 'rgba(255, 198, 110, 0.30)',
      underglowA: 'rgba(139, 92, 246, 0.34)',
      underglowB: 'rgba(251, 191, 36, 0.18)',
      beamRgb: [246, 242, 255],
      beamTintRgb: [192, 132, 252],
      snowColor: 'rgba(244, 248, 255, 0.92)',
      sparkleColors: ['#fde68a', '#fbbf24', '#c084fc', '#f43f5e', '#ffffff']
    },
    aurora: {
      name: '极光圣诞',
      isLight: false,
      bgSrc: './assets/bg_aurora_emerald.webp',
      cropBiasY: 0.08,
      treeTip: { u: 0.771, v: 0.095 },
      treeRect: { u0: 0.64, v0: 0.09, u1: 0.91, v1: 0.72 },
      giftCenter: { u: 0.785, v: 0.765, rU: 0.12, rV: 0.085 },
      carAnchor: { u: 0.365, v: 0.755 },
      envTint: 'rgba(10, 44, 48, 0.22)',
      rimWarm: 'rgba(255, 204, 122, 0.30)',
      underglowA: 'rgba(16, 185, 129, 0.32)',
      underglowB: 'rgba(251, 191, 36, 0.20)',
      beamRgb: [238, 255, 250],
      beamTintRgb: [52, 211, 153],
      snowColor: 'rgba(236, 253, 245, 0.92)',
      sparkleColors: ['#fde047', '#34d399', '#f43f5e', '#e0f2fe', '#ffffff']
    },
    frost: {
      name: '冰透雪境',
      isLight: true,
      bgSrc: './assets/bg_alpine_frost.webp',
      cropBiasY: 0.08, // keeps high sunlit spruce crown unclipped on 21:9
      treeTip: { u: 0.778, v: 0.062 },
      treeRect: { u0: 0.65, v0: 0.06, u1: 0.91, v1: 0.71 },
      giftCenter: { u: 0.790, v: 0.755, rU: 0.115, rV: 0.085 },
      carAnchor: { u: 0.365, v: 0.735 },
      envTint: 'rgba(206, 224, 248, 0.08)',
      rimWarm: 'rgba(255, 226, 178, 0.20)',
      underglowA: 'rgba(107, 33, 217, 0.14)',
      underglowB: 'rgba(200, 30, 58, 0.10)',
      beamRgb: [255, 250, 232],
      beamTintRgb: [251, 191, 36],
      snowColor: 'rgba(255, 255, 255, 0.96)',
      sparkleColors: ['#e11d48', '#d97706', '#7c3aed', '#0284c7', '#fbbf24']
    }
  };

  // Official Jiyue vehicle specs with calibrated headlight & DRL coordinates
  const CAR_SPECS = {
    '07': {
      name: '极越 07',
      src: './assets/jiyue_07.webp',
      xraySrc: './assets/xray_07.webp',
      headlights: [
        { x: 0.202, y: 0.708, dirX: -0.92, dirY: 0.33, spread: 0.34 },
        { x: 0.092, y: 0.556, dirX: -0.96, dirY: 0.24, spread: 0.28 }
      ],
      drl: [
        { x: 0.088, y: 0.548 },
        { x: 0.132, y: 0.652 },
        { x: 0.208, y: 0.704 }
      ],
      wheelFront: { x: 0.278, y: 0.855 },
      wheelRear: { x: 0.812, y: 0.755 },
      scaleW: 0.44
    },
    '01': {
      name: '极越 01',
      src: './assets/jiyue_01.webp',
      xraySrc: null,
      headlights: [
        { x: 0.280, y: 0.588, dirX: -0.94, dirY: 0.21, spread: 0.32 },
        { x: 0.108, y: 0.554, dirX: -0.97, dirY: 0.15, spread: 0.26 }
      ],
      drl: [
        { x: 0.106, y: 0.542 },
        { x: 0.186, y: 0.562 },
        { x: 0.292, y: 0.570 }
      ],
      wheelFront: { x: 0.345, y: 0.780 },
      wheelRear: { x: 0.855, y: 0.725 },
      scaleW: 0.42
    }
  };

  // Curated Jiyue holiday wishes for the interactive gift card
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
      title: '瑞雪兆丰年，驭光向未来',
      body: '愿你此刻听见的每一段旋律都轻盈温柔，驶过的每一程风景都自在从容。'
    }
  ];

  // Offline polyphonic Celesta Music Box melodies (MIDI notes, 0 = rest)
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
    }
  ];

  // Runtime state
  const state = {
    car: '07',
    theme: 'violet',
    prevTheme: null,
    themeFade: 1,
    lightShow: true,
    xray: false,
    xrayAlpha: 0,
    frostActive: false,
    snowLevel: 1, // 0 = 轻雪, 1 = 瑞雪, 2 = 漫雪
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
    pureHintTimer: null
  };

  // Preload all scene backdrops and official Jiyue studio renders
  const images = {};
  function loadImage(key, src) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    images[key] = img;
  }
  loadImage('bg_violet', SCENES.violet.bgSrc);
  loadImage('bg_aurora', SCENES.aurora.bgSrc);
  loadImage('bg_frost', SCENES.frost.bgSrc);
  loadImage('car_07', CAR_SPECS['07'].src);
  loadImage('car_01', CAR_SPECS['01'].src);
  loadImage('xray_07', CAR_SPECS['07'].xraySrc);

  // Offscreen buffers for environmental car tinting & alpha-masked ice reflection
  const carCompCanvas = document.createElement('canvas');
  const carCompCtx = carCompCanvas.getContext('2d');
  const reflCanvas = document.createElement('canvas');
  const reflCtx = reflCanvas.getContext('2d');

  // Viewport & active world-to-screen mapping
  let W = 1280;
  let H = 720;
  let DPR = 1;
  let bgDrawRect = { x: 0, y: 0, w: 1280, h: 720 };
  let carScreenRect = { x: 0, y: 0, w: 0, h: 0 };
  let activeBeamPolys = [];

  // Particle pools
  const snowFlakes = [];
  const sparkles = [];
  const treeTwinkles = [];

  function initTreeTwinkles() {
    treeTwinkles.length = 0;
    for (let i = 0; i < 32; i++) {
      const f = (i + 0.4) / 32; // 0 top .. 1 base
      const halfSpread = 0.015 + f * 0.105;
      treeTwinkles.push({
        f,
        du: (Math.random() * 2 - 1) * halfSpread,
        phase: Math.random() * Math.PI * 2,
        speed: 1.8 + Math.random() * 2.8,
        r: 2.2 + Math.random() * 2.8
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
        r: layer === 0 ? 1.0 + Math.random() * 0.9 : layer === 1 ? 1.9 + Math.random() * 1.4 : 4.5 + Math.random() * 4.5,
        vy: layer === 0 ? 16 + Math.random() * 15 : layer === 1 ? 34 + Math.random() * 22 : 54 + Math.random() * 34,
        vx: -12 + Math.random() * 24,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.7 + Math.random() * 1.4,
        alpha: layer === 0 ? 0.30 + Math.random() * 0.22 : layer === 1 ? 0.58 + Math.random() * 0.28 : 0.18 + Math.random() * 0.20,
        rot: Math.random() * Math.PI
      });
    }
  }

  function spawnSparkles(x, y, count = 28, paletteOverride = null) {
    const colors = paletteOverride || SCENES[state.theme].sparkleColors;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.38;
      const spd = 48 + Math.random() * 210;
      sparkles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 1.6 + Math.random() * 2.8,
        life: 0,
        maxLife: 0.7 + Math.random() * 0.7,
        color: colors[i % colors.length]
      });
    }
  }

  function spawnTreeCascade(scene) {
    const tip = imageToScreen(scene.treeTip.u, scene.treeTip.v);
    const base = imageToScreen(scene.giftCenter.u, scene.treeRect.v1);
    for (let i = 0; i < 36; i++) {
      const f = i / 36;
      const spiral = f * Math.PI * 6;
      const spread = (1 - f) * (bgDrawRect.w * 0.085);
      const sx = base.x + (tip.x - base.x) * f + Math.sin(spiral) * spread;
      const sy = base.y + (tip.y - base.y) * f;
      sparkles.push({
        x: sx,
        y: sy,
        vx: Math.cos(spiral) * 32,
        vy: -30 - Math.random() * 45,
        size: 2.0 + Math.random() * 2.2,
        life: -f * 0.45, // staggered upward ignition
        maxLife: 0.85,
        color: i % 3 === 0 ? '#fde68a' : i % 3 === 1 ? '#ffffff' : '#c084fc'
      });
    }
  }

  // Compute smart cover rect for a 16:9 backdrop with parallax overscan & vertical framing bias
  function computeBgRect(img, cropBiasY) {
    const overscan = 1.05; // 5% horizontal headroom for smooth 2.5D parallax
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
    const maxShiftX = (drawW - W) * 0.45;
    const x = (W - drawW) * 0.5 + state.parallaxX * maxShiftX;
    const y = (H - drawH) * cropBiasY;
    return { x, y, w: drawW, h: drawH };
  }

  function imageToScreen(u, v) {
    return {
      x: bgDrawRect.x + u * bgDrawRect.w,
      y: bgDrawRect.y + v * bgDrawRect.h
    };
  }

  // Interactive Frost Condensation Canvas (finger-wipeable ice veil)
  function seedFrostVeil() {
    if (!frostCtx) return;
    frostCtx.clearRect(0, 0, W, H);
    const isLight = SCENES[state.theme].isLight;

    // Soft translucent frosted glass veil, thicker near viewport borders
    const veil = frostCtx.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.16, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
    veil.addColorStop(0, isLight ? 'rgba(240, 248, 255, 0.34)' : 'rgba(204, 224, 248, 0.26)');
    veil.addColorStop(0.55, isLight ? 'rgba(226, 239, 255, 0.62)' : 'rgba(186, 214, 245, 0.48)');
    veil.addColorStop(1, isLight ? 'rgba(210, 230, 252, 0.84)' : 'rgba(165, 200, 240, 0.72)');
    frostCtx.fillStyle = veil;
    frostCtx.fillRect(0, 0, W, H);

    // Subtle crystalline frost grain around edges
    for (let i = 0; i < 420; i++) {
      const rx = Math.random() * W;
      const ry = Math.random() * H;
      const rad = 1.2 + Math.random() * 4.5;
      frostCtx.fillStyle = `rgba(255, 255, 255, ${(0.08 + Math.random() * 0.16).toFixed(2)})`;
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
  // Offline Dual Audio Engine: Celesta Music Box + Cozy Hearth Fireplace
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

    playChime(midi, durationSec = 0.65, gainPeak = 0.11) {
      const ac = this.ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const freq = this.midiToFreq(midi);

      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(gainPeak, now + 0.014);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.65);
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

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec + 0.7);
      osc2.stop(now + 0.35);
    }

    playWelcomeChord() {
      [72, 76, 79, 84].forEach((n, idx) => {
        setTimeout(() => this.playChime(n, 0.55, 0.075), idx * 58);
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
          this.playChime(midi - 12, (durMs / 1000) * 1.7, 0.042);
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

      // Warm brown-noise hearth bed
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

      // Organic soft wood crackles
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
      musicSubEl.textContent = audio.hearthOn ? '八音盒 · 炉火伴奏' : '圣诞八音盒';
    } else if (state.hostNowPlaying && state.hostNowPlaying.title) {
      musicTitleEl.textContent = state.hostNowPlaying.title;
      musicSubEl.textContent = state.hostNowPlaying.artist
        ? `${state.hostNowPlaying.artist} · 手机同步`
        : '手机媒体同步';
    } else {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = audio.hearthOn ? '炉火白噪已开启' : '圣诞八音盒';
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
    clockDateEl.textContent = `${month}月${day}日 · ${CAR_SPECS[state.car].name}`;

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
      // Standalone mode — ignore cleanly
    }
  }

  // =========================================================================
  // Cinema-Grade Optical Compositing Pipeline (60fps)
  // =========================================================================

  function drawBackdrop(dt) {
    const curScene = SCENES[state.theme];
    const curImg = images[`bg_${state.theme}`];
    bgDrawRect = computeBgRect(curImg, curScene.cropBiasY);

    if (state.themeFade < 1 && state.prevTheme) {
      state.themeFade = Math.min(1, state.themeFade + dt * 1.9);
      const prevScene = SCENES[state.prevTheme];
      const prevImg = images[`bg_${state.prevTheme}`];
      if (prevImg && prevImg.complete && prevImg.naturalWidth > 0) {
        const pr = computeBgRect(prevImg, prevScene.cropBiasY);
        ctx.drawImage(prevImg, pr.x, pr.y, pr.w, pr.h);
      }
    }

    if (curImg && curImg.complete && curImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalAlpha = state.themeFade;
      ctx.drawImage(curImg, bgDrawRect.x, bgDrawRect.y, bgDrawRect.w, bgDrawRect.h);
      ctx.restore();
    } else {
      ctx.fillStyle = curScene.isLight ? '#dce8f6' : '#080b18';
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle cinematic edge vignette (keeps HUD text effortlessly crisp)
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.36, W * 0.5, H * 0.52, Math.max(W, H) * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, curScene.isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(2, 4, 12, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  function drawLivingTreeOpticalLayer(t, scene) {
    const tip = imageToScreen(scene.treeTip.u, scene.treeTip.v);
    const treeTop = imageToScreen(scene.treeTip.u, scene.treeRect.v0);
    const treeBot = imageToScreen(scene.treeTip.u, scene.treeRect.v1);
    const treeH = treeBot.y - treeTop.y;

    // 1. Subtle animated warm micro-twinkles over the real spruce branches
    ctx.save();
    ctx.globalCompositeOperation = scene.isLight ? 'source-over' : 'screen';
    for (let i = 0; i < treeTwinkles.length; i++) {
      const tw = treeTwinkles[i];
      const waveBoost =
        state.treeWave > 0 && Math.abs(tw.f - (1 - state.treeWave)) < 0.18
          ? (1 - Math.abs(tw.f - (1 - state.treeWave)) / 0.18) * 1.4
          : 0;
      const pulse = Math.max(0, Math.sin(t * tw.speed + tw.phase));
      const alpha = Math.min(1, (pulse * pulse * 0.65 + state.beatEnergy * 0.3 + waveBoost) * (scene.isLight ? 0.55 : 0.85));
      if (alpha < 0.08) continue;

      const sx = bgDrawRect.x + (scene.treeTip.u + tw.du) * bgDrawRect.w;
      const sy = treeTop.y + tw.f * treeH;
      const rad = tw.r * (2.2 + alpha * 1.8);
      const g = ctx.createRadialGradient(sx, sy, 0.4, sx, sy, rad);
      g.addColorStop(0, `rgba(255, 252, 232, ${alpha.toFixed(3)})`);
      g.addColorStop(0.4, `rgba(251, 191, 36, ${(alpha * 0.45).toFixed(3)})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Luminous 3D-Glass Jiyue Wing Star Topper floating precisely on the real spruce crown
    const starSize = Math.max(18, Math.min(30, bgDrawRect.w * 0.0145));
    const starPulse = 0.86 + 0.16 * Math.sin(t * 2.5) + state.beatEnergy * 0.25 + state.treeWave * 0.35;

    ctx.save();
    ctx.translate(tip.x, tip.y - starSize * 0.15);

    // Anamorphic horizontal golden-violet lens flare
    const flareW = starSize * 5.2 * starPulse;
    const hFlare = ctx.createLinearGradient(-flareW, 0, flareW, 0);
    hFlare.addColorStop(0, 'rgba(255, 240, 190, 0)');
    hFlare.addColorStop(0.35, 'rgba(251, 191, 36, 0.26)');
    hFlare.addColorStop(0.5, 'rgba(255, 253, 240, 0.92)');
    hFlare.addColorStop(0.65, 'rgba(192, 132, 252, 0.26)');
    hFlare.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = hFlare;
    ctx.fillRect(-flareW, -1.6, flareW * 2, 3.2);

    // Soft radial starlight aura
    const aura = ctx.createRadialGradient(0, 0, 1, 0, 0, starSize * 2.8 * starPulse);
    aura.addColorStop(0, 'rgba(255, 252, 235, 0.96)');
    aura.addColorStop(0.28, 'rgba(251, 191, 36, 0.46)');
    aura.addColorStop(0.62, scene.isLight ? 'rgba(107, 33, 217, 0.12)' : 'rgba(168, 85, 247, 0.24)');
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, starSize * 2.8 * starPulse, 0, Math.PI * 2);
    ctx.fill();

    // Brushed-gold Jiyue V-Wing Crest
    ctx.globalCompositeOperation = 'source-over';
    const sc = (starSize * 1.45) / 600;
    ctx.scale(sc, sc);
    ctx.translate(-512, -556);

    ctx.strokeStyle = 'rgba(254, 243, 199, 0.92)';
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
    ctx.restore();

    // 3. Whisper-subtle breathing starlight cue over real gift boxes (hidden in Pure Mode)
    if (!state.pureMode) {
      const gc = imageToScreen(scene.giftCenter.u, scene.giftCenter.v);
      const ringPhase = (t * 0.55) % 1;
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = scene.isLight
        ? `rgba(200, 30, 58, ${((1 - ringPhase) * 0.42).toFixed(3)})`
        : `rgba(253, 224, 71, ${((1 - ringPhase) * 0.48).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(gc.x, gc.y, 10 + ringPhase * 26, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = scene.isLight ? 'rgba(200, 30, 58, 0.72)' : 'rgba(254, 240, 138, 0.85)';
      ctx.beginPath();
      ctx.arc(gc.x, gc.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawJiyueHeroVehicle(t, scene) {
    activeBeamPolys = [];
    const spec = CAR_SPECS[state.car];
    const img = images[`car_${state.car}`];
    if (!img || !img.complete || img.naturalWidth <= 0) return;

    const anchor = imageToScreen(scene.carAnchor.u, scene.carAnchor.v);
    const drawW = Math.min(bgDrawRect.w * spec.scaleW, H * 0.94);
    const aspect = img.naturalHeight / img.naturalWidth;
    const drawH = drawW * aspect;
    const x = anchor.x - drawW * 0.5;
    const y = anchor.y - drawH;
    carScreenRect = { x, y, w: drawW, h: drawH };

    const targetXray = state.xray && state.car === '07' ? 1 : 0;
    state.xrayAlpha += (targetXray - state.xrayAlpha) * 0.1;

    // 1. Subtle Ambient Festive Ice Reflection & Underglow (feathered elliptical glow)
    const glowPulse = state.lightShow
      ? 0.72 + 0.24 * Math.sin(t * 2.3) + state.beatEnergy * 0.25
      : 0.55;
    ctx.save();
    ctx.translate(anchor.x, anchor.y - drawH * 0.04);
    ctx.scale(1, 0.24);
    ctx.globalAlpha = Math.min(1, glowPulse + state.carFlashPulse * 0.4);
    const ugR = drawW * 0.62;
    const ug = ctx.createRadialGradient(0, 0, drawW * 0.06, 0, 0, ugR);
    ug.addColorStop(0, scene.underglowA);
    ug.addColorStop(0.45, scene.underglowB);
    ug.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ug;
    ctx.beginPath();
    ctx.arc(0, 0, ugR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Environmentally Color-Graded Vehicle Buffer (integrates naturally into night/aurora/day lighting)
    const cw = Math.max(1, Math.round(drawW));
    const ch = Math.max(1, Math.round(drawH));
    if (carCompCtx && cw > 4 && ch > 4) {
      if (carCompCanvas.width !== cw || carCompCanvas.height !== ch) {
        carCompCanvas.width = cw;
        carCompCanvas.height = ch;
      }
      carCompCtx.clearRect(0, 0, cw, ch);
      carCompCtx.drawImage(img, 0, 0, cw, ch);

      // Apply skylight environmental tint & warm right-side Christmas tree bounce light strictly inside car silhouette
      carCompCtx.save();
      carCompCtx.globalCompositeOperation = 'source-atop';
      carCompCtx.fillStyle = scene.envTint;
      carCompCtx.fillRect(0, 0, cw, ch);

      const treeBounce = carCompCtx.createLinearGradient(cw * 0.42, 0, cw, ch * 0.6);
      treeBounce.addColorStop(0, 'rgba(0,0,0,0)');
      treeBounce.addColorStop(1, scene.rimWarm);
      carCompCtx.fillStyle = treeBounce;
      carCompCtx.fillRect(0, 0, cw, ch);
      carCompCtx.restore();
    }

    // 3. Alpha-Masked Frozen-Lake Mirror Reflection (zero rectangular cutoff)
    const rw = cw;
    const rh = Math.max(1, Math.round(ch * 0.44));
    if (reflCtx && rw > 4 && rh > 4 && 1 - state.xrayAlpha > 0.05) {
      if (reflCanvas.width !== rw || reflCanvas.height !== rh) {
        reflCanvas.width = rw;
        reflCanvas.height = rh;
      }
      reflCtx.clearRect(0, 0, rw, rh);
      reflCtx.save();
      reflCtx.translate(0, rh);
      reflCtx.scale(1, -0.44);
      reflCtx.drawImage(carCompCanvas, 0, -ch * 0.06, rw, ch);
      reflCtx.restore();

      reflCtx.globalCompositeOperation = 'destination-in';
      const fade = reflCtx.createLinearGradient(0, 0, 0, rh);
      fade.addColorStop(0, `rgba(255,255,255,${scene.isLight ? 0.22 : 0.30})`);
      fade.addColorStop(0.5, `rgba(255,255,255,${scene.isLight ? 0.06 : 0.09})`);
      fade.addColorStop(1, 'rgba(255,255,255,0)');
      reflCtx.fillStyle = fade;
      reflCtx.fillRect(0, 0, rw, rh);
      reflCtx.globalCompositeOperation = 'source-over';

      ctx.save();
      ctx.globalAlpha = 1 - state.xrayAlpha;
      ctx.drawImage(reflCanvas, x, anchor.y - drawH * 0.08, drawW, drawH * 0.44);
      ctx.restore();
    }

    // 4. Dual-Layer Photorealistic Ground & Tire-Contact Ambient Occlusion Shadow
    // 4a. Soft chassis diffuse shadow
    ctx.save();
    ctx.translate(anchor.x, anchor.y - drawH * 0.08);
    ctx.scale(1, 0.21);
    const shR = drawW * 0.47;
    const shGrad = ctx.createRadialGradient(0, 0, drawW * 0.08, 0, 0, shR);
    shGrad.addColorStop(0, scene.isLight ? 'rgba(15, 28, 52, 0.38)' : 'rgba(0, 2, 10, 0.78)');
    shGrad.addColorStop(0.58, scene.isLight ? 'rgba(15, 28, 52, 0.14)' : 'rgba(0, 2, 10, 0.32)');
    shGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4b. Tight dark tire-contact AO & angled rocker-panel shadow directly beneath front & rear wheels
    if (1 - state.xrayAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = 1 - state.xrayAlpha;
      const wfX = x + spec.wheelFront.x * drawW;
      const wfY = y + spec.wheelFront.y * drawH;
      const wrX = x + spec.wheelRear.x * drawW;
      const wrY = y + spec.wheelRear.y * drawH;
      const midX = (wfX + wrX) * 0.5;
      const midY = (wfY + wrY) * 0.5;
      const angle = Math.atan2(wrY - wfY, wrX - wfX);
      const wheelbase = Math.hypot(wrX - wfX, wrY - wfY);

      // Angled underbody shadow aligned to exact wheelbase perspective
      ctx.save();
      ctx.translate(midX, midY + drawH * 0.015);
      ctx.rotate(angle);
      ctx.scale(1, 0.16);
      const bodyAo = ctx.createRadialGradient(0, 0, wheelbase * 0.12, 0, 0, wheelbase * 0.66);
      bodyAo.addColorStop(0, scene.isLight ? 'rgba(12, 22, 42, 0.46)' : 'rgba(0, 2, 10, 0.84)');
      bodyAo.addColorStop(0.65, scene.isLight ? 'rgba(12, 22, 42, 0.16)' : 'rgba(0, 2, 10, 0.34)');
      bodyAo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bodyAo;
      ctx.beginPath();
      ctx.arc(0, 0, wheelbase * 0.66, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      [
        { wx: wfX, wy: wfY },
        { wx: wrX, wy: wrY }
      ].forEach(({ wx, wy }) => {
        ctx.save();
        ctx.translate(wx, wy + drawH * 0.018);
        ctx.scale(1, 0.24);
        const wGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, drawW * 0.14);
        wGrad.addColorStop(0, scene.isLight ? 'rgba(10, 20, 40, 0.60)' : 'rgba(0, 0, 0, 0.92)');
        wGrad.addColorStop(0.55, scene.isLight ? 'rgba(10, 20, 40, 0.20)' : 'rgba(0, 0, 0, 0.40)');
        wGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.arc(0, 0, drawW * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      ctx.restore();
    }

    // 5. Draw Environmentally Integrated Jiyue Hero Vehicle
    if (1 - state.xrayAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = 1 - state.xrayAlpha;
      ctx.drawImage(carCompCanvas, x, y, drawW, drawH);
      ctx.restore();
    }

    // 6. Clean Standalone Jiyue 07 X-Ray Energy View
    if (state.xrayAlpha > 0.01 && images.xray_07 && images.xray_07.complete && images.xray_07.naturalWidth > 0) {
      const xrAspect = images.xray_07.naturalHeight / images.xray_07.naturalWidth;
      const xrW = drawW * 1.06;
      const xrH = xrW * xrAspect;
      const xrX = anchor.x - xrW * 0.5;
      const xrY = anchor.y - xrH - drawH * 0.05;

      ctx.save();
      ctx.globalAlpha = state.xrayAlpha;
      // Subtle wheel contact shadows under X-Ray side profile
      [0.245, 0.765].forEach((ux) => {
        ctx.save();
        ctx.translate(xrX + xrW * ux, xrY + xrH * 0.93);
        ctx.scale(1, 0.22);
        const xw = ctx.createRadialGradient(0, 0, 2, 0, 0, xrW * 0.12);
        xw.addColorStop(0, scene.isLight ? 'rgba(12, 22, 42, 0.36)' : 'rgba(0, 0, 0, 0.72)');
        xw.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = xw;
        ctx.beginPath();
        ctx.arc(0, 0, xrW * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      if (!scene.isLight) {
        ctx.filter = 'invert(1) brightness(1.08) contrast(1.12)';
        ctx.globalCompositeOperation = 'screen';
      } else {
        ctx.globalCompositeOperation = 'multiply';
      }
      ctx.drawImage(images.xray_07, xrX, xrY, xrW, xrH);
      ctx.filter = 'none';

      const scanPos = (t * 0.42) % 1;
      const packLeft = xrX + xrW * 0.28;
      const packRight = xrX + xrW * 0.72;
      const packY = xrY + xrH * 0.67;
      const scanX = packLeft + scanPos * (packRight - packLeft);

      ctx.globalCompositeOperation = 'screen';
      const packBar = ctx.createLinearGradient(packLeft, packY, packRight, packY);
      packBar.addColorStop(0, 'rgba(168, 85, 247, 0.22)');
      packBar.addColorStop(Math.max(0.05, scanPos - 0.14), 'rgba(168, 85, 247, 0.36)');
      packBar.addColorStop(scanPos, 'rgba(253, 224, 71, 0.94)');
      packBar.addColorStop(Math.min(0.95, scanPos + 0.14), 'rgba(244, 63, 94, 0.44)');
      packBar.addColorStop(1, 'rgba(168, 85, 247, 0.22)');
      ctx.fillStyle = packBar;
      ctx.beginPath();
      ctx.roundRect(packLeft, packY - xrH * 0.075, packRight - packLeft, xrH * 0.14, 12);
      ctx.fill();

      const eGlow = ctx.createRadialGradient(scanX, packY, 4, scanX, packY, xrW * 0.18);
      eGlow.addColorStop(0, 'rgba(253, 224, 71, 0.80)');
      eGlow.addColorStop(0.45, 'rgba(168, 85, 247, 0.42)');
      eGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = eGlow;
      ctx.beginPath();
      ctx.ellipse(scanX, packY, xrW * 0.18, xrH * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 7. Volumetric AI Pixel Headlights + DRL Shimmer (also registers beam cones to illuminate falling snow!)
    if (1 - state.xrayAlpha > 0.05) {
      const intensity =
        (state.lightShow ? 0.82 + 0.28 * Math.sin(t * 3.0) : 0.48) +
        state.carFlashPulse * 0.95 +
        state.beatEnergy * 0.35;
      const clampedI = Math.min(1.55, intensity);
      const [br, bg, bb] = scene.beamRgb;
      const [tr, tg, tb] = scene.beamTintRgb;

      ctx.save();
      ctx.globalAlpha = 1 - state.xrayAlpha;
      ctx.globalCompositeOperation = scene.isLight ? 'source-over' : 'screen';

      for (let i = 0; i < spec.headlights.length; i++) {
        const hl = spec.headlights[i];
        const hx = x + hl.x * drawW;
        const hy = y + hl.y * drawH;
        const beamLen = drawW * (0.48 + clampedI * 0.15);
        const endX = hx + hl.dirX * beamLen;
        const endY = hy + hl.dirY * beamLen;
        const spreadPx = beamLen * hl.spread;

        const p1 = { x: endX - hl.dirY * spreadPx, y: endY + hl.dirX * spreadPx * 0.50 };
        const p2 = { x: endX + hl.dirY * spreadPx * 0.35, y: endY - hl.dirX * spreadPx * 0.30 };
        activeBeamPolys.push({ hx, hy, endX, endY, beamLen });

        const cone = ctx.createLinearGradient(hx, hy, endX, endY);
        const alpha = (scene.isLight ? 0.14 : 0.34) * Math.min(1.2, clampedI);
        cone.addColorStop(0, `rgba(${br},${bg},${bb},${alpha.toFixed(3)})`);
        cone.addColorStop(0.45, `rgba(${tr},${tg},${tb},${(alpha * 0.40).toFixed(3)})`);
        cone.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.closePath();
        ctx.fill();

        // Crisp anamorphic headlight pixel hotspot
        const flareR = 16 + clampedI * 15;
        const flare = ctx.createRadialGradient(hx, hy, 1, hx, hy, flareR);
        flare.addColorStop(0, `rgba(255,255,255,${Math.min(1, 0.94 * clampedI).toFixed(3)})`);
        flare.addColorStop(0.32, `rgba(${tr},${tg},${tb},${Math.min(0.8, 0.45 * clampedI).toFixed(3)})`);
        flare.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(hx, hy, flareR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping Jiyue Front DRL Lightbar
      if (spec.drl.length >= 2) {
        const sweep = (Math.sin(t * 2.5) + 1) * 0.5;
        const p0 = { x: x + spec.drl[0].x * drawW, y: y + spec.drl[0].y * drawH };
        const p1 = { x: x + spec.drl[1].x * drawW, y: y + spec.drl[1].y * drawH };
        const p2 = { x: x + spec.drl[2].x * drawW, y: y + spec.drl[2].y * drawH };

        const drlGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
        drlGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
        drlGrad.addColorStop(Math.max(0.08, Math.min(0.92, sweep)), 'rgba(255,255,255,0.98)');
        drlGrad.addColorStop(1, `rgba(${tr},${tg},${tb},0.35)`);

        ctx.strokeStyle = drlGrad;
        ctx.lineWidth = 3.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Checks if a falling snowflake is physically inside the Jiyue headlight illumination cone
  function isInHeadlightBeam(px, py) {
    for (let i = 0; i < activeBeamPolys.length; i++) {
      const b = activeBeamPolys[i];
      if (px > b.hx + 10 || px < b.endX - 30) continue;
      const t = (b.hx - px) / Math.max(1, b.hx - b.endX);
      if (t < 0 || t > 1) continue;
      const centerY = b.hy + (b.endY - b.hy) * t;
      const halfSpan = 22 + t * 92;
      if (Math.abs(py - centerY) < halfSpan) return true;
    }
    return false;
  }

  function drawSnowAndSparkles(dt, t, scene) {
    const counts = [75, 165, 240];
    const limit = counts[state.snowLevel] || 165;
    const speedMult = state.snowLevel === 2 ? 1.52 : state.snowLevel === 0 ? 0.72 : 1.0;

    for (let i = 0; i < limit; i++) {
      const f = snowFlakes[i];
      f.y += f.vy * speedMult * dt;
      f.x += (f.vx + Math.sin(t * f.swaySpeed + f.swayPhase) * 18 + state.windBoost) * dt;
      f.rot += dt * 0.55;

      if (f.y > H + 16) {
        f.y = -16;
        f.x = Math.random() * W;
      }
      if (f.x < -20) f.x = W + 16;
      if (f.x > W + 20) f.x = -16;

      const lit = !scene.isLight && f.layer > 0 && isInHeadlightBeam(f.x, f.y);
      const alpha = lit ? Math.min(1, f.alpha + 0.42) : f.alpha;

      if (f.layer === 2) {
        // Soft cinematic foreground lens-bokeh snow orb
        const g = ctx.createRadialGradient(f.x, f.y, 0.5, f.x, f.y, f.r);
        g.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(3)})`);
        g.addColorStop(0.55, `rgba(240, 246, 255, ${(alpha * 0.38).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = lit ? '#fffdf5' : scene.snowColor;
        ctx.beginPath();
        ctx.arc(f.x, f.y, lit ? f.r * 1.35 : f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Interactive Stardust Sparkles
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
      p.vy += 110 * dt;
      const alpha = 1 - p.life / p.maxLife;
      const r = p.size * alpha + 1.0;

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 2.4, p.y);
      ctx.lineTo(p.x + r * 2.4, p.y);
      ctx.moveTo(p.x, p.y - r * 2.4);
      ctx.lineTo(p.x, p.y + r * 2.4);
      ctx.stroke();
      ctx.restore();
    }
  }

  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const t = now / 1000;
    const scene = SCENES[state.theme];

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

    drawBackdrop(dt);
    drawLivingTreeOpticalLayer(t, scene);
    drawJiyueHeroVehicle(t, scene);
    drawSnowAndSparkles(dt, t, scene);

    requestAnimationFrame(frame);
  }

  // =========================================================================
  // Controls & World-Space Interactions
  // =========================================================================

  function setCar(carId) {
    state.car = carId === '01' ? '01' : '07';
    carButtons.forEach((b) => b.classList.toggle('active', b.dataset.car === state.car));
    if (state.car !== '07' && state.xray) {
      state.xray = false;
      btnXray.classList.remove('active');
    }
    state.carFlashPulse = 0.9;
    updateClock();
    showSimo(`已切换至 ${CAR_SPECS[state.car].name}`);
  }

  function setTheme(themeId) {
    if (!SCENES[themeId] || themeId === state.theme) return;
    state.prevTheme = state.theme;
    state.theme = themeId;
    state.themeFade = 0;
    document.body.classList.remove('theme-violet', 'theme-aurora', 'theme-frost');
    document.body.classList.add(`theme-${themeId}`);
    themeButtons.forEach((b) => b.classList.toggle('active', b.dataset.theme === themeId));
    if (state.frostActive) seedFrostVeil();
    showSimo(`氛围已切换：${SCENES[themeId].name}`);
  }

  function openWishCard() {
    const wish = WISHES[state.wishIdx % WISHES.length];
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

  carButtons.forEach((btn) => btn.addEventListener('click', () => setCar(btn.dataset.car)));
  themeButtons.forEach((btn) => btn.addEventListener('click', () => setTheme(btn.dataset.theme)));

  btnLightShow.addEventListener('click', () => {
    state.lightShow = !state.lightShow;
    btnLightShow.classList.toggle('active', state.lightShow);
    if (state.lightShow) {
      state.carFlashPulse = 1.05;
      state.treeWave = 1.0;
      spawnTreeCascade(SCENES[state.theme]);
      audio.playWelcomeChord();
      showSimo('极越圣诞灯语秀已点亮');
    } else {
      showSimo('灯语秀已切为常亮模式');
    }
  });

  btnXray.addEventListener('click', () => {
    if (state.car !== '07') setCar('07');
    state.xray = !state.xray;
    btnXray.classList.toggle('active', state.xray);
    showSimo(state.xray ? '极越 07 透视能量视界' : '已返回实景外观');
  });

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

  // Wish Card buttons
  wishShuffleBtn.addEventListener('click', () => {
    state.wishIdx = (state.wishIdx + 1) % WISHES.length;
    openWishCard();
    audio.playChime(84, 0.55, 0.08);
  });

  wishShowBtn.addEventListener('click', () => {
    closeWishCard();
    state.lightShow = true;
    btnLightShow.classList.add('active');
    state.carFlashPulse = 1.2;
    state.treeWave = 1.0;
    spawnTreeCascade(SCENES[state.theme]);
    audio.playWelcomeChord();
    if (!audio.playing) audio.startMusic();
    showSimo('全车灯语秀与圣诞八音盒已开启');
  });

  wishCloseBtn.addEventListener('click', closeWishCard);
  wishModalEl.addEventListener('click', (ev) => {
    if (ev.target === wishModalEl) closeWishCard();
  });

  // Canvas Pointer Drag (2.5D parallax / wind / frost wipe) & Hit-Test on Real Scene Objects
  let dragging = false;
  let dragStartX = 0;
  let dragMoved = false;

  canvas.addEventListener('pointerdown', (ev) => {
    dragging = true;
    dragStartX = ev.clientX;
    dragMoved = false;
    if (state.frostActive) wipeFrostAt(ev.clientX, ev.clientY, 68);
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    if (state.frostActive) {
      wipeFrostAt(ev.clientX, ev.clientY, 64);
      if (Math.random() < 0.35) spawnSparkles(ev.clientX, ev.clientY, 2);
      dragMoved = true;
      return;
    }
    const dx = ev.clientX - dragStartX;
    if (Math.abs(dx) > 8) dragMoved = true;
    state.targetParallaxX = Math.max(-1, Math.min(1, dx / (W * 0.35)));
    state.windBoost = Math.max(-240, Math.min(240, dx * 0.72));
  });

  function endDrag(ev) {
    if (!dragging) return;
    dragging = false;
    state.targetParallaxX = 0;

    if (!dragMoved && ev) {
      if (state.pureMode) {
        togglePureMode(false);
        return;
      }
      const x = ev.clientX;
      const y = ev.clientY;
      const scene = SCENES[state.theme];

      // 1. Check real velvet gift boxes under the tree
      const gc = imageToScreen(scene.giftCenter.u, scene.giftCenter.v);
      const gRx = scene.giftCenter.rU * bgDrawRect.w;
      const gRy = scene.giftCenter.rV * bgDrawRect.h;
      if (Math.abs(x - gc.x) <= gRx && Math.abs(y - gc.y) <= gRy) {
        spawnSparkles(gc.x, gc.y, 40);
        audio.playWelcomeChord();
        openWishCard();
        return;
      }

      // 2. Check Jiyue hero vehicle
      if (
        x >= carScreenRect.x &&
        x <= carScreenRect.x + carScreenRect.w &&
        y >= carScreenRect.y &&
        y <= carScreenRect.y + carScreenRect.h
      ) {
        state.carFlashPulse = 1.15;
        spawnSparkles(x, y, 26);
        audio.playWelcomeChord();
        const lines = [
          'Hi SIMO · 圣诞快乐，一路平安',
          `${CAR_SPECS[state.car].name} 迎宾灯语已响应`,
          '星光与雪色，伴你温柔同行'
        ];
        showSimo(lines[Math.floor(Math.random() * lines.length)]);
        return;
      }

      // 3. Check real photorealistic Christmas tree
      const t0 = imageToScreen(scene.treeRect.u0, scene.treeRect.v0);
      const t1 = imageToScreen(scene.treeRect.u1, scene.treeRect.v1);
      if (x >= t0.x && x <= t1.x && y >= t0.y && y <= t1.y) {
        state.treeWave = 1.0;
        spawnTreeCascade(scene);
        audio.playChime(84, 0.75, 0.10);
        showSimo('极越星冠圣诞树已点亮');
        return;
      }

      // 4. Tap anywhere else -> subtle stardust burst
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
  resize();
  window.addEventListener('resize', resize, { passive: true });
  updateClock();
  syncMusicUi();
  setInterval(updateClock, 15000);
  void pollHostNowPlaying();
  setInterval(pollHostNowPlaying, 12000);
  setTimeout(() => showSimo('Hi SIMO · 圣诞快乐，轻触车辆或树下礼盒开启彩蛋', 4000), 700);
  requestAnimationFrame(frame);
})();
