/**
 * JY Cast iOS 低延迟硬件 H.264 fMP4 MSE 接收器（零 WebRTC C++ 依赖）
 * 二进制帧协议：
 *   Byte 0..3: ASCII "JYF4" (0x4A 0x59 0x46 0x34)
 *   Byte 4:    flags (0x01 = ftyp+moov init segment, 0x02 = keyframe moof+mdat, 0x00 = delta moof+mdat)
 *   Byte 5..N: 原始 fragmented MP4 字节流
 */

export const FMP4_MAGIC_0 = 0x4a; // 'J'
export const FMP4_MAGIC_1 = 0x59; // 'Y'
export const FMP4_MAGIC_2 = 0x46; // 'F'
export const FMP4_MAGIC_3 = 0x34; // '4'

export const FMP4_FLAG_INIT = 0x01;
export const FMP4_FLAG_KEYFRAME = 0x02;

export function isFmp4Packet(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength <= 5) return false;
  const v = new Uint8Array(buffer, 0, 4);
  return v[0] === FMP4_MAGIC_0 && v[1] === FMP4_MAGIC_1 && v[2] === FMP4_MAGIC_2 && v[3] === FMP4_MAGIC_3;
}

export function parseFmp4Packet(buffer: ArrayBuffer): { flags: number; payload: Uint8Array } | null {
  if (!isFmp4Packet(buffer)) return null;
  const header = new Uint8Array(buffer, 0, 5);
  return {
    flags: header[4],
    payload: new Uint8Array(buffer, 5)
  };
}

export interface Fmp4PlayerCallbacks {
  onFirstFrame?: () => void;
  onError?: (msg: string) => void;
}

export function computeInitSignature(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < bytes.byteLength; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `${bytes.byteLength}:${hash.toString(16)}`;
}

export class Fmp4StreamPlayer {
  private videoEl: HTMLVideoElement | null = null;
  private ms: MediaSource | null = null;
  private sb: SourceBuffer | null = null;
  private objectUrl: string | null = null;
  private queue: Uint8Array[] = [];
  private hasInit = false;
  private lastInitSig = '';
  private awaitingKeyframe = true;
  private firstFrameFired = false;
  private codec = 'video/mp4; codecs="avc1.640028"';
  private callbacks: Fmp4PlayerCallbacks = {};
  private bytesCounter = 0;

  isActive(): boolean {
    return this.ms !== null;
  }

  consumeBytesCount(): number {
    const n = this.bytesCounter;
    this.bytesCounter = 0;
    return n;
  }

  attach(videoEl: HTMLVideoElement, callbacks: Fmp4PlayerCallbacks = {}, codec?: string): boolean {
    if (typeof MediaSource === 'undefined') {
      callbacks.onError?.('当前浏览器不支持 MSE 硬件解码');
      return false;
    }
    this.destroy();
    this.videoEl = videoEl;
    this.callbacks = callbacks;
    if (codec) this.codec = codec;

    const candidates = [
      this.codec,
      'video/mp4; codecs="avc1.640028"',
      'video/mp4; codecs="avc1.4d401f"',
      'video/mp4; codecs="avc1.42e01e"'
    ];
    const supported = candidates.find((c) => MediaSource.isTypeSupported(c));
    if (!supported) {
      callbacks.onError?.('当前车机浏览器不支持 H.264 MSE 播放');
      return false;
    }
    this.codec = supported;

    const ms = new MediaSource();
    this.mountMediaSource(ms, videoEl);
    return true;
  }

  private mountMediaSource(ms: MediaSource, videoEl: HTMLVideoElement): void {
    this.ms = ms;
    this.sb = null;
    const prevUrl = this.objectUrl;
    this.objectUrl = URL.createObjectURL(ms);
    videoEl.srcObject = null;
    videoEl.src = this.objectUrl;
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.disablePictureInPicture = true;
    if (prevUrl) {
      try { URL.revokeObjectURL(prevUrl); } catch { /* ignore */ }
    }

    ms.addEventListener('sourceopen', () => {
      if (this.ms !== ms) return;
      try {
        const sb = ms.addSourceBuffer(this.codec);
        sb.mode = 'segments';
        this.sb = sb;
        sb.addEventListener('updateend', () => this.onUpdateEnd());
        this.pumpQueue();
      } catch (err) {
        this.callbacks.onError?.(`MSE SourceBuffer 初始化失败: ${String(err)}`);
      }
    });

    videoEl.play().catch(() => {});
  }

