import Foundation

/// Pure-Swift ISO BMFF (ISO/IEC 14496-12) fragmented MP4 muxer for low-latency MSE H.264 playback.
/// Zero external dependencies; designed to stay well under ReplayKit's 50 MB memory cap.
public final class Fmp4Muxer: @unchecked Sendable {
    private var sequenceNumber: UInt32 = 1
    private var decodeTime: UInt64 = 0
    public let timescale: UInt32

    public init(timescale: UInt32 = 90_000) {
        self.timescale = timescale
    }

    public func reset() {
        sequenceNumber = 1
        decodeTime = 0
    }

    /// Builds the ftyp + moov initialization segment for a given H.264 SPS/PPS and resolution.
    public func buildInitSegment(width: Int, height: Int, sps: Data, pps: Data) -> Data {
        reset()
        let ftyp = makeFtyp()
        let moov = makeMoov(width: UInt16(clamping: width), height: UInt16(clamping: height), sps: sps, pps: pps)
        var out = Data(capacity: ftyp.count + moov.count)
        out.append(ftyp)
        out.append(moov)
        return out
    }

    /// Wraps a single AVCC (4-byte length-prefixed NALU) H.264 access unit into a moof + mdat media segment.
    public func buildMediaSegment(avccPayload: Data, durationTicks: UInt32, isKeyframe: Bool) -> Data {
        let seq = sequenceNumber
        sequenceNumber &+= 1
        let dts = decodeTime
        decodeTime &+= UInt64(durationTicks)

        // Build mfhd
        var mfhdBody = Data(capacity: 8)
        mfhdBody.appendBE32(0) // version + flags
        mfhdBody.appendBE32(seq)
        let mfhd = box("mfhd", mfhdBody)

        // Build tfhd (flags = 0x020000: default-base-is-moof)
        var tfhdBody = Data(capacity: 8)
        tfhdBody.appendBE32(0x0002_0000)
        tfhdBody.appendBE32(1) // track_ID = 1
        let tfhd = box("tfhd", tfhdBody)

        // Build tfdt (version 1, 64-bit baseMediaDecodeTime)
        var tfdtBody = Data(capacity: 12)
        tfdtBody.appendBE32(0x0100_0000)
        tfdtBody.appendBE64(dts)
        let tfdt = box("tfdt", tfdtBody)

        // Build trun with placeholder data_offset (patched once moof size is known)
        // flags = 0x000701 (data-offset-present | sample-duration | sample-size | sample-flags)
        let sampleFlags: UInt32 = isKeyframe ? 0x0200_0000 : 0x0101_0000
        func makeTrun(dataOffset: UInt32) -> Data {
            var b = Data(capacity: 24)
            b.appendBE32(0x0000_0701)
            b.appendBE32(1) // sample_count = 1
            b.appendBE32(dataOffset)
            b.appendBE32(durationTicks)
            b.appendBE32(UInt32(avccPayload.count))
            b.appendBE32(sampleFlags)
            return box("trun", b)
        }

        let placeholderTrun = makeTrun(dataOffset: 0)
        let trafSize = 8 + tfhd.count + tfdt.count + placeholderTrun.count
        let moofSize = 8 + mfhd.count + trafSize
        let dataOffset = UInt32(moofSize + 8) // 8 bytes for mdat header

        var trafBody = Data(capacity: trafSize - 8)
        trafBody.append(tfhd)
        trafBody.append(tfdt)
        trafBody.append(makeTrun(dataOffset: dataOffset))
        let traf = box("traf", trafBody)

        var moofBody = Data(capacity: moofSize - 8)
        moofBody.append(mfhd)
        moofBody.append(traf)
        let moof = box("moof", moofBody)

        let mdat = box("mdat", avccPayload)

        var out = Data(capacity: moof.count + mdat.count)
        out.append(moof)
        out.append(mdat)
        return out
    }

    // MARK: - Box Builders

    private func makeFtyp() -> Data {
        var b = Data(capacity: 24)
        b.appendASCII("isom")
        b.appendBE32(512)
        b.appendASCII("isom")
        b.appendASCII("iso2")
        b.appendASCII("avc1")
        b.appendASCII("mp41")
        return box("ftyp", b)
    }

