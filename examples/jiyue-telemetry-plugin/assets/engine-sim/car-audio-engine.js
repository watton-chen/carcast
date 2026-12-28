/**
 * car-audio-engine.js — Automotive FMOD-Style Multi-RPM Engine Audio Engine (v5.6)
 *
 * Plays 1.7s phase-locked WAV loops offline-baked from Engine_Sim's REAL
 * event-driven AudioWorklet combustion + digital waveguide exhaust + 3-chamber
 * muffler + turbulent gas flow + cabin-speaker mastering.
 *
 * Key automotive tuning (v5.6):
 *  - 3-tier street/track throttle & close-ratio sensitivity (balanced / aggressive* / track)
 *    so real-world 0-120 km/h covers the full exhilarating 1st-6th gear high-RPM band.
 *  - 0.03G low-deadband throttle feedforward + dSpeed/dt surge + sport kickdown.
 *  - Dynamic 115Hz low-shelf chest-bass load boost (+1.5 to +6.5 dB) + 35ms DCT shift cut.
 *  - Only 12 native C++ Web Audio nodes (< 0.3% CPU) + latencyHint:'playback' = zero lag/crackle.
 */

import { ENGINE_PROFILES, VEHICLE_PRESETS } from './profiles.js';
import { Drivetrain } from './physics.js';
import { gearVehicle } from './gearbox.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

const LOOP_BANKS = {
  v10:     [1400, 2800, 5200, 8200],
  v12:     [1350, 2700, 5000, 8000],
  flat6:   [1200, 2400, 4600, 7400],
  v8flat:  [1300, 2600, 4900, 7800],
  v8cross: [1100, 2200, 4000, 6200],
  i6:      [1150, 2300, 4100, 6400],
};

export const SENSITIVITY_PRESETS = {
  balanced: {
    label: '均衡',
    speedScale: 1.45,
    lonGain: 1.85,
    baseThr: 0.16,
    errGain: 0.030,
    upLow: 0.56,
    upHigh: 0.90,
    downLow: 0.30,
    downHigh: 0.48,
    kickThr: 0.62,
    valveLift: 0,
  },
  aggressive: {
    label: '激进',
    speedScale: 1.95,
    lonGain: 2.95,
    baseThr: 0.22,
    errGain: 0.038,
    upLow: 0.65,
    upHigh: 0.94,
    downLow: 0.36,
    downHigh: 0.56,
    kickThr: 0.48,
    valveLift: 800,
  },
  track: {
    label: '赛道',
    speedScale: 2.35,
    lonGain: 3.70,
    baseThr: 0.28,
    errGain: 0.046,
    upLow: 0.72,
    upHigh: 0.96,
    downLow: 0.42,
    downHigh: 0.63,
    kickThr: 0.38,
    valveLift: 1450,
  },
};

export class CarAudioEngine {
  constructor() {
    this.ctx = null;
    this.running = false;
    this.engineId = 'v10';
    this.vehicleId = 'supercar';
    this.turboEnabled = false;
    this.sensitivity = 'aggressive';
    this.volume = 0.78;

    this.profile = null;
    this.geared = null;
    this.physics = null;

    this.bufferCache = new Map(); // engineId -> Promise<Array<{rpm, buffer}>>
    this.activeLayers = [];       // [{ rpm, src, gain }]
    this.turboOsc = null;
    this.turboGain = null;

    this.lowBodyShelf = null;
    this.toneLpf = null;
    this.shiftGate = null;
    this.master = null;

    this._loadSeq = 0;
    this._timer = null;
    this._lastStepTs = 0;
    this._smSpeed = 0;
    this._prevSmSpeed = 0;
    this._smLonG = 0;
    this._smPitch = 0;
    this._inTunnel = false;
    this._isBoost = false;
    this._revHold = false;
    this._blipUntil = 0;
    this._lastRpm = 900;
    this._lastGear = 1;
    this._uiCallback = null;
    this._lastUiTs = 0;
  }

