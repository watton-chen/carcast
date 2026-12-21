import lottie from 'lottie-web/build/player/lottie_light';
import type { AnimationItem } from 'lottie-web';
import castLiveData from '../assets/lottie/cast_live.json';
import linkHandshakeData from '../assets/lottie/link_handshake.json';
import musicWaveData from '../assets/lottie/music_wave.json';
import stageSparkleData from '../assets/lottie/stage_sparkle.json';

export type LottieMicroName = 'link_handshake' | 'cast_live' | 'music_wave' | 'stage_sparkle';

const LOTTIE_ASSETS: Record<LottieMicroName, Record<string, unknown>> = {
  link_handshake: linkHandshakeData as Record<string, unknown>,
  cast_live: castLiveData as Record<string, unknown>,
  music_wave: musicWaveData as Record<string, unknown>,
  stage_sparkle: stageSparkleData as Record<string, unknown>
};

export interface LottieGuardInput {
  active: boolean;
  isAmoled: boolean;
  documentHidden: boolean;
  reducedMotion: boolean;
}

/**
 * 严格遵循 LTPO OLED 1Hz 静态护屏策略：
 * 在非活跃、纯黑 AMOLED 护屏、后台隐藏页或系统减弱动态效果下自动暂停微动效。
 */
export function shouldAnimateLottieMicro(input: LottieGuardInput): boolean {
  return input.active && !input.isAmoled && !input.documentHidden && !input.reducedMotion;
}

export interface LottieMicroHandle {
  setActive: (active: boolean) => void;
  destroy: () => void;
}

const activeHandles = new Set<() => void>();
let globalVisibilityBound = false;

function bindGlobalVisibility(): void {
  if (globalVisibilityBound || typeof document === 'undefined') return;
  globalVisibilityBound = true;
  document.addEventListener('visibilitychange', () => {
    activeHandles.forEach((sync) => sync());
  });
}

export function syncAllLottieMicroGuards(): void {
  activeHandles.forEach((sync) => sync());
}

export function mountLottieMicro(
  container: HTMLElement | null | undefined,
  name: LottieMicroName,
  options: { loop?: boolean; active?: boolean; speed?: number } = {}
): LottieMicroHandle {
  if (!container) {
    return { setActive: () => {}, destroy: () => {} };
  }
  bindGlobalVisibility();

  const data = LOTTIE_ASSETS[name];
  const loop = options.loop ?? true;
  let desiredActive = options.active ?? true;
  let anim: AnimationItem | null = null;

  try {
    container.innerHTML = '';
    anim = lottie.loadAnimation({
      container,
      renderer: 'svg',
      loop,
      autoplay: false,
      animationData: JSON.parse(JSON.stringify(data))
    });
    if (options.speed && options.speed > 0) {
      anim.setSpeed(options.speed);
    }
  } catch {
    return { setActive: () => {}, destroy: () => {} };
  }

  const syncPlayState = () => {
    if (!anim) return;
    const isAmoled =
      typeof document !== 'undefined' &&
      (document.body.classList.contains('amoled') || document.documentElement.classList.contains('theme-amoled'));
    const hidden = typeof document !== 'undefined' && document.hidden;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (shouldAnimateLottieMicro({ active: desiredActive, isAmoled, documentHidden: hidden, reducedMotion: reduced })) {
      anim.play();
    } else {
      anim.goToAndStop(18, true);
    }
  };

  activeHandles.add(syncPlayState);
  syncPlayState();

  return {
    setActive(next: boolean) {
      desiredActive = next;
      syncPlayState();
    },
    destroy() {
      activeHandles.delete(syncPlayState);
      if (anim) {
        try {
          anim.destroy();
        } catch { /* ignore */ }
        anim = null;
      }
      container.innerHTML = '';
    }
  };
}
