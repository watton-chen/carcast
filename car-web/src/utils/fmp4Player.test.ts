import { describe, expect, it } from 'vitest';
import { computeInitSignature, FMP4_FLAG_INIT, FMP4_FLAG_KEYFRAME, isFmp4Packet, parseFmp4Packet } from './fmp4Player';

describe('fmp4Player binary framing', () => {
  it('detects JYF4 magic header and rejects non-fMP4 audio packets', () => {
    const valid = new Uint8Array([0x4a, 0x59, 0x46, 0x34, FMP4_FLAG_INIT, 0x00, 0x00, 0x00, 0x18]);
    expect(isFmp4Packet(valid.buffer)).toBe(true);
    const parsed = parseFmp4Packet(valid.buffer);
    expect(parsed?.flags).toBe(FMP4_FLAG_INIT);
    expect(parsed?.payload.byteLength).toBe(4);

    const keyPkt = new Uint8Array([0x4a, 0x59, 0x46, 0x34, FMP4_FLAG_KEYFRAME, 0xaa, 0xbb]);
    expect(parseFmp4Packet(keyPkt.buffer)?.flags).toBe(FMP4_FLAG_KEYFRAME);

    const adpcm = new Uint8Array([0x4a, 0x59, 0x41, 0x31, 0x00, 0x01, 0x02]);
    expect(isFmp4Packet(adpcm.buffer)).toBe(false);
    expect(parseFmp4Packet(adpcm.buffer)).toBeNull();
  });

  it('distinguishes portrait vs landscape fMP4 init segments by signature', () => {
    const portraitInit = new Uint8Array([0x00, 0x00, 0x02, 0xe0, 0x00, 0x00, 0x06, 0x40]);
    const landscapeInit = new Uint8Array([0x00, 0x00, 0x06, 0x40, 0x00, 0x00, 0x02, 0xe0]);
    expect(computeInitSignature(portraitInit)).not.toBe(computeInitSignature(landscapeInit));
    expect(computeInitSignature(portraitInit)).toBe(computeInitSignature(new Uint8Array(portraitInit)));
  });
});
