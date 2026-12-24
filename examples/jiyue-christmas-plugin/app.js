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
  const musicTitleEl = document.getElementById('musicTitle');
  const musicSubEl = document.getElementById('musicSub');
  const eqSpans = Array.from(document.querySelectorAll('#eqBars span'));
  const btnLightShow = document.getElementById('btnLightShow');
  const btnXray = document.getElementById('btnXray');
  const btnSnow = document.getElementById('btnSnow');
  const btnPure = document.getElementById('btnPure');
  const pureHintEl = document.getElementById('pureHint');
  const giftButtons = Array.from(document.querySelectorAll('.gift-btn'));
  const carButtons = Array.from(document.querySelectorAll('[data-car]'));
  const themeButtons = Array.from(document.querySelectorAll('[data-theme]'));

  // Theme palettes (dark starry + luminous frost day)
  const THEMES = {
    violet: {
      isLight: false,
      sky: ['#050612', '#0d1028', '#1b1132'],
      horizonGlow: 'rgba(139, 92, 246, 0.24)',
      auroraA: 'rgba(168, 85, 247, 0.28)',
      auroraB: 'rgba(244, 63, 94, 0.16)',
      auroraC: 'rgba(250, 204, 21, 0.14)',
      ridgeFar: '#0b0e20',
      ridgeNear: '#10142b',
      iceTop: '#131630',
      iceBot: '#070814',
      iceSheen: 'rgba(167, 139, 250, 0.18)',
      treeDark: '#0b2928',
      treeMid: '#12413b',
      treeLit: '#1c5a4f',
      snowTint: 'rgba(244, 247, 255, 0.92)',
      underglowA: 'rgba(168, 85, 247, 0.50)',
      underglowB: 'rgba(250, 204, 21, 0.30)',
      beamColor: [248, 244, 255],
      ornaments: ['#fbbf24', '#f43f5e', '#c084fc', '#e2e8f0', '#fde68a']
    },
    aurora: {
      isLight: false,
      sky: ['#030d10', '#062024', '#0f1f2d'],
      horizonGlow: 'rgba(16, 185, 129, 0.24)',
      auroraA: 'rgba(16, 185, 129, 0.34)',
      auroraB: 'rgba(56, 189, 248, 0.22)',
      auroraC: 'rgba(244, 63, 94, 0.16)',
      ridgeFar: '#071a1d',
      ridgeNear: '#0b2528',
      iceTop: '#0d232a',
      iceBot: '#040d11',
      iceSheen: 'rgba(52, 211, 153, 0.20)',
      treeDark: '#072a1e',
      treeMid: '#0e4733',
      treeLit: '#186347',
      snowTint: 'rgba(236, 253, 245, 0.92)',
      underglowA: 'rgba(16, 185, 129, 0.48)',
      underglowB: 'rgba(244, 63, 94, 0.32)',
      beamColor: [240, 255, 250],
      ornaments: ['#f43f5e', '#fbbf24', '#34d399', '#fef08a', '#ffffff']
    },
    frost: {
      isLight: true,
      sky: ['#cfe0f5', '#e4eefb', '#f5f8fe'],
      horizonGlow: 'rgba(139, 92, 246, 0.16)',
      auroraA: 'rgba(139, 92, 246, 0.16)',
      auroraB: 'rgba(56, 189, 248, 0.16)',
      auroraC: 'rgba(244, 63, 94, 0.11)',
      ridgeFar: '#b8cbe4',
      ridgeNear: '#cad9ed',
      iceTop: '#dde7f6',
      iceBot: '#eef4fc',
      iceSheen: 'rgba(107, 33, 217, 0.14)',
      treeDark: '#16453a',
      treeMid: '#1f5e4d',
      treeLit: '#2c7761',
      snowTint: 'rgba(255, 255, 255, 0.96)',
      underglowA: 'rgba(107, 33, 217, 0.26)',
      underglowB: 'rgba(200, 30, 58, 0.20)',
      beamColor: [255, 248, 225],
      ornaments: ['#e11d48', '#d97706', '#7c3aed', '#0284c7', '#fbbf24']
    }
  };

  // Car asset metadata (headlight & badge anchor ratios in image space)
  const CAR_SPECS = {
    '07': {
      name: '极越 07',
      src: './assets/jiyue_07.webp',
      xraySrc: './assets/xray_07.webp',
      // Precisely calibrated to jiyue_07.webp Y-headlights & front DRL lip
      headlights: [
        { x: 0.196, y: 0.712, dirX: -0.92, dirY: 0.34, spread: 0.38 },
        { x: 0.089, y: 0.552, dirX: -0.96, dirY: 0.26, spread: 0.32 }
      ],
      drl: [
        { x: 0.088, y: 0.548 },
        { x: 0.132, y: 0.652 },
        { x: 0.205, y: 0.706 }
      ],
      scale: 0.45,
      yOffset: 0.025
    },
    '01': {
      name: '极越 01',
      src: './assets/jiyue_01.webp',
      xraySrc: null,
      // Precisely calibrated to jiyue_01.webp robotic Y-headlight clusters & front DRL bar
      headlights: [
        { x: 0.278, y: 0.592, dirX: -0.94, dirY: 0.22, spread: 0.36 },
        { x: 0.106, y: 0.556, dirX: -0.97, dirY: 0.16, spread: 0.30 }
      ],
      drl: [
        { x: 0.106, y: 0.542 },
        { x: 0.186, y: 0.562 },
        { x: 0.292, y: 0.570 }
      ],
      scale: 0.43,
      yOffset: 0.015
    }
  };

  // Built-in offline polyphonic Christmas Music Box tracks (MIDI note numbers, 0 = rest)
  const TRACKS = [
    {
      title: '铃儿响叮当',
      bpm: 138,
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
      bpm: 132,
      notes: [
        [67, 1], [72, 1], [72, 0.5], [74, 0.5], [72, 0.5], [71, 0.5], [69, 1], [69, 1],
        [69, 1], [74, 1], [74, 0.5], [76, 0.5], [74, 0.5], [72, 0.5], [71, 1], [67, 1],
        [67, 1], [76, 1], [76, 0.5], [77, 0.5], [76, 0.5], [74, 0.5], [72, 1], [69, 1],
        [67, 0.5], [67, 0.5], [69, 1], [74, 1], [71, 1], [72, 2], [0, 1]
      ]
    },
    {
      title: '平安夜',
      bpm: 92,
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
    lightShow: true,
    xray: false,
    xrayAlpha: 0,
    snowLevel: 1, // 0 = light, 1 = medium, 2 = blizzard
    pureMode: false,
    parallaxX: 0,
    targetParallaxX: 0,
    windBoost: 0,
    carFlashPulse: 0,
    treeWave: 0,
    beatEnergy: 0,
    eqLevels: [0.15, 0.25, 0.35, 0.25, 0.15],
    hostNowPlaying: null,
    simoTimer: null,
    pureHintTimer: null
  };

  // Preload official Jiyue images
  const images = {};
  function loadImage(key, src) {
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    images[key] = img;
  }
  loadImage('07', CAR_SPECS['07'].src);
  loadImage('01', CAR_SPECS['01'].src);
  loadImage('xray07', CAR_SPECS['07'].xraySrc);

  // Viewport & scene geometry cache
  let W = 1280;
  let H = 720;
  let DPR = 1;
  let carRect = { x: 0, y: 0, w: 0, h: 0 };
  let treeAnchor = { x: 0, y: 0, h: 0, w: 0 };

  // Offscreen reflection buffer (avoids any hard rectangular mask artifacts on the ice floor)
  const reflCanvas = document.createElement('canvas');
  const reflCtx = reflCanvas.getContext('2d');

  // Procedural elements
  const stars = [];
  const snowFlakes = [];
  const sparkles = [];
  const treeLights = [];

  function initStars() {
    stars.length = 0;
    for (let i = 0; i < 110; i++) {
      stars.push({
        x: Math.random(),
        y: Math.random() * 0.56,
        r: 0.7 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        speed: 0.8 + Math.random() * 2.2
      });
    }
  }

  function initTreeLights() {
    treeLights.length = 0;
    const count = 48;
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count; // 0 = top, 1 = bottom
      const spiral = t * Math.PI * 8.5;
      const spread = 0.08 + t * 0.44;
      treeLights.push({
        t,
        relX: Math.sin(spiral) * spread,
        relY: t,
        size: 2.6 + (1 - t * 0.3) * 2.4 + (i % 4 === 0 ? 1.8 : 0),
        colorIdx: i % 5,
        phase: Math.random() * Math.PI * 2,
        isBauble: i % 5 === 0
      });
    }
  }

  function initSnow() {
    snowFlakes.length = 0;
    const maxFlakes = 240;
    for (let i = 0; i < maxFlakes; i++) {
      const layer = i < 120 ? 0 : i < 200 ? 1 : 2;
      snowFlakes.push({
        x: Math.random() * W,
        y: Math.random() * H,
        layer,
        r: layer === 0 ? 1.1 + Math.random() * 1.0 : layer === 1 ? 2.1 + Math.random() * 1.4 : 4.2 + Math.random() * 3.4,
        vy: layer === 0 ? 18 + Math.random() * 16 : layer === 1 ? 36 + Math.random() * 24 : 60 + Math.random() * 36,
        vx: -10 + Math.random() * 20,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.8 + Math.random() * 1.4,
        alpha: layer === 0 ? 0.35 + Math.random() * 0.25 : layer === 1 ? 0.62 + Math.random() * 0.28 : 0.22 + Math.random() * 0.22,
        rot: Math.random() * Math.PI
      });
    }
  }

  function spawnSparkles(x, y, count = 22, paletteOverride = null) {
    const theme = THEMES[state.theme];
    const colors = paletteOverride || theme.ornaments;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 45 + Math.random() * 190;
      sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        size: 1.8 + Math.random() * 3.2,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.65,
        color: colors[i % colors.length]
      });
    }
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (snowFlakes.length === 0) initSnow();
  }

  // Web Audio polyphonic Celesta / Music Box synthesizer (zero external audio files)
  class ChristmasMusicBox {
    constructor() {
      this.ctx = null;
      this.playing = false;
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

    playChime(midi, durationSec = 0.65, gainPeak = 0.12) {
      const ac = this.ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const freq = this.midiToFreq(midi);

      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      master.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.55);
      master.connect(ac.destination);

      // Fundamental warm bell tone
      const osc1 = ac.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(master);

      // Celesta shimmer harmonic (2x octave + subtle 3x sparkle)
      const osc2 = ac.createOscillator();
      const g2 = ac.createGain();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);
      g2.gain.setValueAtTime(0.24, now);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc2.connect(g2);
      g2.connect(master);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + durationSec + 0.6);
      osc2.stop(now + 0.35);
    }

    playWelcomeChord() {
      [72, 76, 79, 84].forEach((n, idx) => {
        setTimeout(() => this.playChime(n, 0.5, 0.08), idx * 55);
      });
    }

    start() {
      this.ensureCtx();
      this.playing = true;
      this.scheduleNext();
      syncMusicUi();
    }

    stop() {
      this.playing = false;
      if (this.timer !== null) {
        clearTimeout(this.timer);
        this.timer = null;
      }
      syncMusicUi();
    }

    toggle() {
      if (this.playing) this.stop();
      else this.start();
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
        this.playChime(midi, (durMs / 1000) * 1.15, 0.11);
        // Gentle bass accompaniment on downbeats
        if (this.noteIdx % 4 === 0) {
          this.playChime(midi - 12, (durMs / 1000) * 1.6, 0.045);
        }
        state.beatEnergy = 1.0;
        const normPitch = Math.max(0, Math.min(4, Math.floor((midi - 66) / 4)));
        state.eqLevels[normPitch] = 1.0;
        state.eqLevels[(normPitch + 1) % 5] = Math.max(state.eqLevels[(normPitch + 1) % 5], 0.72);
      }

      this.noteIdx = (this.noteIdx + 1) % track.notes.length;
      this.timer = setTimeout(() => this.scheduleNext(), durMs);
    }
  }

  const musicBox = new ChristmasMusicBox();

  function syncMusicUi() {
    const track = TRACKS[musicBox.trackIdx];
    musicPillEl.classList.toggle('playing', musicBox.playing || Boolean(state.hostNowPlaying?.playing));
    musicPlayIcon.innerHTML = musicBox.playing
      ? '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>'
      : '<polygon points="8,5 19,12 8,19" />';

    if (musicBox.playing) {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = '圣诞八音盒 · 演奏中';
    } else if (state.hostNowPlaying && state.hostNowPlaying.title) {
      musicTitleEl.textContent = state.hostNowPlaying.title;
      musicSubEl.textContent = state.hostNowPlaying.artist
        ? `${state.hostNowPlaying.artist} · 手机同步`
        : '手机媒体同步';
    } else {
      musicTitleEl.textContent = track.title;
      musicSubEl.textContent = '圣诞八音盒 · 轻触播放';
    }
  }

  function showSimo(message, durationMs = 3600) {
    simoTextEl.textContent = message;
    simoBubbleEl.classList.add('visible');
    if (state.simoTimer !== null) clearTimeout(state.simoTimer);
    state.simoTimer = setTimeout(() => {
      simoBubbleEl.classList.remove('visible');
    }, durationMs);
  }

  // Real-time clock & holiday status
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
      let targetYear = now.getFullYear();
      const target = new Date(targetYear, 11, 25);
      if (now > target) target.setFullYear(targetYear + 1);
      const diffDays = Math.ceil((target.getTime() - now.getTime()) / 86400000);
      holidayPillEl.textContent = `距圣诞 ${diffDays} 天`;
    }
  }

  // Optional JY Cast host now-playing sync (graceful no-op when opened standalone)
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
      // Standalone preview or offline mode — silently ignore
    }
  }

  // =========================================================================
  // Canvas Rendering Pipeline (60fps GPU-friendly 2D)
  // =========================================================================

  function drawSkyAndAurora(t, theme) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    skyGrad.addColorStop(0, theme.sky[0]);
    skyGrad.addColorStop(0.55, theme.sky[1]);
    skyGrad.addColorStop(1, theme.sky[2]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle moon halo on upper left-center
    const moonX = W * 0.22 - state.parallaxX * 14;
    const moonY = H * 0.20;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, Math.min(W, H) * 0.28);
    moonHalo.addColorStop(0, theme.isLight ? 'rgba(255,255,255,0.72)' : 'rgba(241,245,255,0.22)');
    moonHalo.addColorStop(0.35, theme.horizonGlow);
    moonHalo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = moonHalo;
    ctx.fillRect(0, 0, W, H * 0.68);

    // Twinkling stars (visible in dark themes)
    if (!theme.isLight) {
      for (let i = 0; i < stars.length; i++) {
        const s = stars[i];
        const tw = 0.45 + 0.55 * Math.sin(t * s.speed + s.phase);
        ctx.fillStyle = `rgba(248, 250, 255, ${(tw * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * W - state.parallaxX * 10, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Volumetric Nordic Aurora Ribbons (double-curved feathered ribbons, zero horizontal cut lines)
    ctx.save();
    ctx.globalCompositeOperation = theme.isLight ? 'source-over' : 'screen';
    const bands = [
      { color: theme.auroraA, yBase: H * 0.24, amp: 32, freq: 0.0020, speed: 0.32, halfH: H * 0.14 },
      { color: theme.auroraB, yBase: H * 0.31, amp: 24, freq: 0.0026, speed: -0.24, halfH: H * 0.12 },
      { color: theme.auroraC, yBase: H * 0.19, amp: 20, freq: 0.0017, speed: 0.38, halfH: H * 0.09 }
    ];
    const boost = 1 + state.beatEnergy * 0.3 + (state.lightShow ? 0.14 : 0);
    for (let b = 0; b < bands.length; b++) {
      const band = bands[b];
      const topY = band.yBase - band.halfH - band.amp * boost;
      const botY = band.yBase + band.halfH + band.amp * boost;
      const grad = ctx.createLinearGradient(0, topY, 0, botY);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.28, band.color);
      grad.addColorStop(0.55, band.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      const step = 48;
      const topPts = [];
      const botPts = [];
      for (let x = 0; x <= W + step; x += step) {
        const w1 =
          Math.sin(x * band.freq + t * band.speed + b * 1.4) * band.amp * boost +
          Math.cos(x * band.freq * 0.55 - t * 0.22) * (band.amp * 0.45);
        const thickness = band.halfH * (0.78 + 0.24 * Math.sin(x * 0.0016 + t * 0.25 + b));
        topPts.push([x, band.yBase + w1 - thickness]);
        botPts.push([x, band.yBase + w1 + thickness]);
      }
      ctx.moveTo(topPts[0][0], topPts[0][1]);
      for (let i = 1; i < topPts.length; i++) ctx.lineTo(topPts[i][0], topPts[i][1]);
      for (let i = botPts.length - 1; i >= 0; i--) ctx.lineTo(botPts[i][0], botPts[i][1]);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  function drawMountainAndFloor(horizonY, theme) {
    // Distant snow ridge
    ctx.fillStyle = theme.ridgeFar;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= W + 60; x += 60) {
      const px = x + state.parallaxX * 18;
      const peak =
        Math.sin(px * 0.0024) * 34 +
        Math.cos(px * 0.0061 + 1.1) * 18 +
        Math.sin(px * 0.011) * 8;
      ctx.lineTo(x, horizonY - 38 - Math.abs(peak));
    }
    ctx.lineTo(W, horizonY);
    ctx.closePath();
    ctx.fill();

    // Near pine-silhouette ridge
    ctx.fillStyle = theme.ridgeNear;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= W + 24; x += 24) {
      const px = x + state.parallaxX * 26;
      const hill = Math.sin(px * 0.0032 + 2.2) * 16 + 14;
      const spire = ((Math.abs(Math.floor(px / 24)) * 17) % 13) * 1.4;
      ctx.lineTo(x, horizonY - hill - spire);
    }
    ctx.lineTo(W, horizonY);
    ctx.closePath();
    ctx.fill();

    // Reflective Frozen Ice Floor
    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, H);
    floorGrad.addColorStop(0, theme.iceTop);
    floorGrad.addColorStop(0.55, theme.iceBot);
    floorGrad.addColorStop(1, theme.iceBot);
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, W, H - horizonY);

    // Subtle horizon frost mist
    const mistGrad = ctx.createLinearGradient(0, horizonY - 26, 0, horizonY + 42);
    mistGrad.addColorStop(0, 'rgba(0,0,0,0)');
    mistGrad.addColorStop(0.5, theme.iceSheen);
    mistGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(0, horizonY - 26, W, 68);
  }

  function drawJiyueStarTopper(cx, cy, size, t, theme) {
    ctx.save();
    ctx.translate(cx, cy);

    // Warm golden-violet radial crown halo
    const pulse = 0.85 + 0.18 * Math.sin(t * 2.8) + state.beatEnergy * 0.25;
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, size * 2.6 * pulse);
    halo.addColorStop(0, 'rgba(255, 250, 220, 0.95)');
    halo.addColorStop(0.32, 'rgba(250, 204, 21, 0.45)');
    halo.addColorStop(0.68, theme.isLight ? 'rgba(107, 33, 217, 0.16)' : 'rgba(168, 85, 247, 0.28)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, size * 2.6 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // 4-point crisp star flare
    ctx.strokeStyle = 'rgba(255, 248, 220, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-size * 1.45, 0);
    ctx.lineTo(size * 1.45, 0);
    ctx.moveTo(0, -size * 1.45);
    ctx.lineTo(0, size * 1.45);
    ctx.stroke();

    // Authentic Jiyue Wing Emblem Silhouette as Star Topper
    const s = (size * 1.4) / 600;
    ctx.scale(s, s);
    ctx.translate(-512, -550);

    // Top optical arc
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(372, 338);
    ctx.quadraticCurveTo(512, 248, 652, 338);
    ctx.stroke();

    // Jiyue V-Wing
    const wingGrad = ctx.createLinearGradient(220, 440, 800, 740);
    wingGrad.addColorStop(0, '#fffbeb');
    wingGrad.addColorStop(0.5, '#fde047');
    wingGrad.addColorStop(1, '#f59e0b');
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
  }

  function drawChristmasTree(horizonY, t, theme) {
    const cx = W * 0.77 + state.parallaxX * 36;
    const baseY = horizonY + H * 0.085;
    const treeH = Math.min(H * 0.56, W * 0.28);
    const treeW = treeH * 0.62;
    const topY = baseY - treeH;

    treeAnchor = { x: cx, y: topY, h: treeH, w: treeW };

    // Soft tree reflection on frozen ice
    ctx.save();
    ctx.globalAlpha = theme.isLight ? 0.18 : 0.26;
    const refGrad = ctx.createLinearGradient(cx, baseY, cx, baseY + treeH * 0.45);
    refGrad.addColorStop(0, theme.treeMid);
    refGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = refGrad;
    ctx.beginPath();
    ctx.moveTo(cx - treeW * 0.48, baseY + 6);
    ctx.lineTo(cx + treeW * 0.48, baseY + 6);
    ctx.lineTo(cx, baseY + treeH * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Soft feathered warm tree pool light on snow (zero hard oval rim)
    ctx.save();
    ctx.translate(cx, baseY + 12);
    ctx.scale(1, 0.28);
    const poolR = treeW * 1.15;
    const pool = ctx.createRadialGradient(0, 0, 8, 0, 0, poolR);
    pool.addColorStop(0, theme.isLight ? 'rgba(250, 204, 21, 0.22)' : 'rgba(250, 204, 21, 0.24)');
    pool.addColorStop(0.32, theme.isLight ? 'rgba(139, 92, 246, 0.14)' : 'rgba(139, 92, 246, 0.24)');
    pool.addColorStop(0.68, theme.isLight ? 'rgba(139, 92, 246, 0.04)' : 'rgba(139, 92, 246, 0.07)');
    pool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.arc(0, 0, poolR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sculpted Trunk
    ctx.fillStyle = '#3b2416';
    ctx.fillRect(cx - treeW * 0.065, baseY - treeH * 0.08, treeW * 0.13, treeH * 0.11);

    // 6 Volumetric Evergreen Tiers with snow-dusted bough tips
    const tiers = 6;
    for (let i = 0; i < tiers; i++) {
      const f0 = i / tiers;
      const f1 = (i + 1.35) / tiers;
      const yTop = topY + f0 * treeH * 0.82;
      const yBot = topY + Math.min(1, f1) * treeH * 0.92;
      const halfW = treeW * (0.14 + f0 * 0.39);

      const boughGrad = ctx.createLinearGradient(cx - halfW, yTop, cx + halfW, yBot);
      boughGrad.addColorStop(0, theme.treeDark);
      boughGrad.addColorStop(0.55, theme.treeMid);
      boughGrad.addColorStop(1, theme.treeLit);

      ctx.fillStyle = boughGrad;
      ctx.beginPath();
      ctx.moveTo(cx, yTop);
      ctx.quadraticCurveTo(cx - halfW * 0.52, (yTop + yBot) * 0.54, cx - halfW, yBot);
      // Scalloped pine edge
      const lobes = 4 + i;
      for (let k = 0; k < lobes; k++) {
        const lx1 = cx - halfW + ((k + 0.5) / lobes) * (halfW * 2);
        const lx2 = cx - halfW + ((k + 1) / lobes) * (halfW * 2);
        ctx.quadraticCurveTo(lx1, yBot + 10 + (k % 2) * 4, lx2, yBot);
      }
      ctx.quadraticCurveTo(cx + halfW * 0.52, (yTop + yBot) * 0.54, cx, yTop);
      ctx.closePath();
      ctx.fill();

      // Delicate snow dusting along upper scalloped tips
      ctx.strokeStyle = theme.isLight ? 'rgba(255,255,255,0.85)' : 'rgba(226, 232, 240, 0.42)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - halfW * 0.86, yBot - 2);
      ctx.quadraticCurveTo(cx, yBot + 9, cx + halfW * 0.86, yBot - 2);
      ctx.stroke();
    }

    // Golden Silk Ribbon Spiral Garland
    ctx.save();
    ctx.strokeStyle = theme.isLight ? 'rgba(217, 119, 6, 0.55)' : 'rgba(253, 224, 71, 0.42)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let step = 0; step <= 80; step++) {
      const f = step / 80;
      const ang = f * Math.PI * 5.2;
      const gx = cx + Math.sin(ang) * treeW * (0.05 + f * 0.41);
      const gy = topY + f * treeH * 0.88 + Math.cos(ang) * 5;
      if (step === 0) ctx.moveTo(gx, gy);
      else ctx.lineTo(gx, gy);
    }
    ctx.stroke();
    ctx.restore();

    // Twinkling Fairy Lights & Metallic Baubles
    for (let i = 0; i < treeLights.length; i++) {
      const l = treeLights[i];
      const lx = cx + l.relX * treeW;
      const ly = topY + 14 + l.relY * (treeH * 0.86);
      const color = theme.ornaments[l.colorIdx % theme.ornaments.length];

      // Interactive cascade wave from bottom to top
      let waveGlow = 0;
      if (state.treeWave > 0) {
        const wavePos = 1 - state.treeWave; // travels 1 -> 0
        const dist = Math.abs(l.relY - wavePos);
        if (dist < 0.16) waveGlow = (1 - dist / 0.16) * 1.4;
      }

      const twinkle = 0.5 + 0.5 * Math.sin(t * (state.lightShow ? 4.2 : 2.1) + l.phase);
      const intensity = Math.min(1.6, 0.55 + twinkle * 0.55 + state.beatEnergy * 0.35 + waveGlow);

      // Bokeh halo
      const rad = l.size * (2.6 + intensity * 1.4);
      const g = ctx.createRadialGradient(lx, ly, 0.5, lx, ly, rad);
      g.addColorStop(0, color);
      g.addColorStop(0.45, color + '55');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, rad, 0, Math.PI * 2);
      ctx.fill();

      // Core bulb / glossy ornament
      ctx.fillStyle = l.isBauble ? color : '#fffbeb';
      ctx.beginPath();
      ctx.arc(lx, ly, l.isBauble ? l.size * 1.15 : l.size * 0.65, 0, Math.PI * 2);
      ctx.fill();

      if (l.isBauble) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.arc(lx - l.size * 0.35, ly - l.size * 0.35, l.size * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Jiyue Signature Wing Star Topper at crown
    drawJiyueStarTopper(cx, topY - 4, Math.max(18, treeW * 0.088), t, theme);
  }

  function drawJiyueHeroVehicle(horizonY, t, theme) {
    const spec = CAR_SPECS[state.car];
    const img = images[state.car];
    if (!img || !img.complete || img.naturalWidth <= 0) return;

    const targetW = Math.min(W * spec.scale, H * 0.96);
    const aspect = img.naturalHeight / img.naturalWidth;
    const drawW = targetW;
    const drawH = drawW * aspect;

    const cx = W * 0.38 + state.parallaxX * 48;
    const baseY = horizonY + H * (0.145 + spec.yOffset);
    const x = cx - drawW * 0.5;
    const y = baseY - drawH;
    carRect = { x, y, w: drawW, h: drawH };

    // 1. Soft Feathered Festive Underglow (true elliptical radial fade, zero cylindrical edge)
    const showPulse = state.lightShow
      ? 0.72 + 0.28 * Math.sin(t * 2.4) + state.beatEnergy * 0.32
      : 0.55;
    ctx.save();
    ctx.translate(cx, baseY - drawH * 0.04);
    ctx.scale(1, 0.28);
    ctx.globalAlpha = Math.min(1, showPulse + state.carFlashPulse * 0.45);
    const underR = drawW * 0.66;
    const underGrad = ctx.createRadialGradient(0, 0, drawW * 0.06, 0, 0, underR);
    underGrad.addColorStop(0, theme.underglowA);
    underGrad.addColorStop(0.42, theme.underglowB);
    underGrad.addColorStop(0.75, theme.isLight ? 'rgba(107, 33, 217, 0.04)' : 'rgba(168, 85, 247, 0.06)');
    underGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = underGrad;
    ctx.beginPath();
    ctx.arc(0, 0, underR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. Smooth Alpha-Masked Frosted Ice Mirror Reflection (zero rectangular cutout artifacts)
    const targetXray = state.xray && state.car === '07' ? 1 : 0;
    state.xrayAlpha += (targetXray - state.xrayAlpha) * 0.1;

    const rw = Math.max(1, Math.round(drawW));
    const rh = Math.max(1, Math.round(drawH * 0.42));
    if (reflCtx && rw > 4 && rh > 4) {
      if (reflCanvas.width !== rw || reflCanvas.height !== rh) {
        reflCanvas.width = rw;
        reflCanvas.height = rh;
      }
      reflCtx.clearRect(0, 0, rw, rh);
      reflCtx.save();
      reflCtx.translate(0, rh);
      reflCtx.scale(1, -0.42);
      reflCtx.globalAlpha = 1;
      reflCtx.drawImage(img, 0, -drawH * 0.08, rw, drawH);
      reflCtx.restore();

      reflCtx.globalCompositeOperation = 'destination-in';
      const alphaGrad = reflCtx.createLinearGradient(0, 0, 0, rh);
      alphaGrad.addColorStop(0, `rgba(255,255,255,${theme.isLight ? 0.16 : 0.24})`);
      alphaGrad.addColorStop(0.55, `rgba(255,255,255,${theme.isLight ? 0.04 : 0.07})`);
      alphaGrad.addColorStop(1, 'rgba(255,255,255,0)');
      reflCtx.fillStyle = alphaGrad;
      reflCtx.fillRect(0, 0, rw, rh);
      reflCtx.globalCompositeOperation = 'source-over';

      ctx.save();
      ctx.globalAlpha = 1 - state.xrayAlpha * 0.7;
      ctx.drawImage(reflCanvas, x, baseY - drawH * 0.08, drawW, drawH * 0.42);
      ctx.restore();
    }

    // 3. Soft Ground Contact Shadow (feathered oval)
    ctx.save();
    ctx.translate(cx, baseY - drawH * 0.075);
    ctx.scale(1, 0.22);
    const shR = drawW * 0.46;
    const shadowGrad = ctx.createRadialGradient(0, 0, drawW * 0.08, 0, 0, shR);
    shadowGrad.addColorStop(0, theme.isLight ? 'rgba(15, 23, 42, 0.30)' : 'rgba(0, 0, 0, 0.66)');
    shadowGrad.addColorStop(0.65, theme.isLight ? 'rgba(15, 23, 42, 0.10)' : 'rgba(0, 0, 0, 0.22)');
    shadowGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.arc(0, 0, shR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Crisp Official Jiyue Vehicle Studio Render (smoothly cross-dissolves into clean X-Ray side showcase when active)
    if (1 - state.xrayAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = 1 - state.xrayAlpha;
      ctx.drawImage(img, x, y, drawW, drawH);
      ctx.restore();
    }

    // 5. Jiyue 07 X-Ray Christmas Energy Showcase (clean standalone side-profile chassis without double-wheel ghosting)
    if (state.xrayAlpha > 0.01 && images.xray07 && images.xray07.complete && images.xray07.naturalWidth > 0) {
      const xrAspect = images.xray07.naturalHeight / images.xray07.naturalWidth;
      const xrW = drawW * 1.06;
      const xrH = xrW * xrAspect;
      const xrX = cx - xrW * 0.5;
      const xrY = baseY - xrH - drawH * 0.04;

      ctx.save();
      ctx.globalAlpha = state.xrayAlpha;
      // In dark themes invert-screen / crisp luminous glow; in light theme clean technical illustration
      if (!theme.isLight) {
        ctx.filter = 'invert(1) brightness(1.08) contrast(1.12)';
        ctx.globalCompositeOperation = 'screen';
      } else {
        ctx.globalCompositeOperation = 'multiply';
      }
      ctx.drawImage(images.xray07, xrX, xrY, xrW, xrH);
      ctx.filter = 'none';

      // Animated Christmas Gold + Jiyue Violet Energy Pulse flowing across the battery pack
      const scanPos = (t * 0.42) % 1;
      const packLeft = xrX + xrW * 0.28;
      const packRight = xrX + xrW * 0.72;
      const packY = xrY + xrH * 0.67;
      const scanX = packLeft + scanPos * (packRight - packLeft);

      ctx.globalCompositeOperation = 'screen';
      const packBar = ctx.createLinearGradient(packLeft, packY, packRight, packY);
      packBar.addColorStop(0, 'rgba(168, 85, 247, 0.22)');
      packBar.addColorStop(Math.max(0.05, scanPos - 0.14), 'rgba(168, 85, 247, 0.35)');
      packBar.addColorStop(scanPos, 'rgba(253, 224, 71, 0.92)');
      packBar.addColorStop(Math.min(0.95, scanPos + 0.14), 'rgba(244, 63, 94, 0.42)');
      packBar.addColorStop(1, 'rgba(168, 85, 247, 0.22)');
      ctx.fillStyle = packBar;
      ctx.beginPath();
      ctx.roundRect(packLeft, packY - xrH * 0.075, packRight - packLeft, xrH * 0.14, 12);
      ctx.fill();

      const energyGlow = ctx.createRadialGradient(scanX, packY, 4, scanX, packY, xrW * 0.18);
      energyGlow.addColorStop(0, 'rgba(253, 224, 71, 0.78)');
      energyGlow.addColorStop(0.45, 'rgba(168, 85, 247, 0.42)');
      energyGlow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = energyGlow;
      ctx.beginPath();
      ctx.ellipse(scanX, packY, xrW * 0.18, xrH * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Interactive Jiyue AI Pixel Headlights & Through-Line DRL Beams (fades cleanly during X-Ray view)
    if (1 - state.xrayAlpha > 0.05) {
      const lightIntensity =
        (state.lightShow ? 0.85 + 0.32 * Math.sin(t * 3.1) : 0.52) +
        state.carFlashPulse * 0.95 +
        state.beatEnergy * 0.35;
      const clampedI = Math.min(1.6, lightIntensity);

      ctx.save();
      ctx.globalAlpha = 1 - state.xrayAlpha;
      ctx.globalCompositeOperation = theme.isLight ? 'source-over' : 'screen';
      const [br, bg, bb] = theme.beamColor;

      for (let i = 0; i < spec.headlights.length; i++) {
        const hl = spec.headlights[i];
        const hx = x + hl.x * drawW;
        const hy = y + hl.y * drawH;
        const beamLen = drawW * (0.46 + clampedI * 0.16);
        const endX = hx + hl.dirX * beamLen;
        const endY = hy + hl.dirY * beamLen;
        const spreadPx = beamLen * hl.spread;

        // Volumetric headlight cone
        const coneGrad = ctx.createLinearGradient(hx, hy, endX, endY);
        const coneAlpha = (theme.isLight ? 0.16 : 0.38) * Math.min(1.25, clampedI);
        coneGrad.addColorStop(0, `rgba(${br},${bg},${bb},${coneAlpha.toFixed(3)})`);
        coneGrad.addColorStop(0.45, `rgba(192,132,252,${(coneAlpha * 0.48).toFixed(3)})`);
        coneGrad.addColorStop(1, 'rgba(0,0,0,0)');

        ctx.fillStyle = coneGrad;
        ctx.beginPath();
        ctx.moveTo(hx, hy);
        ctx.lineTo(endX - hl.dirY * spreadPx, endY + hl.dirX * spreadPx * 0.52);
        ctx.lineTo(endX + hl.dirY * spreadPx * 0.38, endY - hl.dirX * spreadPx * 0.32);
        ctx.closePath();
        ctx.fill();

        // Crisp headlight pixel star hotspot
        const flareR = 18 + clampedI * 18;
        const flare = ctx.createRadialGradient(hx, hy, 1, hx, hy, flareR);
        flare.addColorStop(0, `rgba(255,255,255,${Math.min(1, 0.92 * clampedI).toFixed(3)})`);
        flare.addColorStop(0.32, `rgba(216,180,254,${Math.min(0.9, 0.55 * clampedI).toFixed(3)})`);
        flare.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(hx, hy, flareR, 0, Math.PI * 2);
        ctx.fill();
      }

      // Sweeping Jiyue Front DRL Lightbar Shimmer
      if (spec.drl.length >= 2) {
        const sweep = (Math.sin(t * 2.6) + 1) * 0.5;
        const p0 = { x: x + spec.drl[0].x * drawW, y: y + spec.drl[0].y * drawH };
        const p1 = { x: x + spec.drl[1].x * drawW, y: y + spec.drl[1].y * drawH };
        const p2 = { x: x + spec.drl[2].x * drawW, y: y + spec.drl[2].y * drawH };

        const drlGrad = ctx.createLinearGradient(p0.x, p0.y, p2.x, p2.y);
        drlGrad.addColorStop(0, 'rgba(255,255,255,0.34)');
        drlGrad.addColorStop(Math.max(0.08, Math.min(0.92, sweep)), 'rgba(255,255,255,1)');
        drlGrad.addColorStop(1, 'rgba(192,132,252,0.38)');

        ctx.strokeStyle = drlGrad;
        ctx.lineWidth = 3.4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawSnowAndSparkles(dt, t, theme) {
    const activeCounts = [75, 160, 240];
    const limit = activeCounts[state.snowLevel] || 160;
    const speedMult = state.snowLevel === 2 ? 1.55 : state.snowLevel === 0 ? 0.72 : 1.0;

    ctx.fillStyle = theme.snowTint;
    for (let i = 0; i < limit; i++) {
      const f = snowFlakes[i];
      f.y += f.vy * speedMult * dt;
      f.x += (f.vx + Math.sin(t * f.swaySpeed + f.swayPhase) * 18 + state.windBoost) * dt;
      f.rot += dt * 0.6;

      if (f.y > H + 12) {
        f.y = -12;
        f.x = Math.random() * W;
      }
      if (f.x < -16) f.x = W + 14;
      if (f.x > W + 16) f.x = -14;

      ctx.globalAlpha = theme.isLight ? Math.min(0.95, f.alpha * 1.15) : f.alpha;

      if (f.layer === 1 && f.r > 2.8) {
        // Crisp 6-spoke crystal snowflake
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.strokeStyle = theme.snowTint;
        ctx.lineWidth = 1.1;
        for (let a = 0; a < 3; a++) {
          ctx.beginPath();
          ctx.moveTo(-f.r, 0);
          ctx.lineTo(f.r, 0);
          ctx.stroke();
          ctx.rotate(Math.PI / 3);
        }
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Interactive Stardust Sparkles (crisp 4-point star flares + saturated contrast in Light mode)
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const p = sparkles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        sparkles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      const alpha = 1 - p.life / p.maxLife;
      const r = p.size * alpha + 1.1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 2.2, p.y);
      ctx.lineTo(p.x + r * 2.2, p.y);
      ctx.moveTo(p.x, p.y - r * 2.2);
      ctx.lineTo(p.x, p.y + r * 2.2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Main 60fps loop
  let lastTs = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const t = now / 1000;
    const theme = THEMES[state.theme];

    // Smooth physics decay
    state.parallaxX += (state.targetParallaxX - state.parallaxX) * 0.08;
    state.windBoost *= Math.pow(0.25, dt);
    state.carFlashPulse = Math.max(0, state.carFlashPulse - dt * 1.45);
    state.beatEnergy = Math.max(0, state.beatEnergy - dt * 2.4);
    if (state.treeWave > 0) {
      state.treeWave = Math.max(0, state.treeWave - dt * 0.72);
    }

    // Update subtle music equalizer bars
    for (let i = 0; i < eqSpans.length; i++) {
      if (musicBox.playing || state.hostNowPlaying?.playing) {
        const idleRipple = 0.22 + 0.16 * Math.sin(t * 4.5 + i * 1.1);
        state.eqLevels[i] = Math.max(idleRipple, state.eqLevels[i] - dt * 2.2);
      } else {
        state.eqLevels[i] += (0.22 - state.eqLevels[i]) * 0.15;
      }
      eqSpans[i].style.transform = `scaleY(${(0.35 + state.eqLevels[i] * 3.1).toFixed(2)})`;
    }

    const horizonY = H * 0.66;
    drawSkyAndAurora(t, theme);
    drawMountainAndFloor(horizonY, theme);
    drawChristmasTree(horizonY, t, theme);
    drawJiyueHeroVehicle(horizonY, t, theme);
    drawSnowAndSparkles(dt, t, theme);

    requestAnimationFrame(frame);
  }

  // =========================================================================
  // Interactions & Controls
  // =========================================================================

  function setCar(carId) {
    state.car = carId === '01' ? '01' : '07';
    carButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.car === state.car));
    if (state.car !== '07' && state.xray) {
      state.xray = false;
      btnXray.classList.remove('active');
    }
    state.carFlashPulse = 0.9;
    updateClock();
    showSimo(`已切换至 ${CAR_SPECS[state.car].name} · 圣诞雪夜模式`);
  }

  function setTheme(themeId) {
    if (!THEMES[themeId]) return;
    state.theme = themeId;
    document.body.classList.remove('theme-violet', 'theme-aurora', 'theme-frost');
    document.body.classList.add(`theme-${themeId}`);
    themeButtons.forEach((btn) => btn.classList.toggle('active', btn.dataset.theme === themeId));
    const names = { violet: '极夜紫金', aurora: '极光圣诞', frost: '冰透雪境' };
    showSimo(`氛围已切换：${names[themeId]}`);
  }

  function togglePureMode(force) {
    state.pureMode = typeof force === 'boolean' ? force : !state.pureMode;
    document.body.classList.toggle('pure-mode', state.pureMode);
    btnPure.classList.toggle('active', state.pureMode);
    if (state.pureMode) {
      pureHintEl.classList.add('show');
      if (state.pureHintTimer !== null) clearTimeout(state.pureHintTimer);
      state.pureHintTimer = setTimeout(() => pureHintEl.classList.remove('show'), 2600);
    } else {
      pureHintEl.classList.remove('show');
    }
  }

  carButtons.forEach((btn) => {
    btn.addEventListener('click', () => setCar(btn.dataset.car));
  });

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => setTheme(btn.dataset.theme));
  });

  btnLightShow.classList.add('active');
  btnLightShow.addEventListener('click', () => {
    state.lightShow = !state.lightShow;
    btnLightShow.classList.toggle('active', state.lightShow);
    if (state.lightShow) {
      state.carFlashPulse = 1.0;
      state.treeWave = 1.0;
      musicBox.playWelcomeChord();
      showSimo('极越圣诞灯语秀已开启');
    } else {
      showSimo('灯语秀已切换为常亮模式');
    }
  });

  btnXray.addEventListener('click', () => {
    if (state.car !== '07') {
      setCar('07');
    }
    state.xray = !state.xray;
    btnXray.classList.toggle('active', state.xray);
    showSimo(state.xray ? '极越 07 透视能量视界已开启' : '已返回外观实景');
  });

  const snowLabels = ['雪量 · 轻雪', '雪量 · 瑞雪', '雪量 · 漫雪'];
  btnSnow.addEventListener('click', () => {
    state.snowLevel = (state.snowLevel + 1) % 3;
    btnSnow.textContent = snowLabels[state.snowLevel];
  });

  btnPure.addEventListener('click', () => togglePureMode(true));

  musicPlayBtn.addEventListener('click', () => {
    musicBox.toggle();
    if (musicBox.playing) {
      showSimo(`正在演奏：${TRACKS[musicBox.trackIdx].title}`);
    }
  });

  musicNextBtn.addEventListener('click', () => {
    musicBox.nextTrack();
    showSimo(`已切换曲目：${TRACKS[musicBox.trackIdx].title}`);
  });

  // Gift Box Easter Eggs
  const giftSurprises = [
    () => {
      state.lightShow = true;
      btnLightShow.classList.add('active');
      state.carFlashPulse = 1.1;
      state.treeWave = 1.0;
      musicBox.playWelcomeChord();
      showSimo('礼盒惊喜 · 极越迎宾灯语秀已点亮', 4200);
    },
    () => {
      setTheme('aurora');
      state.treeWave = 1.0;
      musicBox.playChime(84, 0.8, 0.11);
      showSimo('礼盒惊喜 · 北欧极光降临座舱', 4200);
    },
    () => {
      state.snowLevel = 2;
      btnSnow.textContent = snowLabels[2];
      musicBox.playChime(79, 0.8, 0.11);
      if (!musicBox.playing) musicBox.start();
      showSimo('礼盒惊喜 · 瑞雪漫天与八音盒已开启', 4200);
    }
  ];

  giftButtons.forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      const idx = Number(btn.dataset.gift || 0);
      btn.classList.add('opened');
      setTimeout(() => btn.classList.remove('opened'), 1400);
      const rect = btn.getBoundingClientRect();
      const burstColors = THEMES[state.theme].isLight
        ? ['#e11d48', '#d97706', '#7c3aed', '#059669']
        : ['#fde047', '#f43f5e', '#c084fc', '#ffffff'];
      spawnSparkles(rect.left + rect.width / 2, rect.top + 8, 36, burstColors);
      giftSurprises[idx % giftSurprises.length]();
      ev.stopPropagation();
    });
  });

  // Canvas Pointer Drag (2.5D parallax + wind gusts) & Tap Interactions (car / tree / sky)
  let dragging = false;
  let dragStartX = 0;
  let dragMoved = false;

  canvas.addEventListener('pointerdown', (ev) => {
    dragging = true;
    dragStartX = ev.clientX;
    dragMoved = false;
  });

  canvas.addEventListener('pointermove', (ev) => {
    if (!dragging) return;
    const dx = ev.clientX - dragStartX;
    if (Math.abs(dx) > 8) dragMoved = true;
    state.targetParallaxX = Math.max(-1, Math.min(1, dx / (W * 0.35)));
    state.windBoost = Math.max(-240, Math.min(240, dx * 0.75));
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
      const hitCar =
        x >= carRect.x && x <= carRect.x + carRect.w && y >= carRect.y && y <= carRect.y + carRect.h;
      const hitTree =
        x >= treeAnchor.x - treeAnchor.w * 0.55 &&
        x <= treeAnchor.x + treeAnchor.w * 0.55 &&
        y >= treeAnchor.y - 24 &&
        y <= treeAnchor.y + treeAnchor.h + 16;

      if (hitCar) {
        state.carFlashPulse = 1.15;
        spawnSparkles(x, y, 26);
        musicBox.playWelcomeChord();
        const greetings = [
          'Hi SIMO · 圣诞快乐，一路平安',
          `${CAR_SPECS[state.car].name} 迎宾灯语已响应`,
          '愿今晚星光与雪色伴你同行'
        ];
        showSimo(greetings[Math.floor(Math.random() * greetings.length)]);
      } else if (hitTree) {
        state.treeWave = 1.0;
        spawnSparkles(treeAnchor.x, treeAnchor.y, 34, ['#fde047', '#ffffff', '#c084fc']);
        musicBox.playChime(84, 0.7, 0.1);
        showSimo('极越星冠圣诞树已点亮');
      } else {
        spawnSparkles(x, y, 18);
      }
    }
  }

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => {
    dragging = false;
    state.targetParallaxX = 0;
  });

  // Boot
  initStars();
  initTreeLights();
  resize();
  window.addEventListener('resize', resize, { passive: true });
  updateClock();
  syncMusicUi();
  setInterval(updateClock, 15000);
  void pollHostNowPlaying();
  setInterval(pollHostNowPlaying, 12000);
  setTimeout(() => showSimo('Hi SIMO · 圣诞快乐，轻触车辆或礼盒体验彩蛋', 4200), 650);
  requestAnimationFrame(frame);
})();
