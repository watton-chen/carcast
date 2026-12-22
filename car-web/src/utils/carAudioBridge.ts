import { cockpitStore } from '../store/cockpitStore';
import type { AudioRoute } from '../types';
import { authFetch } from './auth';
import { isFmp4Packet } from './fmp4Player';
import { jyIcon } from './icons';
import { PcmStreamPlayer } from './pcmPlayer';
import { safeLocalStorage } from './storage';
import type { CarCastWsClient } from './wsClient';

const ROUTE_CACHE_KEY = 'jycast_audio_route_v1';

/**
 * 全局跨路由音频桥接器（单一事实来源 + 离开 /cast 无缝保活）：
 * - 独立于 CastView 生命周期，挂在全局 WS 之上；
 * - 切回座舱主页或进入息屏相框时，车机端继续无缝播歌不中断、不突然回切手机扬声器外放；
 * - 极简 2 态（car 车机出声 ↔ phone 手机/车载蓝牙），与 Android 手机端实时双向同步。
 */
export class CarAudioBridge {
  private readonly player = new PcmStreamPlayer(48000, 2);
  private ws: CarCastWsClient | null = null;
  private unsubBin: (() => void) | null = null;
  private unsubWsState: (() => void) | null = null;
  private unsubStore: (() => void) | null = null;
  private unlockPill: HTMLButtonElement | null = null;
  private gestureHooked = false;
  private started = false;

  attach(ws: CarCastWsClient): void {
    if (this.started) return;
    this.started = true;
    this.ws = ws;

    const saved = safeLocalStorage.getItem(ROUTE_CACHE_KEY);
    if (saved === 'car' || saved === 'phone') {
      cockpitStore.setAudioState({ audioRoute: saved });
    }

    this.unsubBin = ws.onBinary((buf) => {
      // iOS 投屏共用同一条 WebSocket 传输 JYF4 fMP4 视频帧，必须过滤防止误交给音频解码器
      if (isFmp4Packet(buf)) return;
      if (cockpitStore.getState().audioRoute === 'car') {
        this.player.pushPacket(buf);
      }
    });

    // WS 断线重连后（如手机重启服务或切热点恢复），主动同步本地车机音频路由意向
    this.unsubWsState = ws.onState((connected) => {
      if (connected && cockpitStore.getState().audioRoute === 'car') {
        ws.sendJson({ type: 'audio_route', route: 'car' });
      }
    });

    // 车机语音助手（如 SIMO）/ 蓝牙通话打断结束后，自动尝试恢复 AudioContext 或展示一键恢复胶囊
    this.player.setStateChangeListener((running) => {
      const st = cockpitStore.getState();
      if (st.audioRoute !== 'car' || !st.info?.casting) return;
      if (running) {
        cockpitStore.setAudioState({ audioBlocked: false });
        this.syncUnlockPill();
      } else {
        void this.tryUnlockPlayer();
      }
    });

    this.unsubStore = cockpitStore.subscribe(['audio', 'status'], () => {
      void this.reconcilePlayer();
    });

    this.bindGestureAutoUnlock();
    void this.reconcilePlayer();
  }

  getRoute(): AudioRoute {
    return cockpitStore.getState().audioRoute;
  }

  isBlocked(): boolean {
    return cockpitStore.getState().audioBlocked;
  }

  async setRoute(next: AudioRoute): Promise<{ ok: boolean; blocked: boolean }> {
    safeLocalStorage.setItem(ROUTE_CACHE_KEY, next);
    cockpitStore.setAudioState({ audioRoute: next, audioBlocked: false });

    // 先通过 WS 秒发，WS 重连中则走 HTTP 兜底
    if (this.ws?.isConnected()) {
      this.ws.sendJson({ type: 'audio_route', route: next });
    } else {
      void authFetch('/api/audio/route', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ route: next })
      }).catch(() => {});
    }

    if (next === 'car') {
      const unlocked = await this.tryUnlockPlayer();
      return { ok: true, blocked: !unlocked };
    } else {
      this.player.disable();
      cockpitStore.setAudioState({ audioBlocked: false });
      this.syncUnlockPill();
      return { ok: true, blocked: false };
    }
  }

  async toggleRoute(): Promise<{ route: AudioRoute; blocked: boolean }> {
    const next: AudioRoute = this.getRoute() === 'car' ? 'phone' : 'car';
    const res = await this.setRoute(next);
    return { route: next, blocked: res.blocked };
  }

  async unlock(): Promise<boolean> {
    if (this.getRoute() !== 'car') return true;
    return this.tryUnlockPlayer();
  }

  private async reconcilePlayer(): Promise<void> {
    const st = cockpitStore.getState();
    safeLocalStorage.setItem(ROUTE_CACHE_KEY, st.audioRoute);
    const shouldPlay = st.audioRoute === 'car' && Boolean(st.info?.casting);
    if (!shouldPlay) {
      this.player.disable();
      if (st.audioBlocked) {
        cockpitStore.setAudioState({ audioBlocked: false });
      }
      this.syncUnlockPill();
      return;
    }
    await this.tryUnlockPlayer();
  }

  private async tryUnlockPlayer(): Promise<boolean> {
    this.player.setMuted(false);
    try {
      const running = await this.player.enable();
      cockpitStore.setAudioState({ audioBlocked: !running });
      this.syncUnlockPill();
      return running;
    } catch {
      cockpitStore.setAudioState({ audioBlocked: true });
      this.syncUnlockPill();
      return false;
    }
  }

  private bindGestureAutoUnlock(): void {
    if (this.gestureHooked || typeof window === 'undefined') return;
    this.gestureHooked = true;
    const onGesture = () => {
      const st = cockpitStore.getState();
      if (st.audioRoute === 'car' && st.audioBlocked && st.info?.casting) {
        void this.tryUnlockPlayer();
      }
    };
    window.addEventListener('pointerdown', onGesture, { passive: true });
    window.addEventListener('keydown', onGesture, { passive: true });
  }

  private syncUnlockPill(): void {
    if (typeof document === 'undefined' || !document.body) return;
    const st = cockpitStore.getState();
    const shouldShow = st.audioRoute === 'car' && st.audioBlocked && Boolean(st.info?.casting);
    if (!shouldShow) {
      if (this.unlockPill) {
        this.unlockPill.style.display = 'none';
      }
      return;
    }
    if (!this.unlockPill) {
      const btn = document.createElement('button');
      btn.id = 'globalAudioUnlockBtn';
      btn.className = 'global-audio-unlock-pill';
      btn.innerHTML = `${jyIcon('volUp', 16)}<span>点击恢复车机声音</span>`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        void this.unlock();
      });
      document.body.appendChild(btn);
      this.unlockPill = btn;
    }
    this.unlockPill.style.display = 'inline-flex';
  }

  destroy(): void {
    this.unsubBin?.();
    this.unsubWsState?.();
    this.unsubStore?.();
    this.player.setStateChangeListener(null);
    this.player.destroy();
    this.unlockPill?.remove();
    this.unlockPill = null;
    this.started = false;
  }
}

export const carAudioBridge = new CarAudioBridge();
