import { decodeStereoAdpcmToFloat32, isAdpcmPacket } from './adpcm';

/**
 * 极简低延迟立体声音频播放器（同时自动兼容 JYA1 4:1 IMA-ADPCM 压缩帧与原始 Int16LE PCM 帧）。
 * 采样率默认 48000Hz，2 声道；内置 GainNode 实现“仅静音浏览器不弹回手机外放”与自动追赶防延迟漂移。
 */
export class PcmStreamPlayer {
  private ctx: AudioContext | null = null;
  private gain: GainNode | null = null;
  private nextPlayTime = 0;
  private enabled = false;
  private muted = false;
  private lastPacketAtMs = 0;
  private stateChangeListener: ((running: boolean) => void) | null = null;
  private readonly sampleRate: number;
  private readonly channels: number;

  constructor(sampleRate = 48000, channels = 2) {
    this.sampleRate = sampleRate;
    this.channels = channels;
  }

  setStateChangeListener(fn: ((running: boolean) => void) | null): void {
    this.stateChangeListener = fn;
  }

  async enable(): Promise<boolean> {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      // 部分车机 Chromium / X5 WebView 传入显式 sampleRate 会抛 NotSupportedError，自动回退硬件默认采样率
      try {
        this.ctx = new AudioCtx({ sampleRate: this.sampleRate, latencyHint: 'interactive' });
      } catch {
        this.ctx = new AudioCtx();
      }
      this.ctx.onstatechange = () => {
        if (this.enabled && this.ctx) {
          this.stateChangeListener?.(this.ctx.state === 'running');
        }
      };
      this.gain = this.ctx.createGain();
      this.gain.gain.value = this.muted ? 0 : 1;
      this.gain.connect(this.ctx.destination);
    }
    const state = this.ctx.state as string;
    if (state === 'suspended' || state === 'interrupted') {
      await this.ctx.resume();
    }
    const running = this.ctx.state === 'running';
    this.nextPlayTime = this.ctx.currentTime + 0.04;
    this.enabled = true;
    return running;
  }

  disable(): void {
    this.enabled = false;
    this.muted = false;
    this.nextPlayTime = 0;
    if (this.gain) this.gain.gain.value = 1;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.gain) {
      this.gain.gain.value = muted ? 0 : 1;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isRunning(): boolean {
    return this.enabled && !!this.ctx && this.ctx.state === 'running';
  }

  hasRecentPackets(nowMs = performance.now()): boolean {
    return this.lastPacketAtMs > 0 && nowMs - this.lastPacketAtMs < 2000;
  }

  pushPacket(buffer: ArrayBuffer): void {
    this.lastPacketAtMs = performance.now();
    if (!this.enabled || !this.ctx || !this.gain || this.ctx.state !== 'running') return;

    let audioBuf: AudioBuffer;
    if (isAdpcmPacket(buffer)) {
      const decoded = decodeStereoAdpcmToFloat32(buffer);
      if (!decoded || decoded.frameCount <= 0) return;
      audioBuf = this.ctx.createBuffer(2, decoded.frameCount, this.sampleRate);
      audioBuf.getChannelData(0).set(decoded.left);
      audioBuf.getChannelData(1).set(decoded.right);
    } else {
      const int16 = new Int16Array(buffer);
      const frameCount = Math.floor(int16.length / this.channels);
      if (frameCount <= 0) return;
      audioBuf = this.ctx.createBuffer(this.channels, frameCount, this.sampleRate);
      for (let ch = 0; ch < this.channels; ch++) {
        const channelData = audioBuf.getChannelData(ch);
        for (let i = 0; i < frameCount; i++) {
          channelData[i] = int16[i * this.channels + ch] / 32768;
        }
      }
    }

    const now = this.ctx.currentTime;
    // 延迟漂移保护：滞后或超前超过 180ms 立即重置到 40ms 目标缓冲
    if (this.nextPlayTime < now || this.nextPlayTime - now > 0.18) {
      this.nextPlayTime = now + 0.04;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(this.gain);
    src.start(this.nextPlayTime);
    this.nextPlayTime += audioBuf.duration;
  }

  /** Backward-compatible alias */
  pushInt16Interleaved(buffer: ArrayBuffer): void {
    this.pushPacket(buffer);
  }

  destroy(): void {
    this.enabled = false;
    this.muted = false;
    this.gain = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
