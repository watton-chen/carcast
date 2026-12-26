/**
 * JY Cast HarmonyOS NEXT — Fragmented MP4 (fMP4) Live Muxer
 * Emits JYF4-prefixed binary frames directly consumable by car-web's fmp4Player.ts (MSE / SourceBuffer).
 * Frame wire format:
 *   [0..3] ASCII "JYF4"
 *   [4]    packetType: 0x01 = init segment (ftyp+moov), 0x02 = media segment (moof+mdat)
 *   [5..7] reserved (0)
 *   [8..]  raw ISO BMFF bytes
 */

const TIMESCALE = 90000;

export class Fmp4Muxer {
  private sps: Uint8Array | null = null;
  private pps: Uint8Array | null = null;
  private initSegment: Uint8Array | null = null;
  private seqNumber: number = 1;
  private baseDecodeTime: number = 0;
  private width: number = 1280;
  private height: number = 720;
  private fps: number = 60;

  configure(width: number, height: number, fps: number): void {
    this.width = width;
    this.height = height;
    this.fps = Math.max(15, Math.min(60, fps));
    this.sps = null;
    this.pps = null;
    this.initSegment = null;
    this.seqNumber = 1;
    this.baseDecodeTime = 0;
  }

  getInitPacket(): Uint8Array | null {
    return this.initSegment ? this.wrapJyf4(0x01, this.initSegment) : null;
  }

  /**
   * Ingest an Annex-B H.264 buffer from OH_VideoEncoder and return 0..2 JYF4 packets
   * (init packet when SPS+PPS first become ready, plus media fragment packet for video slices).
   */
  pushAnnexB(annexB: Uint8Array): Uint8Array[] {
    const nalus = this.splitAnnexB(annexB);
    const out: Uint8Array[] = [];
    const sampleNalus: Uint8Array[] = [];
    let isKeyFrame = false;

    for (let i = 0; i < nalus.length; i++) {
      const nalu = nalus[i];
      if (nalu.length === 0) continue;
      const nalType = nalu[0] & 0x1f;
      if (nalType === 7) {
        this.sps = nalu;
      } else if (nalType === 8) {
        this.pps = nalu;
      } else if (nalType === 5) {
        isKeyFrame = true;
        sampleNalus.push(nalu);
      } else if (nalType === 1) {
        sampleNalus.push(nalu);
      }
    }

    if (this.sps && this.pps && !this.initSegment) {
      this.initSegment = this.buildInitSegment(this.sps, this.pps);
      out.push(this.wrapJyf4(0x01, this.initSegment));
    }

    if (this.initSegment && sampleNalus.length > 0) {
      const avccSample = this.packAvccSample(sampleNalus);
      const frag = this.buildMediaFragment(avccSample, isKeyFrame);
      out.push(this.wrapJyf4(0x02, frag));
    }

    return out;
  }

  private wrapJyf4(kind: number, payload: Uint8Array): Uint8Array {
    const buf = new Uint8Array(8 + payload.length);
    buf[0] = 0x4a; // J
    buf[1] = 0x59; // Y
    buf[2] = 0x46; // F
    buf[3] = 0x34; // 4
    buf[4] = kind;
    buf[5] = 0;
    buf[6] = 0;
    buf[7] = 0;
    buf.set(payload, 8);
    return buf;
  }

  private splitAnnexB(data: Uint8Array): Uint8Array[] {
    const res: Uint8Array[] = [];
    let start = -1;
    let i = 0;
    while (i + 3 <= data.length) {
      const is4 = i + 4 <= data.length && data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 0 && data[i + 3] === 1;
      const is3 = !is4 && data[i] === 0 && data[i + 1] === 0 && data[i + 2] === 1;
      if (is4 || is3) {
        if (start >= 0 && i > start) {
          res.push(data.subarray(start, i));
        }
        i += is4 ? 4 : 3;
        start = i;
      } else {
        i++;
      }
    }
    if (start >= 0 && start < data.length) {
      res.push(data.subarray(start));
    }
    return res;
  }

