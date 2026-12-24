import { describe, expect, it } from 'vitest';
import {
  CARLINK_MAX_AUTO_RECONNECTS,
  computeCarLinkAudioActive,
  computeCarLinkAutoReconnectDelayMs,
  normalizeCarLinkAudioMode,
  patchCarLinkAnswerSdp
} from '../index';

describe('CarLink WebRTC Answer SDP & Audio State', () => {
  it('rewrites a=setup:active to a=setup:passive for Mbed TLS 3.6 DTLS compatibility', () => {
    const raw = [
      'v=0',
      'o=- 123 2 IN IP4 127.0.0.1',
      'm=video 9 UDP/TLS/RTP/SAVPF 96',
      'a=setup:active',
      'm=audio 9 UDP/TLS/RTP/SAVPF 112 111',
      'a=setup:active',
      'a=rtpmap:112 red/48000/2'
    ].join('\r\n');

    const patched = patchCarLinkAnswerSdp(raw);
    expect(patched).not.toContain('a=setup:active');
    expect(patched.match(/a=setup:passive/g)?.length).toBe(2);
    expect(patched).toContain('a=rtpmap:112 red/48000/2');
  });

  it('normalizes carlink browser audio route labels including autoplay-blocked unlock state', () => {
    expect(normalizeCarLinkAudioMode(true, false)).toEqual({ label: '车机出声', route: 'car' });
    expect(normalizeCarLinkAudioMode(true, true)).toEqual({ label: '开启声音', route: 'unlock' });
    expect(normalizeCarLinkAudioMode(false, false)).toEqual({ label: '手机/蓝牙', route: 'phone' });
    expect(normalizeCarLinkAudioMode(false, true)).toEqual({ label: '手机/蓝牙', route: 'phone' });
  });

  it('requires unlocked, playing, fresh, unmuted browser audio before taking ownership from phone', () => {
    expect(
      computeCarLinkAudioActive({
        browserAudio: true,
        playing: true,
        unlocked: true,
        fresh: true,
        muted: false,
        paused: false
      })
    ).toBe(true);

    expect(
      computeCarLinkAudioActive({
        browserAudio: true,
        playing: true,
        unlocked: false,
        fresh: true,
        muted: false,
        paused: false
      })
    ).toBe(false);

    expect(
      computeCarLinkAudioActive({
        browserAudio: true,
        playing: true,
        unlocked: true,
        fresh: false,
        muted: false,
        paused: false
      })
    ).toBe(false);

    expect(
      computeCarLinkAudioActive({
        browserAudio: false,
        playing: true,
        unlocked: true,
        fresh: true,
        muted: false,
        paused: false
      })
    ).toBe(false);
  });

  it('computes bounded exponential backoff for CarLink auto-reconnect recovery', () => {
    expect(computeCarLinkAutoReconnectDelayMs(0, 'disconnected')).toBe(2000);
    expect(computeCarLinkAutoReconnectDelayMs(0, 'failed')).toBe(1500);
    expect(computeCarLinkAutoReconnectDelayMs(1, 'failed')).toBe(3000);
    expect(computeCarLinkAutoReconnectDelayMs(2, 'disconnected')).toBe(6000);
    expect(computeCarLinkAutoReconnectDelayMs(4, 'failed')).toBe(6000);
    expect(computeCarLinkAutoReconnectDelayMs(CARLINK_MAX_AUTO_RECONNECTS, 'failed')).toBeNull();
    expect(computeCarLinkAutoReconnectDelayMs(-1, 'failed')).toBeNull();
  });
});
