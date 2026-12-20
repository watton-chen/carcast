import { describe, expect, it } from 'vitest';
import {
  ADPCM_HEADER_BYTES,
  decodeStereoAdpcmToFloat32,
  encodeStereoAdpcm,
  isAdpcmPacket
} from './adpcm';

describe('Stereo IMA-ADPCM 4:1 audio codec', () => {
  it('compresses 20ms 48kHz stereo frame by ~75% and preserves waveform closely', () => {
    const frames = 960; // 20ms @ 48kHz
    const pcm = new Int16Array(frames * 2);
    for (let i = 0; i < frames; i++) {
      // Smooth 440Hz L & 660Hz R sine waves
      pcm[i * 2] = Math.round(Math.sin((2 * Math.PI * 440 * i) / 48000) * 18000);
      pcm[i * 2 + 1] = Math.round(Math.sin((2 * Math.PI * 660 * i) / 48000) * 14000);
    }

    const encoded = encodeStereoAdpcm(pcm);
    expect(isAdpcmPacket(encoded)).toBe(true);
    expect(encoded.byteLength).toBe(ADPCM_HEADER_BYTES + (frames - 1));
    expect(encoded.byteLength).toBeLessThan(pcm.byteLength * 0.27); // >73% reduction

    const decoded = decodeStereoAdpcmToFloat32(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded!.frameCount).toBe(frames);

    // Check RMS error is well below audible quantization threshold
    let sqErr = 0;
    for (let i = 0; i < frames; i++) {
      const origL = pcm[i * 2] / 32768;
      const origR = pcm[i * 2 + 1] / 32768;
      sqErr += (origL - decoded!.left[i]) ** 2 + (origR - decoded!.right[i]) ** 2;
    }
    const rmsErr = Math.sqrt(sqErr / (frames * 2));
    expect(rmsErr).toBeLessThan(0.015);
  });

  it('rejects raw PCM packets cleanly so fallback path remains intact', () => {
    const raw = new ArrayBuffer(3840);
    expect(isAdpcmPacket(raw)).toBe(false);
    expect(decodeStereoAdpcmToFloat32(raw)).toBeNull();
  });
});
