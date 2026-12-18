/**
 * 极简低延迟立体声 Int16LE PCM 播放器（用于 ws_pcm 备用音频通道）。
 * 采样率默认 48000Hz，2 声道；自动追赶超额缓冲以防延迟累积。
 */
export class PcmStreamPlayer {
  private ctx: AudioContext | null = null;
  private nextPlayTime = 0;
  private enabled = false;
  private readonly sampleRate: number;
  private readonly channels: number;

  constructor(sampleRate = 48000, channels = 2) {
    this.sampleRate = sampleRate;
    this.channels = channels;
  }

  async enable(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ sampleRate: this.sampleRate, latencyHint: 'interactive' });
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.nextPlayTime = this.ctx.currentTime + 0.04;
    this.enabled = true;
  }

  disable(): void {
    this.enabled = false;
    this.nextPlayTime = 0;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  pushInt16Interleaved(buffer: ArrayBuffer): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const int16 = new Int16Array(buffer);
    const frameCount = Math.floor(int16.length / this.channels);
    if (frameCount <= 0) return;

    const audioBuf = this.ctx.createBuffer(this.channels, frameCount, this.sampleRate);
    for (let ch = 0; ch < this.channels; ch++) {
      const channelData = audioBuf.getChannelData(ch);
      for (let i = 0; i < frameCount; i++) {
        channelData[i] = int16[i * this.channels + ch] / 32768;
      }
    }

    const now = this.ctx.currentTime;
    // 延迟漂移保护：滞后或超前超过 180ms 立即重置到 40ms 目标缓冲
    if (this.nextPlayTime < now || this.nextPlayTime - now > 0.18) {
      this.nextPlayTime = now + 0.04;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = audioBuf;
    src.connect(this.ctx.destination);
    src.start(this.nextPlayTime);
    this.nextPlayTime += audioBuf.duration;
  }

  destroy(): void {
    this.enabled = false;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