    private func makeMoov(width: UInt16, height: UInt16, sps: Data, pps: Data) -> Data {
        var b = Data()
        b.append(makeMvhd())
        b.append(makeTrak(width: width, height: height, sps: sps, pps: pps))
        b.append(makeMvex())
        return box("moov", b)
    }

    private func makeMvhd() -> Data {
        var b = Data(capacity: 100)
        b.appendBE32(0) // version + flags
        b.appendBE32(0) // creation_time
        b.appendBE32(0) // modification_time
        b.appendBE32(timescale)
        b.appendBE32(0) // duration
        b.appendBE32(0x0001_0000) // rate 1.0
        b.appendBE16(0x0100) // volume 1.0
        b.append(Data(count: 10)) // reserved
        // Identity matrix (36 bytes)
        b.appendBE32(0x0001_0000); b.appendBE32(0); b.appendBE32(0)
        b.appendBE32(0); b.appendBE32(0x0001_0000); b.appendBE32(0)
        b.appendBE32(0); b.appendBE32(0); b.appendBE32(0x4000_0000)
        b.append(Data(count: 24)) // pre_defined
        b.appendBE32(2) // next_track_ID
        return box("mvhd", b)
    }

    private func makeTrak(width: UInt16, height: UInt16, sps: Data, pps: Data) -> Data {
        var b = Data()
        b.append(makeTkhd(width: width, height: height))
        b.append(makeMdia(width: width, height: height, sps: sps, pps: pps))
        return box("trak", b)
    }

    private func makeTkhd(width: UInt16, height: UInt16) -> Data {
        var b = Data(capacity: 84)
        b.appendBE32(0x0000_0003) // version 0, flags=enabled|in_movie
        b.appendBE32(0) // creation
        b.appendBE32(0) // modification
        b.appendBE32(1) // track_ID
        b.appendBE32(0) // reserved
        b.appendBE32(0) // duration
        b.append(Data(count: 8)) // reserved
        b.appendBE16(0) // layer
        b.appendBE16(0) // alternate_group
        b.appendBE16(0) // volume
        b.appendBE16(0) // reserved
        b.appendBE32(0x0001_0000); b.appendBE32(0); b.appendBE32(0)
        b.appendBE32(0); b.appendBE32(0x0001_0000); b.appendBE32(0)
        b.appendBE32(0); b.appendBE32(0); b.appendBE32(0x4000_0000)
        b.appendBE32(UInt32(width) << 16)
        b.appendBE32(UInt32(height) << 16)
        return box("tkhd", b)
    }

    private func makeMdia(width: UInt16, height: UInt16, sps: Data, pps: Data) -> Data {
        var b = Data()
        // mdhd
        var mdhd = Data(capacity: 24)
        mdhd.appendBE32(0)
        mdhd.appendBE32(0)
        mdhd.appendBE32(0)
        mdhd.appendBE32(timescale)
        mdhd.appendBE32(0)
        mdhd.appendBE16(0x55C4) // language und
        mdhd.appendBE16(0)
        b.append(box("mdhd", mdhd))

        // hdlr
        var hdlr = Data()
        hdlr.appendBE32(0)
        hdlr.appendBE32(0)
        hdlr.appendASCII("vide")
        hdlr.append(Data(count: 12))
        hdlr.appendASCII("VideoHandler")
        hdlr.append(0)
        b.append(box("hdlr", hdlr))

        // minf
        b.append(makeMinf(width: width, height: height, sps: sps, pps: pps))
        return box("mdia", b)
    }

    private func makeMinf(width: UInt16, height: UInt16, sps: Data, pps: Data) -> Data {
        var b = Data()
        // vmhd
        var vmhd = Data(capacity: 12)
        vmhd.appendBE32(0x0000_0001)
        vmhd.append(Data(count: 8))
        b.append(box("vmhd", vmhd))

        // dinf -> dref -> url
        var urlBox = Data(capacity: 4)
        urlBox.appendBE32(0x0000_0001)
        var dref = Data()
        dref.appendBE32(0)
        dref.appendBE32(1)
        dref.append(box("url ", urlBox))
        b.append(box("dinf", box("dref", dref)))

        // stbl
        b.append(makeStbl(width: width, height: height, sps: sps, pps: pps))
        return box("minf", b)
    }

