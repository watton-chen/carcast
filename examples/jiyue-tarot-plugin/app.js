(() => {
  'use strict';

  const DATA = window.JIYUE_TAROT_DATA;
  if (!DATA) return;

  const STORAGE_HISTORY_KEY = 'jy_tarot_3_history_v1';
  const STORAGE_THEME_KEY = 'jy_tarot_3_theme_v1';
  const MAX_HISTORY = 14;
  const CARD_BACK_REL = './assets/card_back.jpg';

  // Preserve host query params (e.g. ?pin=xxxx) for all plugin static image assets
  function assetUrl(relPath) {
    try {
      const u = new URL(relPath, window.location.href);
      const curParams = new URLSearchParams(window.location.search);
      const pin = curParams.get('pin');
      if (pin && !u.searchParams.has('pin')) {
        u.searchParams.set('pin', pin);
      }
      return u.toString();
    } catch {
      return relPath;
    }
  }

  function preloadImage(relPath) {
    const im = new Image();
    im.decoding = 'async';
    im.src = assetUrl(relPath);
  }

  // DOM refs
  const realmCanvas = document.getElementById('realmCanvas');
  const ctx = realmCanvas.getContext('2d', { alpha: false });
  const brandClockEl = document.getElementById('brandClock');
  const simoIslandEl = document.getElementById('simoIsland');
  const simoTextEl = document.getElementById('simoText');
  const btnSound = document.getElementById('btnSound');
  const btnSoundLabel = document.getElementById('btnSoundLabel');
  const btnTheme = document.getElementById('btnTheme');
  const btnThemeLabel = document.getElementById('btnThemeLabel');
  const btnHistory = document.getElementById('btnHistory');
  const historyCountEl = document.getElementById('historyCount');

  const sceneHome = document.getElementById('sceneHome');
  const scenePick = document.getElementById('scenePick');
  const sceneReading = document.getElementById('sceneReading');

  const heroCardPreview = document.getElementById('heroCardPreview');
  const topicGrid = document.getElementById('topicGrid');
  const promptChips = document.getElementById('promptChips');
  const questionInput = document.getElementById('questionInput');
  const spreadGrid = document.getElementById('spreadGrid');
  const btnStartShuffle = document.getElementById('btnStartShuffle');
  const btnQuickDaily = document.getElementById('btnQuickDaily');

  const pickStatusPill = document.getElementById('pickStatusPill');
  const selectedSlotsEl = document.getElementById('selectedSlots');
  const fanStage = document.getElementById('fanStage');
  const fanDeck = document.getElementById('fanDeck');
  const pickFooterHint = document.getElementById('pickFooterHint');

  const readingQuestionBar = document.getElementById('readingQuestionBar');
  const drawnCardsRow = document.getElementById('drawnCardsRow');
  const revealActionsBar = document.getElementById('revealActionsBar');
  const btnRevealAll = document.getElementById('btnRevealAll');
  const revealHintEl = document.getElementById('revealHint');
  const insightCard = document.getElementById('insightCard');

  const dockHome = document.getElementById('dockHome');
  const dockReshuffle = document.getElementById('dockReshuffle');
  const dockPure = document.getElementById('dockPure');
  const pureHintEl = document.getElementById('pureHint');

  const inspectModal = document.getElementById('inspectModal');
  const inspectCardStage = document.getElementById('inspectCardStage');
  const inspectCardEl = document.getElementById('inspectCardEl');
  const inspectCardImg = document.getElementById('inspectCardImg');
  const inspectRoman = document.getElementById('inspectRoman');
  const inspectName = document.getElementById('inspectName');
  const inspectEn = document.getElementById('inspectEn');
  const inspectTags = document.getElementById('inspectTags');
  const inspectTitle = document.getElementById('inspectTitle');
  const inspectSummary = document.getElementById('inspectSummary');
  const inspectMetaBox = document.getElementById('inspectMetaBox');
  const btnCloseInspect = document.getElementById('btnCloseInspect');

  const historyModal = document.getElementById('historyModal');
  const historyList = document.getElementById('historyList');
  const btnClearHistory = document.getElementById('btnClearHistory');
  const btnCloseHistory = document.getElementById('btnCloseHistory');

  // Application state
  const state = {
    stage: 'home', // 'home' | 'pick' | 'reading'
    theme: 'dark', // 'dark' | 'light'
    pureMode: false,
    topicId: 'daily',
    spreadId: 'trinity',
    question: '',
    // Deck & fan interaction state
    shuffledDeck: [], // [{ card, reversed }]
    shuffling: false,
    fanIndex: 10.5, // continuous center index in [0, 21]
    targetFanIndex: 10.5,
    pickedIndices: [], // deck indices picked in current session
    // Reading state
    drawn: [], // [{ card, reversed, revealed, slotLabel, slotRole }]
    activeCardSlot: 0, // -1 for overview (multi-card), or 0..n-1
    savedCurrentReading: false,
    history: [],
    // Visual aura tint from focused revealed card
    auraHex: '#7d4cf6',
    pureHintTimer: null,
    simoPulseTimer: null
  };

  // =========================================================================
  // Zero-Crackle Offline Mystic Soundscape (Web Audio, smooth envelopes)
  // =========================================================================
  class MysticSoundEngine {
    constructor() {
      this.ctx = null;
      this.enabled = false;
      this.droneNodes = null;
      this.lastHoverAt = 0;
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

    setEnabled(on) {
      this.enabled = Boolean(on);
      btnSound.classList.toggle('active', this.enabled);
      btnSoundLabel.textContent = this.enabled ? '声景开' : '声景';
      if (this.enabled) {
        this.ensureCtx();
        this.startDrone();
        this.playChime(76, 0.5, 0.045);
      } else {
        this.stopDrone();
      }
    }

    toggle() {
      this.setEnabled(!this.enabled);
    }

    startDrone() {
      const ac = this.ensureCtx();
      if (!ac || this.droneNodes) return;
      const now = ac.currentTime;

      const master = ac.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.028, now + 1.2);
      master.connect(ac.destination);

      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now);
      lp.connect(master);

      // Ethereal C-G-D fifths crystal bowl drone
      const freqs = [130.81, 196.0, 293.66];
      const oscs = freqs.map((f, idx) => {
        const osc = ac.createOscillator();
        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(f, now);
        const g = ac.createGain();
        g.gain.setValueAtTime(idx === 0 ? 0.5 : 0.22, now);
        osc.connect(g);
        g.connect(lp);
        osc.start(now);
        return osc;
      });

      this.droneNodes = { master, oscs };
    }

    stopDrone() {
      if (!this.droneNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const { master, oscs } = this.droneNodes;
      try {
        master.gain.cancelScheduledValues(now);
        master.gain.setTargetAtTime(0.0001, now, 0.08);
        setTimeout(() => {
          oscs.forEach((o) => {
            try { o.stop(); } catch { /* ignore */ }
          });
        }, 320);
      } catch {
        // ignore
      }
      this.droneNodes = null;
    }

    midiToFreq(m) {
      return 440 * Math.pow(2, (m - 69) / 12);
    }

    playChime(midi, duration = 0.6, gainPeak = 0.05) {
      if (!this.enabled) return;
      const ac = this.ensureCtx();
      if (!ac) return;
      const now = ac.currentTime;
      const freq = this.midiToFreq(midi);

      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration + 0.55);
      g.connect(ac.destination);

      const osc = ac.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.connect(g);

      const overtone = ac.createOscillator();
      const og = ac.createGain();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, now);
      og.gain.setValueAtTime(0.18, now);
      og.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      overtone.connect(og);
      og.connect(g);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + duration + 0.6);
      overtone.stop(now + 0.28);
    }

    playTick(index) {
      if (!this.enabled) return;
      const nowMs = performance.now();
      if (nowMs - this.lastHoverAt < 55) return;
      this.lastHoverAt = nowMs;
      const pentatonic = [72, 74, 76, 79, 81, 84, 86, 88];
      this.playChime(pentatonic[index % pentatonic.length], 0.16, 0.024);
    }

    playShuffleRipple() {
      if (!this.enabled) return;
      [67, 72, 74, 76, 79, 84].forEach((n, i) => {
        setTimeout(() => this.playChime(n, 0.35, 0.036), i * 62);
      });
    }

    playFlipChord(isReversed) {
      if (!this.enabled) return;
      const notes = isReversed ? [69, 72, 76, 81] : [72, 76, 79, 84];
      notes.forEach((n, i) => {
        setTimeout(() => this.playChime(n, 0.72, 0.048), i * 48);
      });
    }

    suspendForHidden() {
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    }

    resumeIfEnabled() {
      if (this.enabled && this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
    }
  }

  const audio = new MysticSoundEngine();

  // =========================================================================
  // 60fps 极越 3.0「秘境触光」Canvas 流体光场与星尘粒子引擎
  // =========================================================================
  let W = window.innerWidth;
  let H = window.innerHeight;
  let DPR = Math.min(window.devicePixelRatio || 1, 1.75);
  let rafId = null;
  let isPageHidden = false;

  const stars = [];
  const bursts = [];

  function initStars() {
    stars.length = 0;
    const count = 88;
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.7 + Math.random() * 1.65,
        vy: -(5 + Math.random() * 11),
        vx: -4 + Math.random() * 8,
        phase: Math.random() * Math.PI * 2,
        speed: 0.9 + Math.random() * 1.8,
        tint: i % 4 === 0 ? 'gold' : i % 3 === 0 ? 'mint' : 'violet'
      });
    }
  }

  function spawnStarBurst(x, y, count = 28) {
    const palette = state.theme === 'light'
      ? ['#704ae9', '#0ea885', '#b8860b', '#a855f7']
      : ['#f2c97d', '#956dff', '#19d3a2', '#ffffff'];
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
      const spd = 48 + Math.random() * 165;
      bursts.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 18,
        life: 0,
        maxLife: 0.58 + Math.random() * 0.45,
        size: 1.4 + Math.random() * 2.1,
        color: palette[i % palette.length]
      });
    }
    if (bursts.length > 220) bursts.splice(0, bursts.length - 220);
  }

  function hexToRgb(hex) {
    const clean = (hex || '#7d4cf6').replace('#', '');
    const n = parseInt(clean, 16);
    if (Number.isNaN(n)) return [125, 76, 246];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function resizeCanvas() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.75);
    W = window.innerWidth;
    H = window.innerHeight;
    realmCanvas.width = Math.round(W * DPR);
    realmCanvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (stars.length === 0) initStars();
  }

  let lastFrameTs = performance.now();
  function renderLoop(now) {
    if (isPageHidden) {
      rafId = null;
      return;
    }
    const dt = Math.min(0.05, (now - lastFrameTs) / 1000);
    lastFrameTs = now;
    const t = now / 1000;

    const isLight = state.theme === 'light';
    const [ar, ag, ab] = hexToRgb(state.auraHex);

    // Base fill
    ctx.fillStyle = isLight ? '#f4f5f9' : '#07080d';
    ctx.fillRect(0, 0, W, H);

    // Three slow-breathing Jiyue 3.0 Mystic Realm aurora lightfields
    const blobs = [
      {
        x: W * (0.24 + 0.06 * Math.sin(t * 0.22)),
        y: H * (0.28 + 0.05 * Math.cos(t * 0.19)),
        r: Math.max(W, H) * 0.44,
        rgb: [ar, ag, ab],
        a: isLight ? 0.11 : 0.20
      },
      {
        x: W * (0.76 + 0.06 * Math.cos(t * 0.18)),
        y: H * (0.68 + 0.06 * Math.sin(t * 0.21)),
        r: Math.max(W, H) * 0.42,
        rgb: [25, 211, 162],
        a: isLight ? 0.08 : 0.11
      },
      {
        x: W * (0.54 + 0.05 * Math.sin(t * 0.15 + 1.4)),
        y: H * (0.18 + 0.04 * Math.cos(t * 0.16)),
        r: Math.max(W, H) * 0.34,
        rgb: [242, 201, 125],
        a: isLight ? 0.09 : 0.09
      }
    ];

    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'screen';
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i];
      const g = ctx.createRadialGradient(b.x, b.y, 10, b.x, b.y, b.r);
      g.addColorStop(0, `rgba(${b.rgb[0]},${b.rgb[1]},${b.rgb[2]},${b.a})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle astrolabe celestial arc in background center
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = isLight ? 'rgba(112, 74, 233, 0.06)' : 'rgba(242, 201, 125, 0.055)';
    ctx.lineWidth = 1;
    const cx = W * 0.5;
    const cy = H * 0.54;
    const baseR = Math.min(W, H) * 0.42;
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, baseR * 1.24, 0, Math.PI * 2);
    ctx.stroke();

    // Floating stardust particles
    for (let i = 0; i < stars.length; i++) {
      const s = stars[i];
      s.y += s.vy * dt;
      s.x += (s.vx + Math.sin(t * s.speed + s.phase) * 6) * dt;
      if (s.y < -12) { s.y = H + 12; s.x = Math.random() * W; }
      if (s.x < -12) s.x = W + 12;
      if (s.x > W + 12) s.x = -12;
      const tw = 0.35 + 0.65 * Math.sin(t * s.speed + s.phase);
      ctx.globalAlpha = tw * (isLight ? 0.42 : 0.66);
      ctx.fillStyle = s.tint === 'gold'
        ? (isLight ? '#b8860b' : '#f2c97d')
        : s.tint === 'mint'
          ? (isLight ? '#0ea885' : '#19d3a2')
          : (isLight ? '#704ae9' : '#b79cff');
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flip / pick stardust bursts
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'screen';
    for (let i = bursts.length - 1; i >= 0; i--) {
      const p = bursts[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        bursts.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 88 * dt;
      const alpha = 1 - p.life / p.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * alpha + 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Smoothly interpolate fan scroll in pick stage
    if (state.stage === 'pick' && !state.shuffling && !fanDrag.active) {
      const diff = state.targetFanIndex - state.fanIndex;
      if (Math.abs(diff) > 0.002) {
        state.fanIndex += diff * Math.min(1, dt * 11);
        layoutFanCards();
      }
    }

    rafId = requestAnimationFrame(renderLoop);
  }

  function startRenderLoop() {
    if (rafId === null && !isPageHidden) {
      lastFrameTs = performance.now();
      rafId = requestAnimationFrame(renderLoop);
    }
  }

  // =========================================================================
  // SIMO 3.0 灵动交互岛 & 时钟 & 主题
  // =========================================================================
  function setSimo(text, pulse = true) {
    simoTextEl.textContent = text;
    if (pulse) {
      simoIslandEl.classList.add('pulsing');
      if (state.simoPulseTimer) clearTimeout(state.simoPulseTimer);
      state.simoPulseTimer = setTimeout(() => {
        simoIslandEl.classList.remove('pulsing');
      }, 2400);
    }
  }

  function updateClock() {
    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const topic = DATA.TOPICS.find((t) => t.id === state.topicId) || DATA.TOPICS[0];
    brandClockEl.textContent = `${hh}:${mm} · ${topic.label}`;
  }

  function applyTheme(theme) {
    state.theme = theme === 'light' ? 'light' : 'dark';
    document.body.classList.toggle('theme-light', state.theme === 'light');
    document.body.classList.toggle('theme-dark', state.theme !== 'light');
    btnThemeLabel.textContent = state.theme === 'light' ? '暗夜' : '瓷白';
    try { localStorage.setItem(STORAGE_THEME_KEY, state.theme); } catch { /* ignore */ }
  }

  function setStage(stage) {
    state.stage = stage;
    sceneHome.classList.toggle('active', stage === 'home');
    scenePick.classList.toggle('active', stage === 'pick');
    sceneReading.classList.toggle('active', stage === 'reading');
    dockHome.classList.toggle('active', stage === 'home');
    dockReshuffle.disabled = stage === 'home';
  }

  // =========================================================================
  // 第一幕：秘境启幕 UI 渲染
  // =========================================================================
  function renderTopics() {
    topicGrid.innerHTML = '';
    DATA.TOPICS.forEach((topic) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `topic-btn${topic.id === state.topicId ? ' active' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(topic.id === state.topicId));
      btn.innerHTML = `<span class="t-name">${topic.label}</span><span class="t-desc">${topic.desc}</span>`;
      btn.addEventListener('click', () => {
        state.topicId = topic.id;
        renderTopics();
        renderPromptChips();
        updateClock();
        audio.playTick(DATA.TOPICS.indexOf(topic));
        setSimo(`已切换至「${topic.label}」频道，心中默念所问即可启牌`);
      });
      topicGrid.appendChild(btn);
    });
  }

  function renderPromptChips() {
    const topic = DATA.TOPICS.find((t) => t.id === state.topicId) || DATA.TOPICS[0];
    promptChips.innerHTML = '';
    topic.prompts.forEach((p, idx) => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `prompt-chip${state.question === p ? ' active' : ''}`;
      chip.textContent = p;
      chip.addEventListener('click', () => {
        state.question = state.question === p ? '' : p;
        questionInput.value = state.question;
        renderPromptChips();
        audio.playTick(idx + 2);
      });
      promptChips.appendChild(chip);
    });
  }

  function renderSpreads() {
    spreadGrid.innerHTML = '';
    DATA.SPREADS.forEach((sp) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `spread-btn${sp.id === state.spreadId ? ' active' : ''}`;
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', String(sp.id === state.spreadId));
      btn.innerHTML = `
        <div class="spread-top">
          <span class="spread-name">${sp.name}</span>
          <span class="spread-badge">${sp.badge}</span>
        </div>
        <span class="spread-desc">${sp.desc}</span>
      `;
      btn.addEventListener('click', () => {
        state.spreadId = sp.id;
        renderSpreads();
        audio.playTick(sp.count);
        setSimo(`已选「${sp.name}」，准备从 22 张大阿卡纳中抽取 ${sp.count} 张牌`);
      });
      spreadGrid.appendChild(btn);
    });
  }

  // =========================================================================
  // 第二幕：触光洗牌 + 21:9 弧形扇阵 60fps 手势抽牌
  // =========================================================================
  function getActiveSpread() {
    return DATA.SPREADS.find((s) => s.id === state.spreadId) || DATA.SPREADS[2];
  }

  function fisherYatesDeck() {
    const arr = DATA.MAJOR_ARCANA.map((card) => ({
      card,
      // ~32% probability of authentic reversed orientation
      reversed: Math.random() < 0.32
    }));
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function renderSelectedSlots() {
    const spread = getActiveSpread();
    selectedSlotsEl.innerHTML = '';
    spread.slots.forEach((slot, idx) => {
      const filled = idx < state.pickedIndices.length;
      const chip = document.createElement('div');
      chip.className = `slot-chip${filled ? ' filled' : ''}`;
      chip.innerHTML = `
        <span class="slot-num">${filled ? '✓' : idx + 1}</span>
        <span>${slot.label}</span>
      `;
      selectedSlotsEl.appendChild(chip);
    });
  }

  let fanCardNodes = [];

  function buildFanDeckDom() {
    fanDeck.innerHTML = '';
    const backSrc = assetUrl(CARD_BACK_REL);
    fanCardNodes = state.shuffledDeck.map((_, idx) => {
      const el = document.createElement('div');
      el.className = 'fan-card';
      el.dataset.idx = String(idx);
      el.innerHTML = `<img src="${backSrc}" alt="塔罗牌背" draggable="false" />`;
      fanDeck.appendChild(el);
      return el;
    });
  }

  function layoutFanCards(collapsed = false) {
    const total = fanCardNodes.length;
    if (!total) return;
    const isCompact = H <= 740;
    const spreadX = Math.min(W * 0.76, isCompact ? 1040 : 1380);
    const stepX = spreadX / 19.8;
    const focusIdx = Math.round(state.fanIndex);

    for (let i = 0; i < total; i++) {
      const el = fanCardNodes[i];
      if (state.pickedIndices.includes(i)) {
        el.classList.add('picked');
        el.style.transform = `translate3d(0, -240px, 0) scale(0.76)`;
        continue;
      }
      el.classList.remove('picked');

      if (collapsed) {
        const spiralAng = (i - total / 2) * 16;
        const rad = 36 + (i % 5) * 14;
        const sx = Math.cos((spiralAng * Math.PI) / 180) * rad;
        const sy = Math.sin((spiralAng * Math.PI) / 180) * rad * 0.5;
        el.style.zIndex = String(i + 1);
        el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) rotate(${(spiralAng * 0.35).toFixed(1)}deg) scale(0.92)`;
        el.classList.remove('focused');
        continue;
      }

      const delta = i - state.fanIndex;
      const absD = Math.abs(delta);
      const tx = delta * stepX;
      const archY = Math.min(130, absD * absD * (isCompact ? 3.2 : 4.2));
      const rot = delta * 3.1;
      const isFocus = i === focusIdx;
      const liftY = isFocus ? (isCompact ? -24 : -32) : 0;
      const scale = isFocus ? 1.11 : Math.max(0.84, 1 - absD * 0.018);

      el.style.zIndex = String(100 - Math.round(absD * 4) + (isFocus ? 40 : 0));
      el.style.transform = `translate3d(${tx.toFixed(1)}px, ${(archY + liftY).toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
      el.classList.toggle('focused', isFocus);
    }
  }

  function startShuffleAndPick() {
    state.question = questionInput.value.trim();
    state.shuffledDeck = fisherYatesDeck();
    state.pickedIndices = [];
    state.drawn = [];
    state.savedCurrentReading = false;
    state.shuffling = true;
    state.fanIndex = 10.5;
    state.targetFanIndex = 10.5;
    state.auraHex = '#7d4cf6';

    setStage('pick');
    renderSelectedSlots();
    buildFanDeckDom();
    layoutFanCards(true);

    const spread = getActiveSpread();
    pickStatusPill.textContent = '星轨聚拢洗牌中...';
    pickFooterHint.textContent = '静心感受直觉，正在展开 22 张大阿卡纳扇阵';
    audio.playShuffleRipple();
    setSimo(`Hi SIMO · 正在洗牌，请默念问题并凭直觉抽取 ${spread.count} 张牌`);

    setTimeout(() => {
      if (state.stage !== 'pick') return;
      state.shuffling = false;
      layoutFanCards(false);
      updatePickPrompt();
      spawnStarBurst(W * 0.5, H * 0.52, 32);
    }, 680);
  }

  function updatePickPrompt() {
    const spread = getActiveSpread();
    const remain = spread.count - state.pickedIndices.length;
    if (remain > 0) {
      const nextSlot = spread.slots[state.pickedIndices.length];
      pickStatusPill.textContent = `请抽取第 ${state.pickedIndices.length + 1} / ${spread.count} 张 · ${nextSlot.label}`;
      pickFooterHint.textContent = '左右横划巡牌 · 轻点或上滑抽出当前牌';
    } else {
      pickStatusPill.textContent = '牌阵已就位，正在开启秘境牌台...';
    }
  }

  function pickDeckCard(deckIdx, clientX, clientY) {
    if (state.shuffling || state.stage !== 'pick') return;
    if (state.pickedIndices.includes(deckIdx)) return;

    const spread = getActiveSpread();
    if (state.pickedIndices.length >= spread.count) return;

    state.pickedIndices.push(deckIdx);
    const slot = spread.slots[state.pickedIndices.length - 1];
    const item = state.shuffledDeck[deckIdx];
    state.drawn.push({
      card: item.card,
      reversed: item.reversed,
      revealed: false,
      slotLabel: slot.label,
      slotRole: slot.role
    });

    spawnStarBurst(clientX || W * 0.5, clientY || H * 0.5, 22);
    audio.playChime(76 + state.pickedIndices.length * 4, 0.42, 0.05);
    renderSelectedSlots();
    layoutFanCards(false);
    updatePickPrompt();

    if (state.pickedIndices.length >= spread.count) {
      setSimo('牌阵已集齐，轻触牌背逐一揭晓你的秘境指引');
      setTimeout(() => enterReadingStage(false), 460);
    }
  }

  // rAF-coalesced pointer drag gestures for 60fps smooth fan browsing (cached rect on pointerdown)
  const fanDrag = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startFanIndex: 10.5,
    rectWidth: 1200,
    moved: false,
    pendingDx: 0,
    rafQueued: false,
    downCardIdx: -1,
    lastTickIdx: -1
  };

  function flushFanDrag() {
    fanDrag.rafQueued = false;
    if (!fanDrag.active) return;
    const sensitivity = Math.max(46, fanDrag.rectWidth / 19);
    const nextIdx = Math.max(0, Math.min(21, fanDrag.startFanIndex - fanDrag.pendingDx / sensitivity));
    state.fanIndex = nextIdx;
    state.targetFanIndex = nextIdx;
    layoutFanCards(false);

    const rounded = Math.round(nextIdx);
    if (rounded !== fanDrag.lastTickIdx) {
      fanDrag.lastTickIdx = rounded;
      audio.playTick(rounded);
    }
  }

  fanStage.addEventListener('pointerdown', (e) => {
    if (state.stage !== 'pick' || state.shuffling) return;
    const rect = fanStage.getBoundingClientRect();
    fanDrag.active = true;
    fanDrag.pointerId = e.pointerId;
    fanDrag.startX = e.clientX;
    fanDrag.startY = e.clientY;
    fanDrag.startFanIndex = state.fanIndex;
    fanDrag.rectWidth = Math.max(480, rect.width);
    fanDrag.moved = false;
    fanDrag.pendingDx = 0;
    fanDrag.lastTickIdx = Math.round(state.fanIndex);

    const cardEl = e.target.closest('.fan-card');
    fanDrag.downCardIdx = cardEl ? Number(cardEl.dataset.idx) : -1;
    fanDeck.classList.add('dragging');
    try { fanStage.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  });

  fanStage.addEventListener('pointermove', (e) => {
    if (!fanDrag.active || e.pointerId !== fanDrag.pointerId) return;
    const dx = e.clientX - fanDrag.startX;
    const dy = e.clientY - fanDrag.startY;
    if (Math.hypot(dx, dy) > 10) fanDrag.moved = true;
    fanDrag.pendingDx = dx;
    if (!fanDrag.rafQueued) {
      fanDrag.rafQueued = true;
      requestAnimationFrame(flushFanDrag);
    }
  });

  function endFanPointer(e) {
    if (!fanDrag.active || e.pointerId !== fanDrag.pointerId) return;
    const dx = e.clientX - fanDrag.startX;
    const dy = e.clientY - fanDrag.startY;
    fanDrag.active = false;
    fanDeck.classList.remove('dragging');

    // Flick up gesture -> pick current card
    if (dy < -54 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      const targetIdx = fanDrag.downCardIdx >= 0 ? fanDrag.downCardIdx : Math.round(state.fanIndex);
      pickDeckCard(targetIdx, e.clientX, e.clientY);
      return;
    }

    // Crisp tap -> if tapped focused card, pick immediately; otherwise glide it to center focus first (or pick if already near center)
    if (!fanDrag.moved && fanDrag.downCardIdx >= 0) {
      const distFromCenter = Math.abs(fanDrag.downCardIdx - state.fanIndex);
      if (distFromCenter <= 1.25) {
        pickDeckCard(fanDrag.downCardIdx, e.clientX, e.clientY);
      } else {
        state.targetFanIndex = fanDrag.downCardIdx;
        audio.playTick(fanDrag.downCardIdx);
      }
      return;
    }

    state.targetFanIndex = Math.round(Math.max(0, Math.min(21, state.fanIndex)));
  }

  fanStage.addEventListener('pointerup', endFanPointer);
  fanStage.addEventListener('pointercancel', endFanPointer);

  // =========================================================================
  // 第三 & 第四幕：3D 翻转揭晓 + SIMO 秘境深度解读
  // =========================================================================
  function enterReadingStage(alreadyRevealed = false) {
    setStage('reading');
    state.drawn.forEach((d) => preloadImage(d.card.img));
    const topic = DATA.TOPICS.find((t) => t.id === state.topicId) || DATA.TOPICS[0];
    const spread = getActiveSpread();
    readingQuestionBar.textContent = state.question
      ? `${topic.label} · ${spread.name} · 「${state.question}」`
      : `${topic.label} · ${spread.name} · 静心指引`;

    state.activeCardSlot = state.drawn.length > 1 ? -1 : 0;
    renderDrawnCards();
    renderInsightPanel();
    syncRevealActions();

    if (alreadyRevealed) {
      const first = state.drawn[0];
      if (first) state.auraHex = first.card.auraColor;
    }
  }

  function renderDrawnCards() {
    drawnCardsRow.className = `drawn-cards-row count-${state.drawn.length}`;
    drawnCardsRow.innerHTML = '';

    state.drawn.forEach((entry, idx) => {
      const slot = document.createElement('div');
      slot.className = `drawn-slot${state.activeCardSlot === idx ? ' flip-slot-active' : ''}`;

      const roleEl = document.createElement('div');
      roleEl.className = 'slot-role-label';
      roleEl.textContent = entry.slotLabel;

      const scene = document.createElement('div');
      scene.className = 'flip-scene';
      scene.setAttribute('role', 'button');
      scene.setAttribute('tabindex', '0');
      scene.setAttribute('aria-label', entry.revealed ? `查看 ${entry.card.name}` : `翻开 ${entry.slotLabel}`);

      const cardEl = document.createElement('div');
      cardEl.className = `flip-card${entry.revealed ? ' flipped' : ''}`;
      cardEl.dataset.slot = String(idx);

      const orientLabel = entry.reversed ? '逆位' : '正位';
      const backSrc = assetUrl(CARD_BACK_REL);
      const faceSrc = assetUrl(entry.card.img);
      cardEl.innerHTML = `
        <div class="flip-face flip-face-back">
          <img class="card-art-img" src="${backSrc}" alt="塔罗牌背" decoding="sync" />
          <div class="holo-sheen" aria-hidden="true"></div>
        </div>
        <div class="flip-face flip-face-front${entry.reversed ? ' reversed' : ''}">
          <img class="card-art-img" src="${faceSrc}" alt="${entry.card.name}" decoding="sync" />
          <div class="card-face-vignette" aria-hidden="true"></div>
          <span class="orientation-chip${entry.reversed ? ' rev' : ''}">${orientLabel}</span>
          <div class="card-face-label">
            <span class="card-roman">${entry.card.roman}</span>
            <span class="card-zh">${entry.card.name}</span>
            <span class="card-en">${entry.card.en}</span>
          </div>
          <div class="holo-sheen" aria-hidden="true"></div>
        </div>
      `;

      scene.appendChild(cardEl);
      slot.appendChild(roleEl);
      slot.appendChild(scene);

      const handleActivate = (ev) => {
        if (!entry.revealed) {
          const rect = scene.getBoundingClientRect();
          revealCardAt(idx, rect.left + rect.width * 0.5, rect.top + rect.height * 0.5);
        } else {
          if (state.activeCardSlot === idx) {
            openInspectModal(entry);
          } else {
            state.activeCardSlot = idx;
            state.auraHex = entry.card.auraColor;
            renderDrawnCards();
            renderInsightPanel();
            audio.playTick(idx + 3);
          }
        }
        if (ev) ev.stopPropagation();
      };

      scene.addEventListener('click', handleActivate);
      scene.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          handleActivate(ev);
        }
      });

      drawnCardsRow.appendChild(slot);
    });
  }

  function revealCardAt(idx, cx, cy) {
    const entry = state.drawn[idx];
    if (!entry || entry.revealed) return;
    entry.revealed = true;
    state.activeCardSlot = idx;
    state.auraHex = entry.card.auraColor;

    const cardEl = drawnCardsRow.querySelector(`.flip-card[data-slot="${idx}"]`);
    if (cardEl) {
      cardEl.classList.add('flip-out');
      setTimeout(() => {
        cardEl.classList.remove('flip-out');
        cardEl.classList.add('flipped', 'flip-in-start');
        // Force style flush so transition from -88deg -> 0deg animates smoothly
        void cardEl.offsetWidth;
        requestAnimationFrame(() => {
          cardEl.classList.remove('flip-in-start');
        });
      }, 210);
    }

    spawnStarBurst(cx || W * 0.35, cy || H * 0.5, 34);
    audio.playFlipChord(entry.reversed);

    const reading = entry.reversed ? entry.card.reversed : entry.card.upright;
    setSimo(`「${entry.card.name}·${entry.reversed ? '逆位' : '正位'}」已揭晓 — ${reading.simo}`);

    const allRevealed = state.drawn.every((d) => d.revealed);
    if (allRevealed && !state.savedCurrentReading) {
      saveReadingToHistory();
      state.savedCurrentReading = true;
      if (state.drawn.length > 1) {
        state.activeCardSlot = -1; // show holistic overview once all revealed
      }
    }

    syncRevealActions();
    renderInsightPanel();
    updateSlotFocusRing();
  }

  function updateSlotFocusRing() {
    const slots = drawnCardsRow.querySelectorAll('.drawn-slot');
    slots.forEach((s, i) => {
      s.classList.toggle('flip-slot-active', state.activeCardSlot === i);
    });
  }

  function revealAllCards() {
    const unrevealed = state.drawn.map((d, i) => (d.revealed ? -1 : i)).filter((i) => i >= 0);
    unrevealed.forEach((idx, order) => {
      setTimeout(() => {
        const scene = drawnCardsRow.querySelectorAll('.flip-scene')[idx];
        const rect = scene ? scene.getBoundingClientRect() : null;
        revealCardAt(idx, rect ? rect.left + rect.width * 0.5 : W * 0.35, rect ? rect.top + rect.height * 0.5 : H * 0.5);
      }, order * 260);
    });
  }

  function syncRevealActions() {
    const remaining = state.drawn.filter((d) => !d.revealed).length;
    if (remaining > 0) {
      revealActionsBar.style.display = 'flex';
      btnRevealAll.style.display = 'inline-flex';
      revealHintEl.textContent = `还有 ${remaining} 张待揭晓 · 轻触牌背翻转`;
    } else {
      revealActionsBar.style.display = 'flex';
      btnRevealAll.style.display = 'none';
      revealHintEl.textContent = '轻触任意已翻开卡牌切换解析，再次轻触放大检视';
    }
  }

  function buildCombinedOverview() {
    const topicId = state.topicId;
    const revCount = state.drawn.filter((d) => d.reversed).length;
    const lead = state.drawn[state.drawn.length - 1];
    const leadReading = lead.reversed ? lead.card.reversed : lead.card.upright;
    const energyTone =
      revCount === 0
        ? '整体能量顺畅通透，适合主动推进与拥抱当下机会。'
        : revCount === state.drawn.length
          ? '牌阵提醒向内校准节奏，先整理状态再出发，稳中求进更占先机。'
          : '顺逆交织代表正在经历关键转折，顺势处果断发力、阻力处柔和微调。';

    const lines = state.drawn.map((d) => {
      const r = d.reversed ? d.card.reversed : d.card.upright;
      return `【${d.slotLabel} · ${d.card.name}${d.reversed ? '逆位' : '正位'}】${r.topics[topicId] || r.summary}`;
    });

    return {
      title: `${state.drawn.map((d) => d.card.name).join(' × ')}`,
      energyTone,
      lines,
      action: leadReading.action,
      simo: leadReading.simo,
      leadCard: lead.card
    };
  }

  function renderInsightPanel() {
    const revealedList = state.drawn.filter((d) => d.revealed);
    const topic = DATA.TOPICS.find((t) => t.id === state.topicId) || DATA.TOPICS[0];

    if (revealedList.length === 0) {
      insightCard.innerHTML = `
        <div class="insight-head">
          <h2 class="insight-title">牌阵已就绪</h2>
          <span class="insight-element">${getActiveSpread().name}</span>
        </div>
        <div class="insight-block">
          <div class="insight-block-label">等待触光揭晓</div>
          <p class="insight-block-text">你已凭直觉抽出 ${state.drawn.length} 张大阿卡纳。轻触左侧任意一张牌背，或点击「全部翻开」，SIMO 将为你逐层解读其中的今日脉络。</p>
        </div>
        <div class="simo-quote-box">
          <div class="simo-quote-head">
            <span class="simo-orb" aria-hidden="true"></span>
            <span>SIMO 秘境陪伴</span>
          </div>
          <p class="insight-block-text">不必预设好坏，每一张塔罗都是照见当下内心的一面澄澈镜子。</p>
        </div>
      `;
      return;
    }

    const tabsHtml = [];
    if (state.drawn.length > 1 && revealedList.length === state.drawn.length) {
      tabsHtml.push(`<button type="button" class="insight-tab${state.activeCardSlot === -1 ? ' active' : ''}" data-slot-tab="-1">全局总览</button>`);
    }
    state.drawn.forEach((d, idx) => {
      if (!d.revealed) return;
      tabsHtml.push(
        `<button type="button" class="insight-tab${state.activeCardSlot === idx ? ' active' : ''}" data-slot-tab="${idx}">${d.slotLabel} · ${d.card.name}</button>`
      );
    });

    const showOverview = state.activeCardSlot === -1 && state.drawn.length > 1 && revealedList.length === state.drawn.length;

    if (showOverview) {
      const ov = buildCombinedOverview();
      insightCard.innerHTML = `
        <div class="insight-tabs">${tabsHtml.join('')}</div>
        <div class="insight-head">
          <h2 class="insight-title">${ov.title}</h2>
          <span class="insight-element">${topic.label} · 总览</span>
        </div>
        <div class="insight-block">
          <div class="insight-block-label">牌阵能量脉络</div>
          <p class="insight-block-text">${ov.energyTone}</p>
        </div>
        <div class="insight-block">
          <div class="insight-block-label">分位直觉指引</div>
          ${ov.lines.map((l) => `<p class="insight-block-text">${l}</p>`).join('')}
        </div>
        <div class="insight-block">
          <div class="insight-block-label">今日行动锦囊</div>
          <p class="insight-block-text">${ov.action}</p>
        </div>
        <div class="simo-quote-box">
          <div class="simo-quote-head">
            <span class="simo-orb" aria-hidden="true"></span>
            <span>SIMO 3.0 秘境寄语</span>
          </div>
          <p class="insight-block-text">${ov.simo}</p>
        </div>
        <div class="cabin-recommend-row">
          <div class="cabin-chip">
            <span class="aura-swatch" style="background:${ov.leadCard.auraColor}"></span>
            <div>
              <div class="cabin-chip-label">推荐座舱氛围色</div>
              <div class="cabin-chip-val">${ov.leadCard.ambientName}</div>
            </div>
          </div>
          <div class="cabin-chip">
            <div>
              <div class="cabin-chip-label">推荐行车歌单节拍</div>
              <div class="cabin-chip-val">${ov.leadCard.musicTip}</div>
            </div>
          </div>
        </div>
        <div class="insight-footer-actions">
          <button type="button" class="primary-cta compact" id="btnAgainFromInsight">开启新占卜</button>
        </div>
      `;
    } else {
      const targetIdx = state.activeCardSlot >= 0 && state.drawn[state.activeCardSlot]?.revealed
        ? state.activeCardSlot
        : state.drawn.findIndex((d) => d.revealed);
      const entry = state.drawn[targetIdx];
      const r = entry.reversed ? entry.card.reversed : entry.card.upright;
      const orientText = entry.reversed ? '逆位' : '正位';

      insightCard.innerHTML = `
        <div class="insight-tabs">${tabsHtml.join('')}</div>
        <div class="insight-head">
          <h2 class="insight-title">${entry.card.roman} · ${entry.card.name}（${orientText}）</h2>
          <span class="insight-element">${entry.card.element}</span>
        </div>
        <div class="keyword-row">
          ${r.keywords.map((k) => `<span class="keyword-pill">${k}</span>`).join('')}
        </div>
        <div class="insight-block">
          <div class="insight-block-label">${entry.slotLabel} · 核心牌义</div>
          <p class="insight-block-text">${r.summary}</p>
        </div>
        <div class="insight-block">
          <div class="insight-block-label">${topic.label}专项解读</div>
          <p class="insight-block-text">${r.topics[state.topicId] || r.summary}</p>
        </div>
        <div class="insight-block">
          <div class="insight-block-label">行动建议</div>
          <p class="insight-block-text">${r.action}</p>
        </div>
        <div class="simo-quote-box">
          <div class="simo-quote-head">
            <span class="simo-orb" aria-hidden="true"></span>
            <span>SIMO 3.0 寄语</span>
          </div>
          <p class="insight-block-text">${r.simo}</p>
        </div>
        <div class="cabin-recommend-row">
          <div class="cabin-chip">
            <span class="aura-swatch" style="background:${entry.card.auraColor}"></span>
            <div>
              <div class="cabin-chip-label">推荐座舱氛围色</div>
              <div class="cabin-chip-val">${entry.card.ambientName}</div>
            </div>
          </div>
          <div class="cabin-chip">
            <div>
              <div class="cabin-chip-label">推荐行车歌单节拍</div>
              <div class="cabin-chip-val">${entry.card.musicTip}</div>
            </div>
          </div>
        </div>
        <div class="insight-footer-actions">
          <button type="button" class="secondary-cta" id="btnInspectFocused">放大赏析牌面</button>
          <button type="button" class="primary-cta compact" id="btnAgainFromInsight">开启新占卜</button>
        </div>
      `;

      const inspectBtn = document.getElementById('btnInspectFocused');
      if (inspectBtn) inspectBtn.addEventListener('click', () => openInspectModal(entry));
    }

    // Wire tabs & restart
    insightCard.querySelectorAll('[data-slot-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const s = Number(tab.dataset.slotTab);
        state.activeCardSlot = s;
        if (s >= 0 && state.drawn[s]) state.auraHex = state.drawn[s].card.auraColor;
        updateSlotFocusRing();
        renderInsightPanel();
        audio.playTick(s + 2);
      });
    });

    const againBtn = document.getElementById('btnAgainFromInsight');
    if (againBtn) {
      againBtn.addEventListener('click', () => {
        setStage('home');
        setSimo('Hi SIMO · 静心片刻，随时开启下一次秘境指引');
      });
    }
  }

  // =========================================================================
  // 单牌高清放大检视（带 3D 视差微倾）
  // =========================================================================
  function openInspectModal(entry) {
    const r = entry.reversed ? entry.card.reversed : entry.card.upright;
    inspectCardImg.src = assetUrl(entry.card.img);
    inspectCardImg.alt = entry.card.name;
    inspectCardEl.classList.toggle('reversed', entry.reversed);
    inspectRoman.textContent = entry.card.roman;
    inspectName.textContent = entry.card.name;
    inspectEn.textContent = entry.card.en;
    inspectTags.innerHTML = [
      `<span class="keyword-pill">${entry.slotLabel}</span>`,
      `<span class="keyword-pill">${entry.card.element}</span>`,
      ...r.keywords.map((k) => `<span class="keyword-pill">${k}</span>`)
    ].join('');
    inspectTitle.textContent = `${entry.card.name} · ${entry.reversed ? '逆位' : '正位'}`;
    inspectSummary.textContent = r.summary;
    inspectMetaBox.textContent = `SIMO 寄语：${r.simo}\n行动建议：${r.action}`;
    inspectCardEl.style.transform = '';
    inspectModal.classList.add('open');
  }

  function closeInspectModal() {
    inspectModal.classList.remove('open');
  }

  let inspectRect = null;
  inspectCardStage.addEventListener('pointerenter', () => {
    inspectRect = inspectCardEl.getBoundingClientRect();
  });
  inspectCardStage.addEventListener('pointermove', (e) => {
    if (!inspectRect) inspectRect = inspectCardEl.getBoundingClientRect();
    const nx = (e.clientX - inspectRect.left) / Math.max(1, inspectRect.width) - 0.5;
    const ny = (e.clientY - inspectRect.top) / Math.max(1, inspectRect.height) - 0.5;
    inspectCardEl.style.transform = `perspective(900px) rotateX(${(-ny * 14).toFixed(1)}deg) rotateY(${(nx * 16).toFixed(1)}deg)`;
  });
  inspectCardStage.addEventListener('pointerleave', () => {
    inspectRect = null;
    inspectCardEl.style.transform = '';
  });

  // =========================================================================
  // 本地占卜记录持久化（localStorage）
  // =========================================================================
  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
      state.history = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(state.history)) state.history = [];
    } catch {
      state.history = [];
    }
    syncHistoryBadge();
  }

  function syncHistoryBadge() {
    const n = state.history.length;
    historyCountEl.textContent = String(n);
    historyCountEl.hidden = n === 0;
  }

  function saveReadingToHistory() {
    const now = new Date();
    const stamp = `${now.getMonth() + 1}月${now.getDate()}日 ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const record = {
      id: Date.now(),
      time: stamp,
      topicId: state.topicId,
      spreadId: state.spreadId,
      question: state.question,
      cards: state.drawn.map((d) => ({
        cardId: d.card.id,
        reversed: d.reversed,
        slotLabel: d.slotLabel,
        slotRole: d.slotRole
      }))
    };
    state.history.unshift(record);
    if (state.history.length > MAX_HISTORY) state.history.length = MAX_HISTORY;
    try { localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(state.history)); } catch { /* ignore */ }
    syncHistoryBadge();
  }

  function renderHistoryList() {
    historyList.innerHTML = '';
    if (!state.history.length) {
      historyList.innerHTML = '<div class="history-empty">暂无占卜记录，开启第一场秘境抽牌吧</div>';
      return;
    }
    state.history.forEach((rec) => {
      const topic = DATA.TOPICS.find((t) => t.id === rec.topicId) || DATA.TOPICS[0];
      const spread = DATA.SPREADS.find((s) => s.id === rec.spreadId) || DATA.SPREADS[0];
      const names = rec.cards
        .map((c) => {
          const card = DATA.MAJOR_ARCANA.find((m) => m.id === c.cardId);
          return card ? `${card.name}${c.reversed ? '(逆)' : ''}` : '';
        })
        .filter(Boolean)
        .join(' · ');

      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'history-item';
      item.innerHTML = `
        <div class="history-item-top">
          <span>${topic.label} · ${spread.name}</span>
          <span>${rec.time}</span>
        </div>
        <div class="history-item-cards">${names}</div>
        ${rec.question ? `<div class="history-item-top">「${rec.question}」</div>` : ''}
      `;
      item.addEventListener('click', () => {
        state.topicId = rec.topicId;
        state.spreadId = rec.spreadId;
        state.question = rec.question || '';
        state.drawn = rec.cards
          .map((c) => {
            const card = DATA.MAJOR_ARCANA.find((m) => m.id === c.cardId);
            return card
              ? { card, reversed: Boolean(c.reversed), revealed: true, slotLabel: c.slotLabel, slotRole: c.slotRole }
              : null;
          })
          .filter(Boolean);
        state.savedCurrentReading = true;
        closeHistoryModal();
        enterReadingStage(true);
        setSimo(`已还原 ${rec.time} 的秘境占卜记录`);
      });
      historyList.appendChild(item);
    });
  }

  function openHistoryModal() {
    renderHistoryList();
    historyModal.classList.add('open');
  }

  function closeHistoryModal() {
    historyModal.classList.remove('open');
  }

  // =========================================================================
  // 纯净观赏模式 & 全局事件绑定
  // =========================================================================
  function togglePureMode(force) {
    state.pureMode = typeof force === 'boolean' ? force : !state.pureMode;
    document.body.classList.toggle('pure-mode', state.pureMode);
    dockPure.classList.toggle('active', state.pureMode);
    if (state.pureMode) {
      closeInspectModal();
      closeHistoryModal();
      pureHintEl.classList.add('show');
      if (state.pureHintTimer) clearTimeout(state.pureHintTimer);
      state.pureHintTimer = setTimeout(() => pureHintEl.classList.remove('show'), 2200);
    } else {
      pureHintEl.classList.remove('show');
    }
  }

  document.addEventListener('click', () => {
    if (state.pureMode) togglePureMode(false);
  }, true);

  btnSound.addEventListener('click', () => audio.toggle());
  btnTheme.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
    setSimo(state.theme === 'light' ? '已切换至极越瓷白晴昼模式' : '已切换至极越秘境暗夜模式');
  });
  btnHistory.addEventListener('click', openHistoryModal);
  btnCloseHistory.addEventListener('click', closeHistoryModal);
  btnClearHistory.addEventListener('click', () => {
    state.history = [];
    try { localStorage.removeItem(STORAGE_HISTORY_KEY); } catch { /* ignore */ }
    syncHistoryBadge();
    renderHistoryList();
  });
  historyModal.addEventListener('click', (e) => {
    if (e.target === historyModal) closeHistoryModal();
  });

  btnCloseInspect.addEventListener('click', closeInspectModal);
  inspectModal.addEventListener('click', (e) => {
    if (e.target === inspectModal) closeInspectModal();
  });

  simoIslandEl.addEventListener('click', () => {
    const prompts = [
      'Hi SIMO · 深呼吸三秒，心里最先浮现的问题往往最接近答案',
      'Hi SIMO · 22 张大阿卡纳已就绪，随时可重洗牌阵',
      'Hi SIMO · 极越 3.0 秘境触光正伴你从容前行'
    ];
    setSimo(prompts[Math.floor(Math.random() * prompts.length)]);
    audio.playChime(81, 0.45, 0.035);
  });

  btnStartShuffle.addEventListener('click', startShuffleAndPick);
  heroCardPreview.addEventListener('click', startShuffleAndPick);
  heroCardPreview.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startShuffleAndPick();
    }
  });

  btnQuickDaily.addEventListener('click', () => {
    state.topicId = 'daily';
    state.spreadId = 'single';
    state.question = '';
    questionInput.value = '';
    renderTopics();
    renderPromptChips();
    renderSpreads();
    state.shuffledDeck = fisherYatesDeck();
    const first = state.shuffledDeck[0];
    state.drawn = [{
      card: first.card,
      reversed: first.reversed,
      revealed: false,
      slotLabel: '今日主牌',
      slotRole: '核心指引'
    }];
    state.savedCurrentReading = false;
    enterReadingStage(false);
    setTimeout(() => revealAllCards(), 280);
  });

  btnRevealAll.addEventListener('click', revealAllCards);

  dockHome.addEventListener('click', () => {
    setStage('home');
    setSimo('Hi SIMO · 默念心中所想，开启今日秘境指引');
  });

  dockReshuffle.addEventListener('click', startShuffleAndPick);
  dockPure.addEventListener('click', (e) => {
    e.stopPropagation();
    togglePureMode(true);
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (inspectModal.classList.contains('open')) closeInspectModal();
      else if (historyModal.classList.contains('open')) closeHistoryModal();
      else if (state.pureMode) togglePureMode(false);
    } else if (state.stage === 'pick' && !state.shuffling) {
      if (e.key === 'ArrowRight') state.targetFanIndex = Math.min(21, Math.round(state.targetFanIndex) + 1);
      else if (e.key === 'ArrowLeft') state.targetFanIndex = Math.max(0, Math.round(state.targetFanIndex) - 1);
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pickDeckCard(Math.round(state.fanIndex), W * 0.5, H * 0.5);
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    isPageHidden = document.hidden;
    document.body.classList.toggle('page-hidden', isPageHidden);
    if (isPageHidden) {
      audio.suspendForHidden();
    } else {
      audio.resumeIfEnabled();
      startRenderLoop();
    }
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
    if (state.stage === 'pick') layoutFanCards(state.shuffling);
  });

  // Boot
  document.querySelectorAll('.card-back-img').forEach((img) => {
    img.src = assetUrl(CARD_BACK_REL);
  });
  preloadImage(CARD_BACK_REL);
  try {
    const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
    if (savedTheme === 'light' || savedTheme === 'dark') applyTheme(savedTheme);
  } catch { /* ignore */ }

  loadHistory();
  renderTopics();
  renderPromptChips();
  renderSpreads();
  updateClock();
  setInterval(updateClock, 15000);
  resizeCanvas();
  startRenderLoop();
})();