  private packAvccSample(nalus: Uint8Array[]): Uint8Array {
    let total = 0;
    for (let i = 0; i < nalus.length; i++) {
      total += 4 + nalus[i].length;
    }
    const out = new Uint8Array(total);
    const dv = new DataView(out.buffer);
    let off = 0;
    for (let i = 0; i < nalus.length; i++) {
      dv.setUint32(off, nalus[i].length, false);
      off += 4;
      out.set(nalus[i], off);
      off += nalus[i].length;
    }
    return out;
  }

  private box(type: string, ...parts: Uint8Array[]): Uint8Array {
    let payloadLen = 0;
    for (let i = 0; i < parts.length; i++) payloadLen += parts[i].length;
    const out = new Uint8Array(8 + payloadLen);
    const dv = new DataView(out.buffer);
    dv.setUint32(0, out.length, false);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    let off = 8;
    for (let i = 0; i < parts.length; i++) {
      out.set(parts[i], off);
      off += parts[i].length;
    }
    return out;
  }

  private u32(v: number): Uint8Array {
    const b = new Uint8Array(4);
    new DataView(b.buffer).setUint32(0, v >>> 0, false);
    return b;
  }

  private buildInitSegment(sps: Uint8Array, pps: Uint8Array): Uint8Array {
    const ftyp = this.box('ftyp',
      new Uint8Array([0x69, 0x73, 0x6f, 0x35]), // isom/iso5
      this.u32(512),
      new Uint8Array([0x69, 0x73, 0x6f, 0x36, 0x61, 0x76, 0x63, 0x31, 0x6d, 0x70, 0x34, 0x31])
    );

    const mvhd = new Uint8Array(100);
    const mvhdDv = new DataView(mvhd.buffer);
    mvhdDv.setUint32(12, TIMESCALE, false);
    mvhdDv.setUint32(20, 0x00010000, false); // rate 1.0
    mvhdDv.setUint16(24, 0x0100, false); // volume 1.0
    mvhdDv.setUint32(36, 0x00010000, false);
    mvhdDv.setUint32(52, 0x00010000, false);
    mvhdDv.setUint32(68, 0x40000000, false);
    mvhdDv.setUint32(96, 2, false); // next_track_ID

    const tkhd = new Uint8Array(84);
    const tkhdDv = new DataView(tkhd.buffer);
    tkhdDv.setUint32(0, 0x00000003, false); // track enabled & in movie
    tkhdDv.setUint32(12, 1, false); // track_ID = 1
    tkhdDv.setUint32(40, 0x00010000, false);
    tkhdDv.setUint32(56, 0x00010000, false);
    tkhdDv.setUint32(72, 0x40000000, false);
    tkhdDv.setUint32(76, (this.width << 16) >>> 0, false);
    tkhdDv.setUint32(80, (this.height << 16) >>> 0, false);

    const mdhd = new Uint8Array(24);
    const mdhdDv = new DataView(mdhd.buffer);
    mdhdDv.setUint32(12, TIMESCALE, false);
    mdhdDv.setUint16(20, 0x55c4, false); // und

    const hdlr = new Uint8Array(33);
    hdlr.set([0x76, 0x69, 0x64, 0x65], 8); // vide
    hdlr.set([0x4a, 0x59, 0x43, 0x61, 0x73, 0x74, 0x00], 24);

    const vmhd = new Uint8Array([0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0]);
    const url = this.box('url ', new Uint8Array([0, 0, 0, 1]));
    const dref = this.box('dref', new Uint8Array([0, 0, 0, 0, 0, 0, 0, 1]), url);
    const dinf = this.box('dinf', dref);

    const avcc = new Uint8Array(11 + sps.length + pps.length);
    const avccDv = new DataView(avcc.buffer);
    avcc[0] = 1;
    avcc[1] = sps.length > 1 ? sps[1] : 0x64;
    avcc[2] = sps.length > 2 ? sps[2] : 0x00;
    avcc[3] = sps.length > 3 ? sps[3] : 0x2a;
    avcc[4] = 0xff;
    avcc[5] = 0xe1;
    avccDv.setUint16(6, sps.length, false);
    avcc.set(sps, 8);
    avcc[8 + sps.length] = 1;
    avccDv.setUint16(9 + sps.length, pps.length, false);
    avcc.set(pps, 11 + sps.length);

    const avc1Header = new Uint8Array(78);
    const avc1Dv = new DataView(avc1Header.buffer);
    avc1Dv.setUint16(6, 1, false);
    avc1Dv.setUint16(24, this.width, false);
    avc1Dv.setUint16(26, this.height, false);
    avc1Dv.setUint32(28, 0x00480000, false);
    avc1Dv.setUint32(32, 0x00480000, false);
    avc1Dv.setUint16(40, 1, false);
    avc1Dv.setUint16(74, 0x0018, false);
    avc1Dv.setInt16(76, -1, false);

    const avc1 = this.box('avc1', avc1Header, this.box('avcC', avcc));
    const stsd = this.box('stsd', new Uint8Array([0, 0, 0, 0, 0, 0, 0, 1]), avc1);
    const emptyTbl = new Uint8Array(8);
    const stbl = this.box('stbl',
      stsd,
      this.box('stts', emptyTbl),
      this.box('stsc', emptyTbl),
      this.box('stsz', new Uint8Array(12)),
      this.box('stco', emptyTbl)
    );
    const minf = this.box('minf', this.box('vmhd', vmhd), dinf, stbl);
    const mdia = this.box('mdia', this.box('mdhd', mdhd), this.box('hdlr', hdlr), minf);
    const trak = this.box('trak', this.box('tkhd', tkhd), mdia);

    const trex = new Uint8Array(24);
    const trexDv = new DataView(trex.buffer);
    trexDv.setUint32(4, 1, false); // track_ID
    trexDv.setUint32(8, 1, false); // default_sample_description_index
    trexDv.setUint32(12, Math.round(TIMESCALE / this.fps), false);
    const mvex = this.box('mvex', this.box('trex', trex));

    const moov = this.box('moov', this.box('mvhd', mvhd), trak, mvex);
    const out = new Uint8Array(ftyp.length + moov.length);
    out.set(ftyp, 0);
    out.set(moov, ftyp.length);
    return out;
  }