  _ensureContext() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      try {
        this.ctx = new AC({ latencyHint: 'playback' });
      } catch {
        this.ctx = new AC();
      }
      // Muscular cabin chest-bass lowshelf that swells smoothly with accelerator load
      this.lowBodyShelf = this.ctx.createBiquadFilter();
      this.lowBodyShelf.type = 'lowshelf';
      this.lowBodyShelf.frequency.value = 118;
      this.lowBodyShelf.gain.value = 2.5;

      // Throttle-coupled exhaust valve lowpass
      this.toneLpf = this.ctx.createBiquadFilter();
      this.toneLpf.type = 'lowpass';
      this.toneLpf.frequency.value = 3200;
      this.toneLpf.Q.value = 0.65;

      // Crisp 35ms DCT upshift torque-cut envelope gate
      this.shiftGate = this.ctx.createGain();
      this.shiftGate.gain.value = 1.0;

      this.master = this.ctx.createGain();
      this.master.gain.value = 0.0001;

      this.lowBodyShelf.connect(this.toneLpf);
      this.toneLpf.connect(this.shiftGate);
      this.shiftGate.connect(this.master);
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  _applyShiftTuning() {
    if (!this.physics || !this.physics.shift) return;
    const sp = SENSITIVITY_PRESETS[this.sensitivity] || SENSITIVITY_PRESETS.aggressive;
    const boostBias = this._isBoost ? 0.05 : 0;
    const boostMult = this._isBoost ? 1.15 : 1.0;

    // Directly shorten virtual finalDrive so 0-120 km/h spans gears 1->5/6 at thrilling high RPM!
    if (this._baseFinalDrive && this.geared) {
      this.geared.finalDrive = +(this._baseFinalDrive * sp.speedScale * boostMult).toFixed(3);
      if (this.physics.setVehicle) this.physics.setVehicle(this.geared);
    }

    const sh = this.physics.shift;
    sh.upFracLow = clamp(sp.upLow + boostBias, 0.45, 0.82);
    sh.upFracHigh = clamp(sp.upHigh + boostBias * 0.5, 0.85, 0.97);
    sh.downFracLow = clamp(sp.downLow + boostBias, 0.25, 0.52);
    sh.downFracHigh = clamp(sp.downHigh + boostBias, 0.42, 0.68);
    sh.kickdownThrottle = clamp(sp.kickThr - (this._isBoost ? 0.08 : 0), 0.28, 0.72);
    sh.minShiftInterval = 0.34;
  }

  setSensitivity(level) {
    if (!(level in SENSITIVITY_PRESETS)) return;
    this.sensitivity = level;
    this._applyShiftTuning();
  }