  /**
   * iOS 竖屏 ↔ 横屏旋转时会重新下发不同分辨率/SPS 的 ftyp+moov（tfdt 归零）。
   * 车机 Chromium MSE 复用旧 SourceBuffer 极易卡在旧时间轴末尾或报错，直接热切换新 MediaSource 可在 ~20ms 内丝滑翻转画面。
   */
  private reattachForRotation(initPayload: Uint8Array, sig: string): void {
    const videoEl = this.videoEl;
    if (!videoEl || typeof MediaSource === 'undefined') return;
    if (this.ms) {
      try {
        if (this.ms.readyState === 'open') this.ms.endOfStream();
      } catch { /* ignore */ }
      this.ms = null;
    }
    this.sb = null;
    this.queue = [initPayload];
    this.hasInit = true;
    this.lastInitSig = sig;
    this.awaitingKeyframe = true;
    this.mountMediaSource(new MediaSource(), videoEl);
  }

  pushPacket(buffer: ArrayBuffer): boolean {
    const parsed = parseFmp4Packet(buffer);
    if (!parsed) return false;
    this.bytesCounter += parsed.payload.byteLength;

    const isInit = (parsed.flags & FMP4_FLAG_INIT) !== 0;
    const isKey = (parsed.flags & FMP4_FLAG_KEYFRAME) !== 0;

    if (isInit) {
      const sig = computeInitSignature(parsed.payload);
      if (this.hasInit && this.lastInitSig && sig !== this.lastInitSig) {
        this.reattachForRotation(parsed.payload, sig);
        return true;
      }
      if (this.hasInit && sig === this.lastInitSig) {
        return true;
      }
      this.queue = [parsed.payload];
      this.hasInit = true;
      this.lastInitSig = sig;
      this.awaitingKeyframe = true;
      this.pumpQueue();
      return true;
    }

    if (!this.hasInit) return true;
    if (this.awaitingKeyframe) {
      if (!isKey) return true;
      this.awaitingKeyframe = false;
    }

    // 防止瞬时队列堆积造成延迟增大：超过 8 帧积压时等待下一个关键帧快速追赶
    if (this.queue.length >= 8) {
      if (isKey) {
        this.queue = [parsed.payload];
      } else {
        this.awaitingKeyframe = true;
        return true;
      }
    } else {
      this.queue.push(parsed.payload);
    }

    this.pumpQueue();
    return true;
  }

  private pumpQueue(): void {
    const sb = this.sb;
    if (!sb || sb.updating || !this.ms || this.ms.readyState !== 'open') return;
    if (this.queue.length === 0) return;
    const chunk = this.queue.shift()!;
    try {
      const payloadBuf =
        chunk.byteOffset === 0 && chunk.byteLength === chunk.buffer.byteLength
          ? (chunk.buffer as ArrayBuffer)
          : chunk.slice().buffer;
      sb.appendBuffer(payloadBuf);
    } catch {
      // 缓冲区满或解码状态异常，清理队列等待下一个关键帧
      this.queue = [];
      this.awaitingKeyframe = true;
    }
  }

  private onUpdateEnd(): void {
    const sb = this.sb;
    const video = this.videoEl;
    if (!sb || !video || !this.ms || this.ms.readyState !== 'open') return;

    if (video.buffered.length > 0) {
      const start = video.buffered.start(0);
      const end = video.buffered.end(video.buffered.length - 1);

      // 实时低延迟追赶：滞后超过 220ms 自动拉齐到 40ms 边缘
      if (end - video.currentTime > 0.22 || video.currentTime < start) {
        try {
          video.currentTime = Math.max(start, end - 0.04);
        } catch { /* ignore */ }
      }

      if (video.paused) {
        video.play().catch(() => {});
      }

      if (!this.firstFrameFired && end > start) {
        this.firstFrameFired = true;
        this.callbacks.onFirstFrame?.();
      }

      // 定期修剪 2 秒以前的历史缓冲，控制内存极低
      if (!sb.updating && end - start > 3.5) {
        try {
          sb.remove(start, end - 1.5);
          return;
        } catch { /* ignore */ }
      }
    }

    this.pumpQueue();
  }

  destroy(): void {
    this.queue = [];
    this.hasInit = false;
    this.lastInitSig = '';
    this.awaitingKeyframe = true;
    this.firstFrameFired = false;
    this.bytesCounter = 0;
    this.sb = null;
    if (this.ms) {
      try {
        if (this.ms.readyState === 'open') this.ms.endOfStream();
      } catch { /* ignore */ }
      this.ms = null;
    }
    if (this.videoEl) {
      try {
        this.videoEl.pause();
        this.videoEl.removeAttribute('src');
        this.videoEl.load();
      } catch { /* ignore */ }
      this.videoEl = null;
    }
    if (this.objectUrl) {
      try { URL.revokeObjectURL(this.objectUrl); } catch { /* ignore */ }
      this.objectUrl = null;
    }
  }
}
