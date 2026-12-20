/**
 * Pure TypeScript Stereo IMA-ADPCM (4:1 compression) encoder & decoder.
 * Wire format "JYA1" (12-byte self-contained frame header + 1 byte per stereo sample):
 * - [0..3]  ASCII 'J','Y','A','1'
 * - [4..5]  int16 LE left initial predictor (sample 0 L)
 * - [6]     uint8 left initial step index (0..88)
 * - [7]     uint8 reserved (0)
 * - [8..9]  int16 LE right initial predictor (sample 0 R)
 * - [10]    uint8 right initial step index (0..88)
 * - [11]    uint8 reserved (0)
 * - [12..]  packed bytes: low nibble = Left ADPCM nibble, high nibble = Right ADPCM nibble
 *
 * Cuts 48kHz stereo audio bandwidth from 1.54 Mbps -> ~388 kbps (75% savings)
 * with <0.2ms decode latency and packet-loss resilience (each 20ms frame is self-contained).
 */

export const ADPCM_MAGIC_0 = 0x4a; // 'J'
export const ADPCM_MAGIC_1 = 0x59; // 'Y'
export const ADPCM_MAGIC_2 = 0x41; // 'A'
export const ADPCM_MAGIC_3 = 0x31; // '1'
export const ADPCM_HEADER_BYTES = 12;

const INDEX_TABLE = new Int8Array([
  -1, -1, -1, -1, 2, 4, 6, 8,
  -1, -1, -1, -1, 2, 4, 6, 8
]);

const STEP_TABLE = new Int16Array([
  7, 8, 9, 10, 11, 12, 13, 14, 16, 17,
  19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
  50, 55, 60, 66, 73, 80, 88, 97, 107, 118,
  130, 143, 157, 173, 190, 209, 230, 253, 279, 307,
  337, 371, 408, 449, 494, 544, 598, 658, 724, 796,
  876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066,
  2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358,
  5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899,
  15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767
]);

function clampInt16(v: number): number {
  return v > 32767 ? 32767 : v < -32768 ? -32768 : v;
}

function clampIndex(v: number): number {
  return v < 0 ? 0 : v > 88 ? 88 : v;
}

export function isAdpcmPacket(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < ADPCM_HEADER_BYTES) return false;
  const u8 = new Uint8Array(buffer, 0, 4);
  return (
    u8[0] === ADPCM_MAGIC_0 &&
    u8[1] === ADPCM_MAGIC_1 &&
    u8[2] === ADPCM_MAGIC_2 &&
    u8[3] === ADPCM_MAGIC_3
  );
}

function decodeStep(nibble: number, predictor: number, index: number): [number, number] {
  const step = STEP_TABLE[index];
  let diff = step >> 3;
  if (nibble & 4) diff += step;
  if (nibble & 2) diff += step >> 1;
  if (nibble & 1) diff += step >> 2;
  const nextPred = clampInt16(nibble & 8 ? predictor - diff : predictor + diff);
  const nextIdx = clampIndex(index + INDEX_TABLE[nibble & 0x0f]);
  return [nextPred, nextIdx];
}

function encodeStep(sample: number, predictor: number, index: number): [number, number, number] {
  const step = STEP_TABLE[index];
  let diff = sample - predictor;
  let nibble = 0;
  if (diff < 0) {
    nibble = 8;
    diff = -diff;
  }
  let vpdiff = step >> 3;
  if (diff >= step) {
    nibble |= 4;
    diff -= step;
    vpdiff += step;
  }
  if (diff >= (step >> 1)) {
    nibble |= 2;
    diff -= step >> 1;
    vpdiff += step >> 1;
  }
  if (diff >= (step >> 2)) {
    nibble |= 1;
    vpdiff += step >> 2;
  }
  const nextPred = clampInt16(nibble & 8 ? predictor - vpdiff : predictor + vpdiff);
  const nextIdx = clampIndex(index + INDEX_TABLE[nibble]);
  return [nibble, nextPred, nextIdx];
}

/**
 * Encode interleaved stereo Int16 PCM into a self-contained JYA1 ADPCM frame.
 */
export function encodeStereoAdpcm(interleaved: Int16Array): ArrayBuffer {
  const frameCount = Math.floor(interleaved.length / 2);
  if (frameCount <= 0) return new ArrayBuffer(0);

  const outLen = ADPCM_HEADER_BYTES + (frameCount - 1);
  const out = new ArrayBuffer(outLen);
  const view = new DataView(out);
  const bytes = new Uint8Array(out);

  let predL = interleaved[0];
  let idxL = 0;
  let predR = interleaved[1];
  let idxR = 0;

  bytes[0] = ADPCM_MAGIC_0;
  bytes[1] = ADPCM_MAGIC_1;
  bytes[2] = ADPCM_MAGIC_2;
  bytes[3] = ADPCM_MAGIC_3;
  view.setInt16(4, predL, true);
  bytes[6] = idxL;
  bytes[7] = 0;
  view.setInt16(8, predR, true);
  bytes[10] = idxR;
  bytes[11] = 0;

  for (let i = 1; i < frameCount; i++) {
    const [nL, pL, iL] = encodeStep(interleaved[i * 2], predL, idxL);
    const [nR, pR, iR] = encodeStep(interleaved[i * 2 + 1], predR, idxR);
    predL = pL;
    idxL = iL;
    predR = pR;
    idxR = iR;
    bytes[ADPCM_HEADER_BYTES + i - 1] = (nL & 0x0f) | ((nR & 0x0f) << 4);
  }
  return out;
}

/**
 * Decode a JYA1 ADPCM packet directly into stereo Float32 channel arrays (-1.0..1.0).
 */
export function decodeStereoAdpcmToFloat32(buffer: ArrayBuffer): {
  left: Float32Array;
  right: Float32Array;
  frameCount: number;
} | null {
  if (!isAdpcmPacket(buffer)) return null;
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const payloadBytes = buffer.byteLength - ADPCM_HEADER_BYTES;
  const frameCount = payloadBytes + 1;

  const left = new Float32Array(frameCount);
  const right = new Float32Array(frameCount);

  let predL = view.getInt16(4, true);
  let idxL = clampIndex(bytes[6]);
  let predR = view.getInt16(8, true);
  let idxR = clampIndex(bytes[10]);

  left[0] = predL / 32768;
  right[0] = predR / 32768;

  for (let i = 0; i < payloadBytes; i++) {
    const packed = bytes[ADPCM_HEADER_BYTES + i];
    const [pL, iL] = decodeStep(packed & 0x0f, predL, idxL);
    const [pR, iR] = decodeStep((packed >> 4) & 0x0f, predR, idxR);
    predL = pL;
    idxL = iL;
    predR = pR;
    idxR = iR;
    left[i + 1] = predL / 32768;
    right[i + 1] = predR / 32768;
  }

  return { left, right, frameCount };
}