    private func makeStbl(width: UInt16, height: UInt16, sps: Data, pps: Data) -> Data {
        var b = Data()
        // stsd -> avc1 -> avcC
        var avcc = Data()
        avcc.append(1) // configurationVersion
        avcc.append(sps.count > 1 ? sps[sps.startIndex + 1] : 0x64) // AVCProfileIndication
        avcc.append(sps.count > 2 ? sps[sps.startIndex + 2] : 0x00) // profile_compatibility
        avcc.append(sps.count > 3 ? sps[sps.startIndex + 3] : 0x28) // AVCLevelIndication
        avcc.append(0xFF) // lengthSizeMinusOne = 3 (4-byte length prefix)
        avcc.append(0xE1) // numOfSequenceParameterSets = 1
        avcc.appendBE16(UInt16(sps.count))
        avcc.append(sps)
        avcc.append(1) // numOfPictureParameterSets = 1
        avcc.appendBE16(UInt16(pps.count))
        avcc.append(pps)

        var avc1 = Data()
        avc1.append(Data(count: 6)) // reserved
        avc1.appendBE16(1) // data_reference_index
        avc1.append(Data(count: 16)) // pre_defined + reserved
        avc1.appendBE16(width)
        avc1.appendBE16(height)
        avc1.appendBE32(0x0048_0000) // horizresolution 72 dpi
        avc1.appendBE32(0x0048_0000) // vertresolution 72 dpi
        avc1.appendBE32(0) // reserved
        avc1.appendBE16(1) // frame_count
        avc1.append(Data(count: 32)) // compressorname
        avc1.appendBE16(0x0018) // depth 24
        avc1.appendBE16(0xFFFF) // pre_defined -1
        avc1.append(box("avcC", avcc))

        var stsd = Data()
        stsd.appendBE32(0)
        stsd.appendBE32(1)
        stsd.append(box("avc1", avc1))
        b.append(box("stsd", stsd))

        // Empty sample tables required for fragmented MP4
        let emptyTable = Data([0, 0, 0, 0, 0, 0, 0, 0])
        b.append(box("stts", emptyTable))
        b.append(box("stsc", emptyTable))
        b.append(box("stsz", Data([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])))
        b.append(box("stco", emptyTable))
        return box("stbl", b)
    }

    private func makeMvex() -> Data {
        var trex = Data(capacity: 24)
        trex.appendBE32(0) // version + flags
        trex.appendBE32(1) // track_ID
        trex.appendBE32(1) // default_sample_description_index
        trex.appendBE32(timescale / 60) // default_sample_duration (1500 @ 90kHz)
        trex.appendBE32(0) // default_sample_size
        trex.appendBE32(0) // default_sample_flags
        return box("mvex", box("trex", trex))
    }

    private func box(_ type: String, _ body: Data) -> Data {
        var out = Data(capacity: 8 + body.count)
        out.appendBE32(UInt32(8 + body.count))
        out.appendASCII(type)
        out.append(body)
        return out
    }
}

private extension Data {
    mutating func appendBE16(_ v: UInt16) {
        append(UInt8((v >> 8) & 0xFF))
        append(UInt8(v & 0xFF))
    }

    mutating func appendBE32(_ v: UInt32) {
        append(UInt8((v >> 24) & 0xFF))
        append(UInt8((v >> 16) & 0xFF))
        append(UInt8((v >> 8) & 0xFF))
        append(UInt8(v & 0xFF))
    }

    mutating func appendBE64(_ v: UInt64) {
        appendBE32(UInt32((v >> 32) & 0xFFFF_FFFF))
        appendBE32(UInt32(v & 0xFFFF_FFFF))
    }

    mutating func appendASCII(_ s: String) {
        append(contentsOf: s.utf8)
    }
}