  private buildMediaFragment(sample: Uint8Array, isKeyFrame: boolean): Uint8Array {
    const duration = Math.round(TIMESCALE / this.fps);
    const mfhd = this.box('mfhd', new Uint8Array([0, 0, 0, 0]), this.u32(this.seqNumber++));

    const tfhd = new Uint8Array(12);
    const tfhdDv = new DataView(tfhd.buffer);
    tfhdDv.setUint32(0, 0x00020000, false); // default-base-is-moof
    tfhdDv.setUint32(4, 1, false); // track_ID = 1

    const tfdt = new Uint8Array(12);
    const tfdtDv = new DataView(tfdt.buffer);
    tfdtDv.setUint32(0, 0x01000000, false); // version 1 (64-bit)
    tfdtDv.setUint32(4, Math.floor(this.baseDecodeTime / 0x100000000), false);
    tfdtDv.setUint32(8, this.baseDecodeTime >>> 0, false);
    this.baseDecodeTime += duration;

    const trun = new Uint8Array(28);
    const trunDv = new DataView(trun.buffer);
    // flags: data-offset-present (0x01) + sample-duration (0x100) + sample-size (0x200) + sample-flags (0x400)
    trunDv.setUint32(0, 0x00000701, false);
    trunDv.setUint32(4, 1, false); // sample_count = 1
    // data_offset patched after moof size is known
    trunDv.setUint32(12, duration, false);
    trunDv.setUint32(16, sample.length, false);
    trunDv.setUint32(20, isKeyFrame ? 0x02000000 : 0x01010000, false);

    const traf = this.box('traf', this.box('tfhd', tfhd), this.box('tfdt', tfdt), this.box('trun', trun));
    const moof = this.box('moof', mfhd, traf);
    const dataOffset = moof.length + 8;

    // Patch trun data_offset inside moof (trun is the final box in traf)
    const trunOffsetInMoof = moof.length - (8 + trun.length) + 8 + 8;
    new DataView(moof.buffer).setUint32(trunOffsetInMoof, dataOffset, false);

    const mdat = this.box('mdat', sample);
    const out = new Uint8Array(moof.length + mdat.length);
    out.set(moof, 0);
    out.set(mdat, moof.length);
    return out;
  }
}