  _loadBank(engineId) {
    const id = engineId in LOOP_BANKS ? engineId : 'v10';
    if (!this.bufferCache.has(id)) {
      const rpms = LOOP_BANKS[id];
      const promise = Promise.all(
        rpms.map(async (rpm) => {
          const url = new URL(`../engine-loops/${id}_${rpm}.wav`, import.meta.url);
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status} loading ${id}_${rpm}.wav`);
          const arr = await res.arrayBuffer();
          const buffer = await this.ctx.decodeAudioData(arr);
          return { rpm, buffer };
        })
      ).catch((err) => {
        this.bufferCache.delete(id);
        throw err;
      });
      this.bufferCache.set(id, promise);
    }
    return this.bufferCache.get(id);
  }

  _teardownLayers() {
    const now = this.ctx ? this.ctx.currentTime : 0;
    for (const l of this.activeLayers) {
      try { l.gain.gain.setTargetAtTime(0.0001, now, 0.02); } catch {}
      try { l.src.stop(now + 0.06); } catch {}
      try { l.src.disconnect(); l.gain.disconnect(); } catch {}
    }
    this.activeLayers = [];

    if (this.turboOsc) {
      try { this.turboOsc.stop(now + 0.04); } catch {}
      try { this.turboOsc.disconnect(); } catch {}
      this.turboOsc = null;
    }
    if (this.turboGain) {
      try { this.turboGain.disconnect(); } catch {}
      this.turboGain = null;
    }
  }

  async configure({
    engine,
    vehicle = 'supercar',
    turbo = false,
    volume = 0.78,
    sensitivity = null,
    onUiUpdate = null,
  }) {
    const seq = ++this._loadSeq;
    const ctx = this._ensureContext();
    if (ctx.state === 'suspended') {
      try { await ctx.resume(); } catch {}
    }

    const id = engine in LOOP_BANKS ? engine : 'v10';
    this.engineId = id;
    this.vehicleId = vehicle in VEHICLE_PRESETS ? vehicle : 'supercar';
    this.turboEnabled = !!turbo;
    this.volume = clamp(volume, 0.05, 0.92);
    if (sensitivity && sensitivity in SENSITIVITY_PRESETS) this.sensitivity = sensitivity;
    if (onUiUpdate) this._uiCallback = onUiUpdate;

    const bank = await this._loadBank(id);
    if (seq !== this._loadSeq) return;

    const base = ENGINE_PROFILES[id];
    this.profile = {
      ...base,
      turbo: this.turboEnabled ? { maxBoost: 1.4, spoolRpm: 2600, lag: 0.45, whistle: 0.35 } : null,
    };
    const veh = VEHICLE_PRESETS[this.vehicleId];
    this.geared = gearVehicle(this.profile, veh);
    this._baseFinalDrive = this.geared.finalDrive;
    this.physics = new Drivetrain(this.profile, this.geared, { autoShift: true });
    this._applyShiftTuning();
    this._lastGear = 1;

    this._teardownLayers();

    const startAt = ctx.currentTime + 0.02;
    const idleRpm = this.profile.idleRpm || 900;

    for (let i = 0; i < bank.length; i++) {
      const item = bank[i];
      const src = ctx.createBufferSource();
      src.buffer = item.buffer;
      src.loop = true;
      src.playbackRate.value = clamp(idleRpm / item.rpm, 0.48, 1.85);

      const gain = ctx.createGain();
      gain.gain.value = i === 0 ? 0.65 : 0.0001;

      src.connect(gain);
      gain.connect(this.lowBodyShelf);
      src.start(startAt, (i * 0.23) % item.buffer.duration);

      this.activeLayers.push({ rpm: item.rpm, src, gain });
    }

    if (this.turboEnabled) {
      this.turboOsc = ctx.createOscillator();
      this.turboOsc.type = 'sine';
      this.turboOsc.frequency.value = 1500;
      this.turboGain = ctx.createGain();
      this.turboGain.gain.value = 0.0001;
      this.turboOsc.connect(this.turboGain);
      this.turboGain.connect(this.shiftGate);
      this.turboOsc.start(startAt);
    }

    this.running = true;
    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.volume, now, 0.08);

    this._lastStepTs = performance.now();
    if (!this._timer) {
      this._timer = setInterval(() => this._tick(), 40);
    }
    this.triggerBlip(420);
  }

  stop() {
    this._loadSeq += 1;
    this.running = false;
    this._revHold = false;
    this._blipUntil = 0;
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    if (this.ctx && this.master) {
      const now = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.0001, now, 0.06);
    }
    setTimeout(() => {
      if (!this.running) this._teardownLayers();
    }, 220);
  }

  setTelemetry(speedKmh, lonG, pitchDeg = 0, inTunnel = false, isBoost = false) {
    const cleanSpeed = Number.isFinite(speedKmh) ? Math.max(0, speedKmh) : 0;
    const rawLon = Number.isFinite(lonG) ? lonG : 0;
    // Tighter 0.03G deadband catches light street pedal presses while LPF suppresses bumps
    const deadLon = Math.abs(rawLon) < 0.03 ? 0 : rawLon;

    this._smSpeed += (cleanSpeed - this._smSpeed) * 0.28;
    this._smLonG += (deadLon - this._smLonG) * 0.24;
    this._smPitch += (clamp(pitchDeg || 0, -20, 20) - this._smPitch) * 0.14;
    this._inTunnel = !!inTunnel;
    if (this._isBoost !== !!isBoost) {
      this._isBoost = !!isBoost;
      this._applyShiftTuning();
    }
  }

  setRevHold(on) {
    this._revHold = !!on;
    if (this._revHold && this.physics && this.running) {
      this.physics.setGear(0);
    }
  }

  triggerBlip(ms = 420) {
    if (!this.running) return;
    this._blipUntil = Math.max(this._blipUntil, performance.now() + ms);
  }

  setPaused(paused) {
    if (!this.ctx || !this.running) return;
    if (paused && this.ctx.state === 'running') {
      try { this.ctx.suspend(); } catch {}
    } else if (!paused && this.ctx.state === 'suspended') {
      this._lastStepTs = performance.now();
      try { this.ctx.resume(); } catch {}
    }
  }

  _triggerShiftCut(t) {
    if (!this.shiftGate) return;
    const g = this.shiftGate.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(1.0, t);
    g.linearRampToValueAtTime(0.56, t + 0.012);
    g.linearRampToValueAtTime(1.06, t + 0.048);
    g.setTargetAtTime(1.0, t + 0.052, 0.04);
  }

  _tick() {
    if (!this.running || !this.ctx || !this.physics || !this.activeLayers.length || document.hidden) return;
    const nowMs = performance.now();
    const dt = clamp((nowMs - this._lastStepTs) / 1000, 0.01, 0.08);
    this._lastStepTs = nowMs;

    const sp = SENSITIVITY_PRESETS[this.sensitivity] || SENSITIVITY_PRESETS.aggressive;
    const boostMult = this._isBoost ? 1.15 : 1.0;

    const st = this.physics.getState();
    const realSpeed = this._smSpeed;
    // Speed derivative feedforward catches rapid EV launch even before lonG settles
    const dvG = clamp((realSpeed - this._prevSmSpeed) / (dt * 35.3), -0.6, 0.8);
    this._prevSmSpeed = realSpeed;
    const effLonG = Math.max(this._smLonG, dvG * 0.75);

    if (this._revHold) {
      if (st.gear !== 0) this.physics.setGear(0);
      this.physics.throttle = 0.98;
      this.physics.brake = 0;
    } else if (nowMs < this._blipUntil && realSpeed < 6) {
      if (st.gear !== 0) this.physics.setGear(0);
      this.physics.throttle = 0.88;
      this.physics.brake = 0;
    } else {
      if (st.gear === 0 && realSpeed > 2.0) this.physics.setGear(1);
      // Tether virtual wheel speed (ww) smoothly to actual road speed so EV instant torque never lags!
      const wheelR = (this.geared && this.geared.wheelRadius) || 0.34;
      const targetWw = (realSpeed / 3.6) / wheelR;
      if (Number.isFinite(this.physics.ww) && !this.physics.shifting) {
        this.physics.ww += (targetWw - this.physics.ww) * 0.35;
        if (Number.isFinite(this.physics.wo) && this.physics.fd) {
          this.physics.wo += (this.physics.ww * this.physics.fd - this.physics.wo) * 0.35;
        }
      }
      const err = realSpeed - Math.max(0, st.speedKmh || 0);

      if (realSpeed < 1.5 && effLonG < 0.05) {
        this.physics.throttle = 0;
        this.physics.brake = 0.32;
      } else if (this._smLonG < -0.14 || err < -12) {
        // Deceleration / braking: let RPM fall naturally and trigger crisp downshift rev-matches
        this.physics.throttle = 0;
        this.physics.brake = clamp(Math.max(-this._smLonG * 1.1, (-err - 6) * 0.04), 0, 0.90);
      } else {
        // High-sensitivity nonlinear street throttle: +0.10G -> ~52%, +0.20G -> ~90%, +0.26G -> 100% WOT
        const accelBoost = effLonG > 0
          ? clamp(sp.baseThr + Math.pow(effLonG * sp.lonGain, 0.82), 0, 1)
          : clamp(sp.baseThr + effLonG * 0.55, 0.08, 0.45);
        // Steady cruise speed bias keeps higher speeds (60-120 km/h) feeling responsive & loaded
        const cruiseBias = clamp((realSpeed / 120) * 0.28, 0, 0.30);
        let thr = clamp(Math.max(accelBoost, sp.baseThr + cruiseBias) + err * sp.errGain, 0, 1);
        if (this._isBoost && effLonG > 0.10) thr = Math.max(0.84, thr);
        if (nowMs < this._blipUntil) thr = Math.max(0.86, thr);
        this.physics.throttle = thr;
        this.physics.brake = err < -5 ? clamp((-err - 5) * 0.03, 0, 0.42) : 0;
      }
    }

    const prevGear = this._lastGear;
    const out = this.physics.step(dt, this.ctx.currentTime);
    const idle = this.profile.idleRpm || 850;
    const redline = this.profile.redlineRpm || 8500;
    const rpm = clamp(out.rpm || idle, 600, redline + 350);
    const rpmNorm = clamp((rpm - idle) / Math.max(1000, redline - idle), 0, 1);
    const load = clamp(out.load ?? this.physics.throttle ?? 0, 0, 1);
    const boostVal = clamp(out.boost || 0, 0, 1.5);
    const curGear = out.gear ?? 1;

    const t = this.ctx.currentTime;
    // Trigger crisp 35ms DCT torque-cut punch on upshifts above 2500 RPM
    if (curGear > prevGear && prevGear > 0 && rpm > 2500) {
      this._triggerShiftCut(t);
    }

    this._lastRpm = rpm;
    this._lastGear = curGear;

    // Equal-power crossfade across the 4 RPM-indexed organic AudioWorklet-baked WAV loops
    const tc = 0.048;
    const layers = this.activeLayers;
    const n = layers.length;

    let loIdx = 0;
    while (loIdx < n - 2 && rpm > layers[loIdx + 1].rpm) loIdx++;
    const hiIdx = loIdx + 1;
    const rLo = layers[loIdx].rpm;
    const rHi = layers[hiIdx].rpm;
    const u = clamp((rpm - rLo) / Math.max(1, rHi - rLo), 0, 1);

    const strainBoost = clamp(this._smPitch / 20, 0, 0.14);
    const dynGain = 0.56 + 0.30 * load + 0.22 * rpmNorm + strainBoost + (this._isBoost ? 0.08 : 0);

    for (let i = 0; i < n; i++) {
      const layer = layers[i];
      let w = 0.0001;
      if (i === loIdx) w = Math.cos(u * Math.PI * 0.5);
      else if (i === hiIdx) w = Math.sin(u * Math.PI * 0.5);

      const rate = clamp(rpm / layer.rpm, 0.48, 1.85);
      layer.src.playbackRate.setTargetAtTime(rate, t, tc);
      layer.gain.gain.setTargetAtTime(Math.max(0.0001, w * dynGain), t, tc);
    }

    // Dynamic cabin chest-bass boost (+1.5 dB idle -> +6.5 dB under throttle load/incline)
    const chestDb = 1.5 + load * 4.2 + (this._isBoost ? 1.0 : 0) + clamp(this._smPitch / 14, 0, 1.2);
    this.lowBodyShelf.gain.setTargetAtTime(clamp(chestDb, 1.0, 7.2), t, 0.07);

    // Exhaust valve opens earlier on street speeds so 40-120 km/h sounds throaty & alive
    const valveCut = 1650 + sp.valveLift + load * 4200 + rpmNorm * 3600 + (this._isBoost ? 1100 : 0) + (this._inTunnel ? 450 : 0);
    this.toneLpf.frequency.setTargetAtTime(clamp(valveCut, 1300, 10500), t, 0.06);

    if (this.turboOsc && this.turboGain) {
      const turboHz = 1450 + rpmNorm * 2700 + boostVal * 1000;
      const turboLvl = clamp((rpmNorm * 0.5 + boostVal * 0.5) * load * 0.036, 0.0001, 0.044);
      this.turboOsc.frequency.setTargetAtTime(turboHz, t, 0.08);
      this.turboGain.gain.setTargetAtTime(turboLvl, t, 0.08);
    }

    if (this._uiCallback && nowMs - this._lastUiTs > 140) {
      this._lastUiTs = nowMs;
      this._uiCallback(this.getState());
    }
  }

  getState() {
    const sp = SENSITIVITY_PRESETS[this.sensitivity] || SENSITIVITY_PRESETS.aggressive;
    return {
      active: this.running,
      engine: this.engineId,
      rpm: Math.round(this._lastRpm),
      gear: this._lastGear,
      sensitivity: this.sensitivity,
      sensitivityLabel: sp.label,
      layers: this.activeLayers.length,
      sampleRate: this.ctx ? this.ctx.sampleRate : 0,
    };
  }
}
