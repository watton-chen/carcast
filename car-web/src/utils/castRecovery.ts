/**
 * 3-layer WebRTC Black-Screen Self-Healing State Machine for automotive browsers.
 * Distinguishes:
 *   1. Waiting for network packets (packetsReceived === 0)
 *   2. Packets received, decoder stalled (requests IDR keyframe at 4.5s)
 *   3. Persistent black screen (>= 10s -> offers 1-tap ES5 /compat fallback)
 *   4. Healthy presentation (resets retry backoff after 5s of stable frames)
 */

export type CastRecoveryStatus =
  | 'idle'
  | 'ready'
  | 'autoplay_blocked'
  | 'waiting_packets'
  | 'waiting_decode'
  | 'recovering_idr'
  | 'suggest_compat'
  | 'disconnected';

export type CastRecoveryAction = 'none' | 'request_idr' | 'suggest_compat';

export interface CastRecoverySample {
  nowMs: number;
  casting: boolean;
  pageVisible: boolean;
  wsConnected: boolean;
  packetsReceived: number;
  framesDecoded: number;
  lastPresentedAtMs: number | null;
  videoReadyState: number;
  videoPaused: boolean;
  autoplayBlocked: boolean;
}

export interface CastRecoveryDecision {
  status: CastRecoveryStatus;
  action: CastRecoveryAction;
  headline: string;
  detail: string;
}

export const IDR_STALL_THRESHOLD_MS = 4500;
export const COMPAT_FALLBACK_THRESHOLD_MS = 10000;
export const STABLE_RESET_MS = 5000;
export const RECONNECT_BACKOFF_MS = [1500, 3000, 5000] as const;

export class CastRecoveryTracker {
  private lastPackets = 0;
  private lastPacketAtMs: number | null = null;
  private lastDecoded = 0;
  private lastDecodedAtMs: number | null = null;
  private waitStartedAtMs: number | null = null;
  private idrRequestedAtMs: number | null = null;
  private compatSuggested = false;
  private stableSinceMs: number | null = null;
  private reconnectAttempt = 0;

  reset(): void {
    this.lastPackets = 0;
    this.lastPacketAtMs = null;
    this.lastDecoded = 0;
    this.lastDecodedAtMs = null;
    this.waitStartedAtMs = null;
    this.idrRequestedAtMs = null;
    this.compatSuggested = false;
    this.stableSinceMs = null;
  }

  nextReconnectDelayMs(): number {
    const idx = Math.min(this.reconnectAttempt, RECONNECT_BACKOFF_MS.length - 1);
    this.reconnectAttempt += 1;
    return RECONNECT_BACKOFF_MS[idx];
  }

  getReconnectAttempt(): number {
    return this.reconnectAttempt;
  }

