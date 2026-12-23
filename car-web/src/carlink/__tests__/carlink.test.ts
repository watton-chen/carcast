import { describe, expect, it } from 'vitest';
import { normalizeCarLinkAudioMode, patchCarLinkAnswerSdp } from '../index';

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

  it('normalizes carlink browser audio route labels', () => {
    expect(normalizeCarLinkAudioMode(true)).toEqual({ label: '车机出声', route: 'car' });
    expect(normalizeCarLinkAudioMode(false)).toEqual({ label: '手机/蓝牙', route: 'phone' });
  });
});
