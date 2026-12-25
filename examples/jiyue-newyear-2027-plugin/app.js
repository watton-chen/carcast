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
  const btnFireworks = document.getElementById('btnFireworks');
  const btnSlideshow = document.getElementById('btnSlideshow');
  const btnStars = document.getElementById('btnStars');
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
  const wishFireworkBtn = document.getElementById('wishFireworkBtn');
  const wishShowBtn = document.getElementById('wishShowBtn');
  const wishCloseBtn = document.getElementById('wishCloseBtn');

  const MODEL_KEYS = ['07', '01', '07_passion', 'robox', '01_lunar'];

  // Five bespoke 2027 New Year scenes with calibrated DRL, headlight & landmark coordinates
  const MODELS = {
    '07': {
      name: '极越 07',
      editionLabel: '极越 07 · 星际绿 · 江畔跨年',
      kicker: 'JIYUE 07 · NEW YEAR 2027',
      mood: 'dark',
      isLight: false,
      sceneFx: 'skyline_fireworks',
      src: './assets/scene_07.webp',
      cropBiasY: 0.28,
      carBox: { u0: 0.12, v0: 0.42, u1: 0.64, v1: 0.80 },
      focalCenter: { u: 0.854, v: 0.635, rU: 0.08, rV: 0.11 },
      emblem: { u: 0.576, v: 0.630 },
      drl: [
        { u: 0.436, v: 0.583 },
        { u: 0.562, v: 0.614 },
        { u: 0.614, v: 0.593 }
      ],
      headlights: [
        { u: 0.466, v: 0.625, dirX: 0.96, dirY: 0.16, len: 0.21 },
        { u: 0.622, v: 0.616, dirX: 0.98, dirY: 0.10, len: 0.16 }
      ],
      beamRgb: [255, 250, 238],
      beamTintRgb: [251, 191, 36],
      fireworkPalette: ['#fde68a', '#fbbf24', '#c084fc', '#f59e0b', '#ffffff'],
      autoFireworks: true,
      simoLines: [
        'Hi SIMO · 极越 07 星际绿，浦江烟花映照 2027 新篇',
        '轻触夜空即可绽放专属跨年礼花',
        '迎宾灯语已响应，祝你元旦顺遂'
      ]
    },
    '01': {
      name: '极越 01',
      editionLabel: '极越 01 · 星河紫 · 云海天文台',
      kicker: 'JIYUE 01 · STARLIGHT 2027',
      mood: 'aurora',
      isLight: false,
      sceneFx: 'observatory_cosmos',
      src: './assets/scene_01.webp',
      cropBiasY: 0.44,
      carBox: { u0: 0.16, v0: 0.41, u1: 0.68, v1: 0.81 },
      focalCenter: { u: 0.880, v: 0.480, rU: 0.095, rV: 0.095 },
      emblem: { u: 0.221, v: 0.629 },
      drl: [
        { u: 0.181, v: 0.588 },
        { u: 0.244, v: 0.608 },
        { u: 0.365, v: 0.583 }
      ],
      headlights: [
        { u: 0.334, v: 0.619, dirX: -0.96, dirY: 0.18, len: 0.22 },
        { u: 0.171, v: 0.614, dirX: -0.98, dirY: 0.12, len: 0.17 }
      ],
      beamRgb: [238, 246, 255],
      beamTintRgb: [129, 140, 248],
      fireworkPalette: ['#c4b5fd', '#818cf8', '#38bdf8', '#fde68a', '#ffffff'],
      autoFireworks: false,
      simoLines: [
        'Hi SIMO · 极越 01 星河紫，云海之巅守望 2027 星河',
        '银河与流星雨已就绪，许下今年第一个心愿吧',
        '纯视觉 AI 汽车机器人，陪你越过山海'
      ]
    },
    '07_passion': {
      name: '07 Passion',
      editionLabel: '极越 07 Passion · 2027 第一缕晨曦',
      kicker: 'JIYUE 07 PASSION · FIRST DAWN',
      mood: 'light',
      isLight: true,
      sceneFx: 'newyear_sunrise',
      src: './assets/scene_07_passion.webp',
      cropBiasY: 0.45,
      carBox: { u0: 0.17, v0: 0.40, u1: 0.68, v1: 0.78 },
      sunAnchor: { u: 0.775, v: 0.382 },
      focalCenter: { u: 0.848, v: 0.625, rU: 0.08, rV: 0.11 },
      emblem: { u: 0.246, v: 0.629 },
      drl: [
        { u: 0.193, v: 0.588 },
        { u: 0.258, v: 0.607 },
        { u: 0.398, v: 0.575 }
      ],
      headlights: [
        { u: 0.371, v: 0.615, dirX: -0.96, dirY: 0.16, len: 0.17 },
        { u: 0.181, v: 0.608, dirX: -0.98, dirY: 0.10, len: 0.14 }
      ],
      beamRgb: [255, 252, 240],
      beamTintRgb: [245, 158, 11],
      fireworkPalette: ['#d97706', '#f59e0b', '#4f46e5', '#0284c7', '#fbbf24'],
      autoFireworks: false,
      simoLines: [
        'Hi SIMO · 极越 07 Passion，迎接 2027 第一缕朝阳',
        '新岁晨光万丈，祝你前程明亮、自在飞驰',
        '轻触金色日晷，抽取你的 2027 新年签'
      ]
    },
    robox: {
      name: 'ROBO X',
      editionLabel: '极越 ROBO X · 零点天际穹顶',
      kicker: 'JIYUE ROBO X · MIDNIGHT 2027',
      mood: 'dark',
      isLight: false,
      sceneFx: 'robox_laser',
      src: './assets/scene_robox.webp',
      cropBiasY: 0.40,
      carBox: { u0: 0.13, v0: 0.37, u1: 0.70, v1: 0.76 },
      focalCenter: { u: 0.908, v: 0.525, rU: 0.075, rV: 0.14 },
      emblem: { u: 0.225, v: 0.625 },
      cyanIntake: { u: 0.232, v: 0.677 },
      drl: [
        { u: 0.305, v: 0.642 },
        { u: 0.376, v: 0.630 },
        { u: 0.436, v: 0.568 }
      ],
      headlights: [
        { u: 0.403, v: 0.619, dirX: -0.96, dirY: 0.14, len: 0.23 },
        { u: 0.153, v: 0.614, dirX: -0.98, dirY: 0.10, len: 0.18 }
      ],
      beamRgb: [242, 248, 255],
      beamTintRgb: [168, 85, 247],
      fireworkPalette: ['#fde047', '#c084fc', '#38bdf8', '#f59e0b', '#ffffff'],
      autoFireworks: true,
      simoLines: [
        'Hi SIMO · ROBO X 全碳超跑，以 1.9 秒速度驶入 2027',
        '天际镭射与跨年礼花已同步，能量满格',
        '愿新的一年突破边界，永远热忱向前'
      ]
    },
    '01_lunar': {
      name: '01 探月版',
      editionLabel: '极越 01 探月版 · 东海曙光灯塔',
      kicker: 'JIYUE 01 LUNAR · DAWN BEACON',
      mood: 'hearth',
      isLight: false,
      sceneFx: 'dawn_lighthouse',
      src: './assets/scene_01_lunar.webp',
      cropBiasY: 0.44,
      carBox: { u0: 0.16, v0: 0.40, u1: 0.64, v1: 0.77 },
      lighthouseBeacon: { u: 0.805, v: 0.345 },
      focalCenter: { u: 0.805, v: 0.430, rU: 0.08, rV: 0.14 },
      emblem: { u: 0.219, v: 0.604 },
      drl: [
        { u: 0.181, v: 0.565 },
        { u: 0.235, v: 0.581 },
        { u: 0.354, v: 0.556 }
      ],
      headlights: [
        { u: 0.326, v: 0.592, dirX: -0.95, dirY: 0.18, len: 0.20 },
        { u: 0.172, v: 0.586, dirX: -0.98, dirY: 0.12, len: 0.16 }
      ],
      beamRgb: [255, 248, 232],
      beamTintRgb: [251, 191, 36],
      fireworkPalette: ['#fde68a', '#fbbf24', '#f97316', '#93c5fd', '#ffffff'],
      autoFireworks: false,
      simoLines: [
        'Hi SIMO · 极越 01 探月版，东海灯塔照亮新岁航程',
        '海面微光破晓，祝你 2027 温柔坚定、行稳致远',
        '向星辰大海出发，每一刻都值得铭记'
      ]
    }
  };

  const WISHES = [
    {
      title: '向新而行，2027 元旦快乐',
      body: '愿新年第一缕光照亮前方坦途，每一程远行皆有星河相伴，满电奔赴所爱。'
    },
    {
      title: '星河滚烫，岁岁皆如愿',
      body: '告别旧岁所有疲惫，带着热爱与从容出发。祝你 2027 灵感常新，喜乐安康。'
    },
    {
      title: '云海日出，万物向光生长',
      body: '山海自有归期，风雨自有相逢。愿你在新的一年握紧方向，看见更辽阔的风景。'
    },
    {
      title: '零点启程，奔赴下一场热爱',
      body: '愿此刻绽放的每一束烟花都化作好消息，伴随极越与你一路乘风破浪。'
    }
  ];

  // Offline New Year Concert Soundscape (4 timeless New Year classics, MIDI notes)
  const TRACKS = [
    {
      title: '友谊地久天长',
      bpm: 96,
      notes: [
        [67, 1], [72, 1.5], [72, 0.5], [72, 1], [76, 1], [74, 1.5], [72, 0.5], [74, 1], [76, 1],
        [72, 1.5], [72, 0.5], [76, 1], [79, 1], [81, 3], [0, 0.5], [81, 0.5],
        [79, 1.5], [76, 0.5], [76, 1], [72, 1], [74, 1.5], [72, 0.5], [74, 1], [76, 1],
        [72, 1.5], [69, 0.5], [69, 1], [67, 1], [72, 3], [0, 1]
      ]
    },
    {
      title: '欢乐颂',
      bpm: 118,
      notes: [
        [76, 1], [76, 1], [77, 1], [79, 1], [79, 1], [77, 1], [76, 1], [74, 1],
        [72, 1], [72, 1], [74, 1], [76, 1], [76, 1.5], [74, 0.5], [74, 2],
        [76, 1], [76, 1], [77, 1], [79, 1], [79, 1], [77, 1], [76, 1], [74, 1],
        [72, 1], [72, 1], [74, 1], [76, 1], [74, 1.5], [72, 0.5], [72, 2], [0, 1]
      ]
    },
    {
      title: '蓝色多瑙河',
      bpm: 138,
      notes: [
        [72, 1], [72, 1], [76, 1], [79, 2], [79, 1], [88, 1], [88, 1], [0, 1], [84, 1], [84, 1], [0, 1],
        [72, 1], [72, 1], [76, 1], [79, 2], [79, 1], [89, 1], [89, 1], [0, 1], [86, 1], [86, 1], [0, 1],
        [71, 1], [71, 1], [74, 1], [79, 2], [79, 1], [89, 1], [89, 1], [0, 1], [86, 1], [86, 1], [0, 1],
        [72, 1], [76, 1], [79, 1], [84, 3], [0, 1]
      ]
    },
    {
      title: '拉德茨基进行曲',
      bpm: 132,
      notes: [
        [76, 0.5], [74, 0.5], [76, 1], [79, 1], [76, 0.5], [74, 0.5], [76, 1], [79, 1],
        [76, 0.5], [77, 0.5], [79, 1], [81, 1], [79, 2], [0, 1],
        [74, 0.5], [72, 0.5], [74, 1], [77, 1], [74, 0.5], [72, 0.5], [74, 1], [77, 1],
        [74, 0.5], [76, 0.5], [77, 1], [79, 1], [76, 2], [0, 1]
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
    starLevel: 1, // 0: 微星, 1: 星雨, 2: 流星盛典
    pureMode: false,
    wishIdx: 0,
    parallaxX: 0,
    targetParallaxX: 0,
    carFlashPulse: 0,
    beatEnergy: 0,
    eqLevels: [0.18, 0.24, 0.34, 0.24, 0.18],
    hostNowPlaying: null,
    simoTimer: null,
    pureHintTimer: null,
    nextAutoFireworkAt: 1.8,
    nextMeteorAt: 4.5
  };

  // Preload all 5 bespoke 2027 New Year photographs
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

  // Physics pools
  const rockets = [];
  const sparks = [];
  const meteors = [];
  const ambientDust = [];
  const waterGlints = [];

  function initAmbientParticles() {
    ambientDust.length = 0;
    for (let i = 0; i < 120; i++) {
      ambientDust.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.9 + Math.random() * 2.0,
        vy: -(8 + Math.random() * 18),
        vx: -8 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        speed: 1.0 + Math.random() * 2.2,
        alpha: 0.20 + Math.random() * 0.45
      });
    }
    waterGlints.length = 0;
    for (let i = 0; i < 30; i++) {
      waterGlints.push({
        u: 0.08 + Math.random() * 0.84,
        v: 0.66 + Math.random() * 0.28,
        phase: Math.random() * Math.PI * 2,
        speed: 1.3 + Math.random() * 2.3
      });
    }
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
    if (ambientDust.length === 0) initAmbientParticles();
  }

  // =========================================================================
  // Offline Web Audio New Year Soundscape (Harp + Celesta + Festive Chimes)
  // =========================================================================
  class NewYearSoundscape {
    constructor() {
      this.ctx = null;
      this.playing = false;
      this.ambienceOn = false;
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

    playChime(midi, durationSec = 0.72, gainPeak = 0.095) {
      const ac = this.ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const freq = this.midiToFreq(midi);

      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(gainPeak, now + 0.012);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.78);
      master.connect(ac.destination);

      const osc1 = ac.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(master);

      const osc2 = ac.createOscillator();
      const g2 = ac.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.24, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc2.connect(g2);
      g2.connect(master);

      const osc3 = ac.createOscillator();
      const g3 = ac.createGain();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 1.5, now);
      g3.gain.setValueAtTime(0.10, now);
      g3.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc3.connect(g3);
      g3.connect(master);

      osc1.start(now);
      osc2.start(now);
      osc3.start(now);
      osc1.stop(now + durationSec + 0.82);
      osc2.stop(now + 0.38);
      osc3.stop(now + 0.32);
    }

    playWelcomeChord() {
      [72, 76, 79, 83, 84].forEach((n, idx) => {
        setTimeout(() => this.playChime(n, 0.6, 0.072), idx * 55);
      });
    }

    playFireworkBurst(soft = false) {
      if (!this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const dur = soft ? 0.36 : 0.52;
      const len = Math.floor(this.ctx.sampleRate * dur);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        const env = Math.exp(-i / (len * 0.24));
        const crackle = i > len * 0.14 && Math.random() < 0.015 ? 1.8 : 0.7;
        d[i] = (Math.random() * 2 - 1) * env * crackle;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(soft ? 680 : 1050, now);
      lp.frequency.exponentialRampToValueAtTime(180, now + dur);

      const g = this.ctx.createGain();
      g.gain.value = soft ? 0.04 : 0.075;

      src.connect(lp);
      lp.connect(g);
      g.connect(this.ctx.destination);
      src.start(now);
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
        this.playChime(midi, (durMs / 1000) * 1.15, 0.095);
        if (this.noteIdx % 4 === 0) {
          this.playChime(midi - 12, (durMs / 1000) * 1.65, 0.042);
        }
        state.beatEnergy = 1.0;
        const idx = Math.max(0, Math.min(4, Math.floor((midi - 66) / 4)));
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
      ambienceBtn.classList.add('active');
      const pulse = () => {
        if (!this.ambienceOn) return;
        this.playFireworkBurst(true);
        if (Math.random() < 0.45) {
          this.playChime(84 + (Math.random() < 0.5 ? 0 : 7), 0.9, 0.032);
        }
        this.ambienceTimer = setTimeout(pulse, 1800 + Math.random() * 2600);
      };
      pulse();
      syncMusicUi();
    }

    stopAmbience() {
      this.ambienceOn = false;
      if (this.ambienceTimer !== null) {
        clearTimeout(this.ambienceTimer);
        this.ambienceTimer = null;
      }
      ambienceBtn.classList.remove('active');
      syncMusicUi();
    }
  }

  const audio = new NewYearSoundscape();

  function syncMusicUi() {
    const track = TRACKS[audio.trackIdx];
    const isPlaying = audio.playing || Boolean(state.hostNowPlaying?.playing);
    musicPillEl.classList.toggle('playing', isPlaying);
    musicPlayIcon.innerHTML = audio.playing
      ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
      : '<polygon points="8,5 19,12 8,19" />';

    if (audio.playing) {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = audio.ambienceOn ? '音乐盒 · 礼花声景' : '新年音乐盒';
    } else if (state.hostNowPlaying && state.hostNowPlaying.title) {
      musicTitleEl.textContent = state.hostNowPlaying.title;
      musicSubEl.textContent = state.hostNowPlaying.artist || '手机媒体同步';
    } else {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = audio.ambienceOn ? '跨年礼花声景中' : '新年音乐盒';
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

    const ny2027 = new Date(2027, 0, 1, 0, 0, 0);
    const diffMs = ny2027.getTime() - now.getTime();
    if (diffMs > 0 && diffMs <= 86400000) {
      const totalSec = Math.floor(diffMs / 1000);
      const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
      const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
      const s = String(totalSec % 60).padStart(2, '0');
      holidayPillEl.textContent = `2027 倒计时 ${h}:${m}:${s}`;
    } else if (diffMs > 86400000) {
      const days = Math.ceil(diffMs / 86400000);
      holidayPillEl.textContent = `距 2027 元旦 ${days} 天`;
    } else if (now.getFullYear() === 2027 && month === 1 && day <= 5) {
      holidayPillEl.textContent = '2027 元旦快乐';
    } else {
      holidayPillEl.textContent = `${now.getFullYear()} 新年快乐`;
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
  // Physics Fireworks, Willow Bursts & Meteor Shower
  // =========================================================================

  function explodeFirework(x, y, paletteOverride = null, withSound = true) {
    const spec = MODELS[state.model];
    const palette = paletteOverride || spec.fireworkPalette;
    const mainColor = palette[Math.floor(Math.random() * palette.length)];
    const accentColor = palette[Math.floor(Math.random() * palette.length)];
    const count = spec.isLight ? 44 : 68;
    const isWillow = Math.random() < 0.55;

    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
      const spd = (isWillow ? 55 : 70) + Math.random() * (isWillow ? 165 : 195);
      sparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 14,
        drag: isWillow ? 0.965 : 0.955,
        gravity: isWillow ? 78 : 96,
        life: 0,
        maxLife: (isWillow ? 1.25 : 0.95) + Math.random() * 0.55,
        size: 1.5 + Math.random() * 1.9,
        color: i % 3 === 0 ? accentColor : mainColor,
        twinkle: Math.random() < 0.45
      });
    }
    // Inner golden core ring
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16;
      const spd = 28 + Math.random() * 44;
      sparks.push({
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        drag: 0.94,
        gravity: 50,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.25,
        size: 1.8,
        color: '#ffffff',
        twinkle: false
      });
    }
    if (sparks.length > 520) sparks.splice(0, sparks.length - 520);
    if (withSound) audio.playFireworkBurst(false);
  }

  function launchFirework(targetX, targetY, withSound = true) {
    const startX = targetX + (Math.random() - 0.5) * 90;
    const startY = H * 0.86;
    rockets.push({
      x: startX,
      y: startY,
      px: startX,
      py: startY,
      tx: targetX,
      ty: targetY,
      progress: 0,
      speed: 1.25 + Math.random() * 0.4,
      withSound
    });
  }

  function launchGrandFinale() {
    const spots = [
      [W * 0.64, H * 0.24],
      [W * 0.78, H * 0.20],
      [W * 0.50, H * 0.27],
      [W * 0.86, H * 0.28],
      [W * 0.70, H * 0.17]
    ];
    spots.forEach(([x, y], idx) => {
      setTimeout(() => launchFirework(x, y, idx < 3), idx * 240);
    });
    spawnMeteor();
    setTimeout(() => spawnMeteor(), 520);
  }

  function spawnMeteor() {
    const startX = W * (0.48 + Math.random() * 0.44);
    const startY = H * (0.06 + Math.random() * 0.16);
    const speed = 520 + Math.random() * 280;
    const angle = Math.PI * (0.72 + Math.random() * 0.10);
    meteors.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      len: 75 + Math.random() * 85,
      life: 0,
      maxLife: 0.72 + Math.random() * 0.42
    });
  }

  // =========================================================================
  // 60fps Optical Rendering Pipeline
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
      ctx.fillStyle = spec.isLight ? '#e2ecf5' : '#060914';
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle cinema edge vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.52, Math.min(W, H) * 0.38, W * 0.5, H * 0.52, Math.max(W, H) * 0.80);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, spec.isLight ? 'rgba(15, 23, 42, 0.08)' : 'rgba(2, 4, 14, 0.34)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  function drawSceneUniqueAtmosphere(t, spec) {
    ctx.save();
    ctx.globalAlpha = state.fade;

    if (spec.sceneFx === 'dawn_lighthouse' && spec.lighthouseBeacon) {
      // Rotating warm golden lighthouse searchlight beam sweeping serenely across dawn clouds
      const bp = imageToScreen(spec.lighthouseBeacon.u, spec.lighthouseBeacon.v);
      const sweepAng = -0.18 + Math.sin(t * 0.55) * 0.42;
      const beamLen = W * 0.44;
      ctx.globalCompositeOperation = 'screen';

      ctx.save();
      ctx.translate(bp.x, bp.y);
      ctx.rotate(sweepAng);
      const beamGrad = ctx.createLinearGradient(0, 0, -beamLen, 0);
      beamGrad.addColorStop(0, 'rgba(255, 240, 196, 0.34)');
      beamGrad.addColorStop(0.45, 'rgba(251, 191, 36, 0.12)');
      beamGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-beamLen, -beamLen * 0.12);
      ctx.lineTo(-beamLen, beamLen * 0.12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      const glow = ctx.createRadialGradient(bp.x, bp.y, 2, bp.x, bp.y, 44);
      glow.addColorStop(0, 'rgba(255, 251, 230, 0.90)');
      glow.addColorStop(0.45, 'rgba(251, 191, 36, 0.30)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bp.x, bp.y, 44, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.sceneFx === 'newyear_sunrise' && spec.sunAnchor) {
      // Luminous first sunrise of 2027 solar corona breath & warm champagne rays
      const sp = imageToScreen(spec.sunAnchor.u, spec.sunAnchor.v);
      const breath = 0.86 + 0.14 * Math.sin(t * 1.1);
      const sunR = bgDrawRect.w * 0.24 * breath;
      const sg = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, sunR);
      sg.addColorStop(0, 'rgba(255, 250, 232, 0.42)');
      sg.addColorStop(0.35, 'rgba(253, 224, 150, 0.18)');
      sg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sunR, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.sceneFx === 'robox_laser') {
      // Subtle cyber-gold & violet architectural skybeams pulsing gently + cyan intake pulse
      ctx.globalCompositeOperation = 'screen';
      const pulse = 0.65 + 0.35 * Math.sin(t * 2.2) + state.beatEnergy * 0.3;
      if (spec.cyanIntake) {
        const cp = imageToScreen(spec.cyanIntake.u, spec.cyanIntake.v);
        const cg = ctx.createRadialGradient(cp.x, cp.y, 1, cp.x, cp.y, 26 * pulse);
        cg.addColorStop(0, `rgba(125, 249, 255, ${Math.min(0.75, 0.48 * pulse).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(cp.x, cp.y, 26 * pulse, 0, Math.PI * 2);
        ctx.fill();
      }
      const mp = imageToScreen(spec.focalCenter.u, spec.focalCenter.v);
      const mg = ctx.createRadialGradient(mp.x, mp.y, 8, mp.x, mp.y, 120);
      mg.addColorStop(0, `rgba(254, 240, 138, ${(0.16 * pulse).toFixed(3)})`);
      mg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(mp.x, mp.y, 120, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.sceneFx === 'observatory_cosmos') {
      // Gentle cosmic nebula shimmer & observatory warm glow
      ctx.globalCompositeOperation = 'screen';
      const fp = imageToScreen(spec.focalCenter.u, spec.focalCenter.v);
      const pulse = 0.82 + 0.18 * Math.sin(t * 1.6);
      const og = ctx.createRadialGradient(fp.x, fp.y, 6, fp.x, fp.y, 110);
      og.addColorStop(0, `rgba(254, 215, 170, ${(0.22 * pulse).toFixed(3)})`);
      og.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 110, 0, Math.PI * 2);
      ctx.fill();
    } else if (spec.sceneFx === 'skyline_fireworks') {
      // Warm champagne reflection breath on lower-right orb
      ctx.globalCompositeOperation = 'screen';
      const fp = imageToScreen(spec.focalCenter.u, spec.focalCenter.v);
      const pulse = 0.80 + 0.20 * Math.sin(t * 2.4) + state.beatEnergy * 0.25;
      const og = ctx.createRadialGradient(fp.x, fp.y, 4, fp.x, fp.y, 88 * pulse);
      og.addColorStop(0, 'rgba(255, 245, 200, 0.34)');
      og.addColorStop(0.5, 'rgba(251, 191, 36, 0.14)');
      og.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(fp.x, fp.y, 88 * pulse, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle ground/water specular glints
    ctx.globalCompositeOperation = spec.isLight ? 'source-over' : 'screen';
    for (let i = 0; i < waterGlints.length; i++) {
      const gl = waterGlints[i];
      const v = Math.pow(Math.max(0, Math.sin(t * gl.speed + gl.phase)), 8);
      if (v < 0.12) continue;
      const pt = imageToScreen(gl.u, gl.v);
      ctx.fillStyle = spec.isLight
        ? `rgba(255, 252, 235, ${(v * 0.85).toFixed(3)})`
        : `rgba(254, 243, 199, ${(v * 0.52).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 1.1 + v * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Interactive pulsing ring on right-side focal landmark (hidden in pure mode)
    if (!state.pureMode && spec.focalCenter) {
      const fc = imageToScreen(spec.focalCenter.u, spec.focalCenter.v);
      const ringPhase = (t * 0.50) % 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = spec.isLight
        ? `rgba(180, 83, 9, ${((1 - ringPhase) * 0.44).toFixed(3)})`
        : `rgba(253, 224, 71, ${((1 - ringPhase) * 0.50).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(fc.x, fc.y, 10 + ringPhase * 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = spec.isLight ? 'rgba(180, 83, 9, 0.82)' : 'rgba(254, 240, 138, 0.90)';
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
      const sweep = (Math.sin(t * 2.3) + 1) * 0.5;
      const drlAlpha = (spec.isLight ? 0.42 : 0.78) * Math.min(1.2, clampedI);

      const drlGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
      drlGrad.addColorStop(0, `rgba(${tr},${tg},${tb},${(drlAlpha * 0.25).toFixed(3)})`);
      drlGrad.addColorStop(Math.max(0.06, sweep - 0.16), `rgba(255,255,255,${(drlAlpha * 0.55).toFixed(3)})`);
      drlGrad.addColorStop(Math.max(0.08, Math.min(0.92, sweep)), `rgba(255,255,255,${Math.min(1, drlAlpha * 1.2).toFixed(3)})`);
      drlGrad.addColorStop(Math.min(0.94, sweep + 0.16), `rgba(${tr},${tg},${tb},${(drlAlpha * 0.55).toFixed(3)})`);
      drlGrad.addColorStop(1, `rgba(${tr},${tg},${tb},${(drlAlpha * 0.25).toFixed(3)})`);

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
      eg.addColorStop(0.5, `rgba(${tr},${tg},${tb},${Math.min(0.5, 0.22 * clampedI).toFixed(3)})`);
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
      cone.addColorStop(0.45, `rgba(${tr},${tg},${tb},${(coneAlpha * 0.36).toFixed(3)})`);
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

      if (state.carFlashPulse > 0.08 || (state.lightShow && state.beatEnergy > 0.45)) {
        const streakW = glintR * 3.6;
        const streak = ctx.createLinearGradient(pt.x - streakW, pt.y, pt.x + streakW, pt.y);
        streak.addColorStop(0, 'rgba(255,255,255,0)');
        streak.addColorStop(0.5, `rgba(255,255,255,${Math.min(0.86, state.carFlashPulse * 0.8 + state.beatEnergy * 0.32).toFixed(3)})`);
        streak.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = streak;
        ctx.fillRect(pt.x - streakW, pt.y - 1.3, streakW * 2, 2.6);
      }
    }
    ctx.restore();
  }

  function drawSkyFxAndFireworks(dt, t, spec) {
    // Auto ambient fireworks on skyline / rooftop scenes or high starLevel
    if ((spec.autoFireworks || state.starLevel === 2) && t > state.nextAutoFireworkAt) {
      const tx = W * (0.52 + Math.random() * 0.34);
      const ty = H * (0.15 + Math.random() * 0.22);
      launchFirework(tx, ty, false);
      state.nextAutoFireworkAt = t + (state.starLevel === 2 ? 2.4 : 4.6) + Math.random() * 2.2;
    }

    // Periodic shooting stars on night/dawn scenes
    if (!spec.isLight && t > state.nextMeteorAt) {
      spawnMeteor();
      state.nextMeteorAt = t + (state.starLevel === 2 ? 3.5 : state.starLevel === 1 ? 7.5 : 14) + Math.random() * 4;
    }

    // 1. Floating stardust / golden champagne embers
    const dustLimits = [36, 76, 120];
    const dustLimit = dustLimits[state.starLevel] || 76;
    ctx.save();
    ctx.globalCompositeOperation = spec.isLight ? 'source-over' : 'screen';
    for (let i = 0; i < dustLimit; i++) {
      const d = ambientDust[i];
      d.y += d.vy * dt;
      d.x += (d.vx + Math.sin(t * d.speed + d.phase) * 10) * dt;
      if (d.y < -10) {
        d.y = H + 10;
        d.x = Math.random() * W;
      }
      if (d.x < -10) d.x = W + 10;
      if (d.x > W + 10) d.x = -10;
      const tw = 0.45 + 0.55 * Math.sin(t * d.speed + d.phase);
      ctx.globalAlpha = d.alpha * tw * (spec.isLight ? 0.55 : 0.85);
      ctx.fillStyle = spec.isLight ? '#d97706' : (i % 3 === 0 ? '#fde68a' : '#e0e7ff');
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Shooting stars (meteors)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (let i = meteors.length - 1; i >= 0; i--) {
      const m = meteors[i];
      m.life += dt;
      if (m.life >= m.maxLife) {
        meteors.splice(i, 1);
        continue;
      }
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const alpha = Math.sin((m.life / m.maxLife) * Math.PI);
      const speed = Math.hypot(m.vx, m.vy) || 1;
      const tx = m.x - (m.vx / speed) * m.len;
      const ty = m.y - (m.vy / speed) * m.len;
      const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
      grad.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.95).toFixed(3)})`);
      grad.addColorStop(0.35, `rgba(196, 181, 253, ${(alpha * 0.55).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
    }
    ctx.restore();

    // 3. Ascending firework rockets
    ctx.save();
    ctx.globalCompositeOperation = spec.isLight ? 'source-over' : 'screen';
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.px = r.x;
      r.py = r.y;
      r.progress += dt * r.speed;
      const ease = 1 - Math.pow(1 - Math.min(1, r.progress), 2.4);
      r.x = r.px + (r.tx - r.px) * Math.min(1, dt * 6);
      r.y = H * 0.86 + (r.ty - H * 0.86) * ease;

      const grad = ctx.createLinearGradient(r.x, r.y, r.px, r.py + 28);
      grad.addColorStop(0, 'rgba(255, 251, 230, 0.95)');
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.px, r.py + 28);
      ctx.stroke();

      if (r.progress >= 1) {
        explodeFirework(r.tx, r.ty, null, r.withSound);
        rockets.splice(i, 1);
      }
    }

    // 4. Firework willow sparks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      p.px = p.x;
      p.py = p.y;
      const dragStep = Math.pow(p.drag, dt * 60);
      p.vx *= dragStep;
      p.vy = p.vy * dragStep + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      let alpha = 1 - p.life / p.maxLife;
      if (p.twinkle && p.life > p.maxLife * 0.55) {
        alpha *= 0.45 + 0.55 * Math.sin(t * 28 + i);
      }
      ctx.globalAlpha = Math.max(0, alpha * (spec.isLight ? 0.78 : 0.95));
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(0.8, p.size * alpha);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.7, p.size * 0.55 * alpha), 0, Math.PI * 2);
      ctx.fill();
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
    drawSceneUniqueAtmosphere(t, spec);
    drawOpticalHeadlightsAndDrl(t, spec);
    drawSkyFxAndFireworks(dt, t, spec);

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
      showSimo('展厅自动轮播已开启 · 2027 五款极越车型巡展');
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
      state.carFlashPulse = 1.25;
      audio.playWelcomeChord();
      showSimo(`${MODELS[state.model].name} 2027 迎宾灯语秀已点亮`);
    } else {
      showSimo('灯语秀已切为静谧常亮');
    }
  });

  btnFireworks.addEventListener('click', () => {
    audio.ensureCtx();
    launchGrandFinale();
    state.carFlashPulse = 0.95;
    showSimo('2027 跨年礼花盛典已绽放');
  });

  btnSlideshow.addEventListener('click', toggleSlideshow);

  const starLabels = ['微星', '星雨', '盛典'];
  btnStars.addEventListener('click', () => {
    state.starLevel = (state.starLevel + 1) % 3;
    btnStars.textContent = starLabels[state.starLevel];
    if (state.starLevel === 2) {
      launchGrandFinale();
      showSimo('星河烟花盛典已开启');
    }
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
    showSimo(audio.ambienceOn ? '跨年礼花声景已开启' : '跨年礼花声景已关闭');
  });

  wishShuffleBtn.addEventListener('click', () => {
    state.wishIdx = (state.wishIdx + 1) % WISHES.length;
    openWishCard();
    audio.playChime(84, 0.55, 0.08);
  });

  wishFireworkBtn.addEventListener('click', () => {
    closeWishCard();
    audio.ensureCtx();
    launchGrandFinale();
    showSimo('2027 跨年礼花与流星雨已为你点亮', 4000);
  });

  wishShowBtn.addEventListener('click', () => {
    closeWishCard();
    state.lightShow = true;
    btnLightShow.classList.add('active');
    state.carFlashPulse = 1.25;
    audio.playWelcomeChord();
    if (!audio.playing) audio.startMusic();
    showSimo('全车灯语秀与新年音乐盒已开启');
  });

  wishCloseBtn.addEventListener('click', closeWishCard);
  wishModalEl.addEventListener('click', (e) => {
    if (e.target === wishModalEl) closeWishCard();
  });

  // Pointer gestures (swipe to switch car, tap landmark for wish card, tap car for light show, tap sky for fireworks)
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
        audio.playWelcomeChord();
        openWishCard();
        return;
      }

      const cb = spec.carBox;
      if (u >= cb.u0 && u <= cb.u1 && v >= cb.v0 && v <= cb.v1) {
        state.carFlashPulse = 1.25;
        audio.playWelcomeChord();
        const line = spec.simoLines[Math.floor(Math.random() * spec.simoLines.length)];
        showSimo(line, 3600);
        return;
      }

      // Tap anywhere else -> launch a celebratory 2027 firework right at the tap point!
      audio.ensureCtx();
      launchFirework(e.clientX, Math.min(e.clientY, H * 0.56), true);
      if (e.clientY < H * 0.34) spawnMeteor();
    }
  });

  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    state.targetParallaxX = 0;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (wishModalEl.classList.contains('open')) closeWishCard();
      else if (state.pureMode) togglePureMode(false);
    } else if (e.key === 'ArrowRight') {
      stepModel(1);
    } else if (e.key === 'ArrowLeft') {
      stepModel(-1);
    } else if (e.key === ' ') {
      e.preventDefault();
      audio.ensureCtx();
      launchGrandFinale();
    }
  });

  window.addEventListener('resize', resize);

  // Boot
  resize();
  initAmbientParticles();
  updateClock();
  syncMusicUi();
  setInterval(updateClock, 1000);
  pollHostNowPlaying();
  setInterval(pollHostNowPlaying, 6000);
  setTimeout(() => showSimo('Hi SIMO · 2027 元旦快乐，左右滑动欣赏极越全系五款车型', 4200), 700);
  requestAnimationFrame(frame);
})();