  evaluate(sample: CastRecoverySample): CastRecoveryDecision {
    const { nowMs } = sample;

    if (!sample.casting) {
      this.reset();
      return {
        status: 'idle',
        action: 'none',
        headline: '等待手机开始投屏',
        detail: '请在手机 JY Cast 中开始投屏，或返回座舱主屏使用音乐与本地影院'
      };
    }

    if (!sample.wsConnected) {
      this.stableSinceMs = null;
      return {
        status: 'disconnected',
        action: 'none',
        headline: '正在恢复与手机的连接',
        detail: '请检查手机热点或局域网连接，网络恢复后将自动续接画面'
      };
    }

    if (!sample.pageVisible) {
      this.waitStartedAtMs = null;
      this.idrRequestedAtMs = null;
      return {
        status: 'idle',
        action: 'none',
        headline: '页面在后台',
        detail: '切回前台后将自动恢复实时画面'
      };
    }

    if (sample.packetsReceived > this.lastPackets) {
      this.lastPackets = sample.packetsReceived;
      this.lastPacketAtMs = nowMs;
    }
    if (sample.framesDecoded > this.lastDecoded) {
      this.lastDecoded = sample.framesDecoded;
      this.lastDecodedAtMs = nowMs;
    }

    const presentedRecently =
      sample.lastPresentedAtMs !== null && nowMs - sample.lastPresentedAtMs < 2000;
    const decodedRecently =
      this.lastDecodedAtMs !== null && nowMs - this.lastDecodedAtMs < 2000;
    // 静止干净画面保护：手机停在静态地图/歌词页时编码器停止发包属正常现象；
    // 注意 500ms 统计轮询记录的 lastPacketAtMs 常比 rVFC 的 lastPresentedAtMs 晚 50~600ms，因此容忍 1500ms 采样步长抖动。
    const lastRenderRef = Math.max(sample.lastPresentedAtMs ?? 0, this.lastDecodedAtMs ?? 0);
    const staticCleanFrame =
      sample.lastPresentedAtMs !== null &&
      this.lastPacketAtMs !== null &&
      nowMs - this.lastPacketAtMs >= 1500 &&
      this.lastPacketAtMs - lastRenderRef <= 1500;

    const pictureHealthy =
      sample.videoReadyState >= 2 &&
      !sample.videoPaused &&
      (presentedRecently || decodedRecently || staticCleanFrame);

    if (pictureHealthy) {
      this.waitStartedAtMs = null;
      this.idrRequestedAtMs = null;
      this.compatSuggested = false;
      if (this.stableSinceMs === null) {
        this.stableSinceMs = nowMs;
      } else if (nowMs - this.stableSinceMs >= STABLE_RESET_MS) {
        this.reconnectAttempt = 0;
      }
      return {
        status: 'ready',
        action: 'none',
        headline: '画面已连接',
        detail: '60fps 硬件直出中'
      };
    }

    this.stableSinceMs = null;

    if (sample.autoplayBlocked) {
      return {
        status: 'autoplay_blocked',
        action: 'none',
        headline: '需要确认播放画面',
        detail: '车机浏览器限制了自动播放，请点击「立即播放画面」继续'
      };
    }

    if (this.waitStartedAtMs === null) {
      this.waitStartedAtMs = nowMs;
    }
    const elapsed = nowMs - this.waitStartedAtMs;
    const hasPackets = this.lastPackets > 0 || this.lastPacketAtMs !== null;

    if (elapsed >= COMPAT_FALLBACK_THRESHOLD_MS) {
      const action: CastRecoveryAction = this.compatSuggested ? 'none' : 'suggest_compat';
      this.compatSuggested = true;
      return {
        status: 'suggest_compat',
        action,
        headline: hasPackets ? '车机解码器长时间未出画' : '长时间未收到手机视频流',
        detail: hasPackets
          ? '已收到手机视频包，但当前车机浏览器内核 H.264 硬解异常，建议一键切换「兼容模式」保证正常显示'
          : '请检查手机与车机是否在同一热点，或切换「兼容模式」绕过 WebRTC 限制'
      };
    }

    if (elapsed >= IDR_STALL_THRESHOLD_MS) {
      const shouldFire = this.idrRequestedAtMs === null;
      if (shouldFire) {
        this.idrRequestedAtMs = nowMs;
      }
      return {
        status: 'recovering_idr',
        action: shouldFire ? 'request_idr' : 'none',
        headline: '正在自动刷新关键帧恢复画面',
        detail: hasPackets
          ? '已收到视频数据，正在向手机请求全新 IDR 关键帧…'
          : '正在重新向手机请求画面同步，请稍候…'
      };
    }

    return {
      status: hasPackets ? 'waiting_decode' : 'waiting_packets',
      action: 'none',
      headline: hasPackets ? '正在等待车机硬解首帧' : '正在建立 60fps 投屏连接',
      detail: hasPackets
        ? '手机画面已送达，等待车机浏览器完成首帧硬解显示…'
        : '正在通过局域网 WebRTC 握手接收手机画面…'
    };
  }
}
