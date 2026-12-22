import { describe, expect, it } from 'vitest';
import {
  CastRecoveryTracker,
  COMPAT_FALLBACK_THRESHOLD_MS,
  IDR_STALL_THRESHOLD_MS,
  STABLE_RESET_MS
} from './castRecovery';

describe('CastRecoveryTracker 3-layer black-screen self-healing', () => {
  it('progresses from waiting_decode -> request_idr at 4.5s -> suggest_compat at 10s', () => {
    const tracker = new CastRecoveryTracker();
    const base = {
      casting: true,
      pageVisible: true,
      wsConnected: true,
      packetsReceived: 42,
      framesDecoded: 0,
      lastPresentedAtMs: null,
      videoReadyState: 1,
      videoPaused: false,
      autoplayBlocked: false
    };

    const s0 = tracker.evaluate({ ...base, nowMs: 1000 });
    expect(s0.status).toBe('waiting_decode');
    expect(s0.action).toBe('none');

    const sIdr = tracker.evaluate({ ...base, nowMs: 1000 + IDR_STALL_THRESHOLD_MS });
    expect(sIdr.status).toBe('recovering_idr');
    expect(sIdr.action).toBe('request_idr');

    // Second tick inside IDR window does not spam duplicate IDR requests
    const sIdr2 = tracker.evaluate({ ...base, nowMs: 1000 + IDR_STALL_THRESHOLD_MS + 500 });
    expect(sIdr2.status).toBe('recovering_idr');
    expect(sIdr2.action).toBe('none');

    // At 10s without any presented frame -> suggests /compat fallback
    const sCompat = tracker.evaluate({ ...base, nowMs: 1000 + COMPAT_FALLBACK_THRESHOLD_MS });
    expect(sCompat.status).toBe('suggest_compat');
    expect(sCompat.action).toBe('suggest_compat');
  });

  it('recognizes healthy presentation and resets reconnect backoff after 5s stability', () => {
    const tracker = new CastRecoveryTracker();
    expect(tracker.nextReconnectDelayMs()).toBe(1500);
    expect(tracker.nextReconnectDelayMs()).toBe(3000);
    expect(tracker.getReconnectAttempt()).toBe(2);

    const healthy = {
      casting: true,
      pageVisible: true,
      wsConnected: true,
      packetsReceived: 120,
      framesDecoded: 60,
      lastPresentedAtMs: 5000,
      videoReadyState: 4,
      videoPaused: false,
      autoplayBlocked: false
    };

    expect(tracker.evaluate({ ...healthy, nowMs: 5100 }).status).toBe('ready');
    expect(tracker.evaluate({ ...healthy, nowMs: 5100 + STABLE_RESET_MS, lastPresentedAtMs: 5100 + STABLE_RESET_MS - 100 }).status).toBe('ready');
    expect(tracker.getReconnectAttempt()).toBe(0);
  });

  it('surfaces autoplay_blocked immediately instead of misdiagnosing decoder stall', () => {
    const tracker = new CastRecoveryTracker();
    const res = tracker.evaluate({
      nowMs: 20000,
      casting: true,
      pageVisible: true,
      wsConnected: true,
      packetsReceived: 50,
      framesDecoded: 0,
      lastPresentedAtMs: null,
      videoReadyState: 2,
      videoPaused: true,
      autoplayBlocked: true
    });
    expect(res.status).toBe('autoplay_blocked');
    expect(res.action).toBe('none');
  });

  it('keeps static phone screen ready without false IDR/compat recovery when stats poll trails rVFC', () => {
    const tracker = new CastRecoveryTracker();
    // Frame presented via requestVideoFrameCallback at t=1000ms, 500ms poll reads packets at t=1380ms
    const first = tracker.evaluate({
      nowMs: 1380,
      casting: true,
      pageVisible: true,
      wsConnected: true,
      packetsReceived: 95,
      framesDecoded: 40,
      lastPresentedAtMs: 1000,
      videoReadyState: 4,
      videoPaused: false,
      autoplayBlocked: false
    });
    expect(first.status).toBe('ready');

    // Phone stays completely static (map / lyrics) for 30 seconds: zero new packets, rVFC still 1000ms
    for (const dt of [3000, 6000, 12000, 30000]) {
      const tick = tracker.evaluate({
        nowMs: 1380 + dt,
        casting: true,
        pageVisible: true,
        wsConnected: true,
        packetsReceived: 95,
        framesDecoded: 40,
        lastPresentedAtMs: 1000,
        videoReadyState: 4,
        videoPaused: false,
        autoplayBlocked: false
      });
      expect(tick.status).toBe('ready');
      expect(tick.action).toBe('none');
    }
  });
});
