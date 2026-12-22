import CoreMedia
import CoreVideo
import Foundation
import VideoToolbox

/// Real-time hardware VideoToolbox H.264 encoder tuned for low-latency 60fps LAN car casting.
/// Outputs AVCC 4-byte length-prefixed NALU frames plus SPS/PPS parameter sets for Fmp4Muxer.
final class H264Encoder {
    private var session: VTCompressionSession?
    private var encodedWidth: Int = 0
    private var encodedHeight: Int = 0
    private var lastSps: Data?
    private var lastPps: Data?
    private var lastPtsSeconds: Double?

    var onInitSegment: ((_ width: Int, _ height: Int, _ sps: Data, _ pps: Data) -> Void)?
    var onEncodedFrame: ((_ avccData: Data, _ durationTicks: UInt32, _ isKeyframe: Bool) -> Void)?

    private let fps: Int = 60
    private let maxLongEdge: Int = 1600

    func encode(sampleBuffer: CMSampleBuffer) {
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let srcW = CVPixelBufferGetWidth(pixelBuffer)
        let srcH = CVPixelBufferGetHeight(pixelBuffer)
        guard srcW > 0, srcH > 0 else { return }

        let (dstW, dstH) = computeAlignedSize(srcW: srcW, srcH: srcH)
        if session == nil || dstW != encodedWidth || dstH != encodedHeight {
            recreateSession(width: dstW, height: dstH)
        }
        guard let session else { return }

        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        let duration = CMSampleBufferGetDuration(sampleBuffer)
        var flags = VTEncodeInfoFlags()
        VTCompressionSessionEncodeFrame(
            session,
            imageBuffer: pixelBuffer,
            presentationTimeStamp: pts,
            duration: duration,
            frameProperties: nil,
            sourceFrameRefcon: nil,
            infoFlagsOut: &flags
        )
    }

    func invalidate() {
        if let session {
            VTCompressionSessionInvalidate(session)
            self.session = nil
        }
        encodedWidth = 0
        encodedHeight = 0
        lastSps = nil
        lastPps = nil
        lastPtsSeconds = nil
    }

    private func computeAlignedSize(srcW: Int, srcH: Int) -> (Int, Int) {
        let longEdge = max(srcW, srcH)
        let scale = longEdge > maxLongEdge ? Double(maxLongEdge) / Double(longEdge) : 1.0
        let w = max(320, (Int(Double(srcW) * scale) / 16) * 16)
        let h = max(320, (Int(Double(srcH) * scale) / 16) * 16)
        return (w, h)
    }

    private func recreateSession(width: Int, height: Int) {
        invalidate()
        var newSession: VTCompressionSession?
        let refcon = Unmanaged.passUnretained(self).toOpaque()
        let status = VTCompressionSessionCreate(
            allocator: kCFAllocatorDefault,
            width: Int32(width),
            height: Int32(height),
            codecType: kCMVideoCodecType_H264,
            encoderSpecification: nil,
            imageBufferAttributes: nil,
            compressedDataAllocator: nil,
            outputCallback: { outputCallbackRefCon, _, status, _, sampleBuffer in
                guard status == noErr,
                      let ref = outputCallbackRefCon,
                      let sb = sampleBuffer else { return }
                let encoder = Unmanaged<H264Encoder>.fromOpaque(ref).takeUnretainedValue()
                encoder.handleEncodedSample(sb)
            },
            refcon: refcon,
            compressionSessionOut: &newSession
        )
        guard status == noErr, let s = newSession else { return }

        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_ProfileLevel, value: kVTProfileLevel_H264_High_AutoLevel)
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_ExpectedFrameRate, value: NSNumber(value: fps))
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_MaxKeyFrameInterval, value: NSNumber(value: fps))
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration, value: NSNumber(value: 1.0))
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_AverageBitRate, value: NSNumber(value: 7_500_000))
        VTSessionSetProperty(s, key: kVTCompressionPropertyKey_DataRateLimits, value: [1_200_000, 1] as CFArray)
        VTCompressionSessionPrepareToEncodeFrames(s)

        self.session = s
        self.encodedWidth = width
        self.encodedHeight = height
    }

    private func handleEncodedSample(_ sampleBuffer: CMSampleBuffer) {
        guard CMSampleBufferDataIsReady(sampleBuffer) else { return }

        var isKeyframe = true
        if let attachments = CMSampleBufferGetSampleAttachmentsArray(sampleBuffer, createIfNecessary: false) as? [[CFString: Any]],
           let first = attachments.first,
           let notSync = first[kCMSampleAttachmentKey_NotSync] as? Bool {
            isKeyframe = !notSync
        }

        if isKeyframe, let fmt = CMSampleBufferGetFormatDescription(sampleBuffer) {
            if let (sps, pps) = extractSpsPps(from: fmt) {
                if sps != lastSps || pps != lastPps {
                    lastSps = sps
                    lastPps = pps
                    onInitSegment?(encodedWidth, encodedHeight, sps, pps)
                }
            }
        }

        guard let blockBuffer = CMSampleBufferGetDataBuffer(sampleBuffer) else { return }
        var totalLen = 0
        var dataPtr: UnsafeMutablePointer<Int8>?
        guard CMBlockBufferGetDataPointer(blockBuffer, atOffset: 0, lengthAtOffsetOut: nil, totalLengthOut: &totalLen, dataPointerOut: &dataPtr) == kCMBlockBufferNoErr,
              let ptr = dataPtr, totalLen > 4 else { return }

        let avccData = Data(bytes: ptr, count: totalLen)
        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer).seconds
        var durTicks: UInt32 = 1500 // 90000 / 60
        if pts.isFinite {
            if let prev = lastPtsSeconds {
                let dt = max(0.008, min(0.15, pts - prev))
                durTicks = UInt32(dt * 90_000.0)
            }
            lastPtsSeconds = pts
        }

        onEncodedFrame?(avccData, durTicks, isKeyframe)
    }

    private func extractSpsPps(from format: CMFormatDescription) -> (Data, Data)? {
        var spsPtr: UnsafePointer<UInt8>?
        var spsLen: Int = 0
        var ppsPtr: UnsafePointer<UInt8>?
        var ppsLen: Int = 0
        guard CMVideoFormatDescriptionGetH264ParameterSetAtIndex(format, parameterSetIndex: 0, parameterSetPointerOut: &spsPtr, parameterSetSizeOut: &spsLen, parameterSetCountOut: nil, nalUnitHeaderLengthOut: nil) == noErr,
              CMVideoFormatDescriptionGetH264ParameterSetAtIndex(format, parameterSetIndex: 1, parameterSetPointerOut: &ppsPtr, parameterSetSizeOut: &ppsLen, parameterSetCountOut: nil, nalUnitHeaderLengthOut: nil) == noErr,
              let sPtr = spsPtr, let pPtr = ppsPtr, spsLen > 0, ppsLen > 0 else {
            return nil
        }
        return (Data(bytes: sPtr, count: spsLen), Data(bytes: pPtr, count: ppsLen))
    }
}
