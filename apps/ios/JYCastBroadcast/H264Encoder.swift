import CoreMedia
import CoreVideo
import Foundation
import ImageIO
import ReplayKit
import VideoToolbox

/// Real-time hardware VideoToolbox H.264 encoder tuned for low-latency 60fps LAN car casting.
/// Reads ReplayKit's `RPVideoSampleOrientationKey` and applies zero-CPU VideoToolbox hardware
/// scaling + rotation (`VTPixelTransferSession` + `VTPixelRotationSession`) so Portrait <-> Landscape
/// switches render upright at native aspect ratio while staying well under ReplayKit's 50 MB RAM cap.
final class H264Encoder {
    private var session: VTCompressionSession?
    private var sessionGeneration: UInt64 = 0
    private var encodedWidth: Int = 0
    private var encodedHeight: Int = 0
    private var lastOrientation: CGImagePropertyOrientation = .up
    private var lastSps: Data?
    private var lastPps: Data?
    private var lastPtsSeconds: Double?

    // Hardware scale + rotate sessions (reused across frames, allocated lazily only when rotated)
    private var transferSession: VTPixelTransferSession?
    private var rotationSession: VTPixelRotationSession?
    private var rotationSessionOrientation: CGImagePropertyOrientation = .up

    private var scaledPool: CVPixelBufferPool?
    private var scaledPoolKey: (Int, Int, OSType) = (0, 0, 0)
    private var rotatedPool: CVPixelBufferPool?
    private var rotatedPoolKey: (Int, Int, OSType) = (0, 0, 0)

    var onInitSegment: ((_ width: Int, _ height: Int, _ sps: Data, _ pps: Data) -> Void)?
    var onEncodedFrame: ((_ avccData: Data, _ durationTicks: UInt32, _ isKeyframe: Bool) -> Void)?

    private let fps: Int = 60
    private let maxLongEdge: Int = 1600

    func encode(sampleBuffer: CMSampleBuffer) {
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let srcW = CVPixelBufferGetWidth(pixelBuffer)
        let srcH = CVPixelBufferGetHeight(pixelBuffer)
        guard srcW > 0, srcH > 0 else { return }

        let orientation = Self.extractOrientation(from: sampleBuffer)
        let (scaledW, scaledH) = computeAlignedSize(srcW: srcW, srcH: srcH)
        let isQuarterTurn = (orientation == .left || orientation == .right)
        let dstW = isQuarterTurn ? scaledH : scaledW
        let dstH = isQuarterTurn ? scaledW : scaledH

        let orientationChanged = orientation != lastOrientation
        if orientationChanged {
            lastOrientation = orientation
            if orientation == .up {
                flushAuxPools()
            }
        }

        let inputBuffer: CVPixelBuffer
        if orientation == .up {
            // Fast path: upright portrait or pre-rotated landscape buffer -> zero-copy direct encode
            inputBuffer = pixelBuffer
        } else if let rotated = hardwareRotate(
            pixelBuffer: pixelBuffer,
            scaledW: scaledW,
            scaledH: scaledH,
            dstW: dstW,
            dstH: dstH,
            orientation: orientation
        ) {
            inputBuffer = rotated
        } else {
            // Fallback if rotation fails transiently: keep encoding raw dimensions so stream never stalls
            inputBuffer = pixelBuffer
        }

        let encodeW = (inputBuffer === pixelBuffer) ? scaledW : dstW
        let encodeH = (inputBuffer === pixelBuffer) ? scaledH : dstH

        let sessionRecreated = (session == nil || encodeW != encodedWidth || encodeH != encodedHeight)
        if sessionRecreated {
            recreateSession(width: encodeW, height: encodeH)
        }
        guard let session else { return }

        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        let duration = CMSampleBufferGetDuration(sampleBuffer)
        let frameProps: CFDictionary? = (orientationChanged || sessionRecreated)
            ? ([kVTEncodeFrameOptionKey_ForceKeyFrame: kCFBooleanTrue] as CFDictionary)
            : nil
        var flags = VTEncodeInfoFlags()
        VTCompressionSessionEncodeFrame(
            session,
            imageBuffer: inputBuffer,
            presentationTimeStamp: pts,
            duration: duration,
            frameProperties: frameProps,
            sourceFrameRefcon: nil,
            infoFlagsOut: &flags
        )
    }

    func invalidate() {
        sessionGeneration &+= 1
        if let session {
            VTCompressionSessionInvalidate(session)
            self.session = nil
        }
        if let transferSession {
            VTPixelTransferSessionInvalidate(transferSession)
            self.transferSession = nil
        }
        if let rotationSession {
            VTPixelRotationSessionInvalidate(rotationSession)
            self.rotationSession = nil
        }
        scaledPool = nil
        scaledPoolKey = (0, 0, 0)
        rotatedPool = nil
        rotatedPoolKey = (0, 0, 0)
        encodedWidth = 0
        encodedHeight = 0
        lastOrientation = .up
        rotationSessionOrientation = .up
        lastSps = nil
        lastPps = nil
        lastPtsSeconds = nil
    }

    static func rotationDegrees(for orientation: CGImagePropertyOrientation) -> Int {
        // ReplayKit RPVideoSampleOrientationKey reports physical device rotation (inverse of EXIF sensor orientation):
        // .left (device top rotated CCW/left) -> rotate pixel buffer 90° CW to restore upright landscape.
        // .right (device top rotated CW/right) -> rotate pixel buffer 90° CCW to restore upright landscape.
        switch orientation {
        case .left, .leftMirrored: return 90
        case .right, .rightMirrored: return 270
        case .down, .downMirrored: return 180
        default: return 0
        }
    }

    static func compatJpegOrientation(for orientation: CGImagePropertyOrientation) -> CGImagePropertyOrientation {
        switch orientation {
        case .left, .leftMirrored: return .right
        case .right, .rightMirrored: return .left
        case .down, .downMirrored: return .down
        default: return .up
        }
    }

    static func extractOrientation(from sampleBuffer: CMSampleBuffer) -> CGImagePropertyOrientation {
        guard let attachment = CMGetAttachment(
            sampleBuffer,
            key: RPVideoSampleOrientationKey as CFString,
            attachmentModeOut: nil
        ) as? NSNumber,
              let orientation = CGImagePropertyOrientation(rawValue: attachment.uint32Value) else {
            return .up
        }
        switch orientation {
        case .up, .upMirrored: return .up
        case .down, .downMirrored: return .down
        case .left, .leftMirrored: return .left
        case .right, .rightMirrored: return .right
        }
    }

    private func computeAlignedSize(srcW: Int, srcH: Int) -> (Int, Int) {
        let longEdge = max(srcW, srcH)
        let scale = longEdge > maxLongEdge ? Double(maxLongEdge) / Double(longEdge) : 1.0
        let w = max(320, (Int(Double(srcW) * scale) / 16) * 16)
        let h = max(320, (Int(Double(srcH) * scale) / 16) * 16)
        return (w, h)
    }

    private func flushAuxPools() {
        if let scaledPool {
            CVPixelBufferPoolFlush(scaledPool, .excessBuffers)
        }
        if let rotatedPool {
            CVPixelBufferPoolFlush(rotatedPool, .excessBuffers)
        }
    }

    private func hardwareRotate(
        pixelBuffer: CVPixelBuffer,
        scaledW: Int,
        scaledH: Int,
        dstW: Int,
        dstH: Int,
        orientation: CGImagePropertyOrientation
    ) -> CVPixelBuffer? {
        let rawFmt = CVPixelBufferGetPixelFormatType(pixelBuffer)
        let pixelFormat: OSType = (rawFmt == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
            || rawFmt == kCVPixelFormatType_420YpCbCr8BiPlanarFullRange)
            ? rawFmt
            : kCVPixelFormatType_420YpCbCr8BiPlanarFullRange

        // 1. Hardware downscale first so the rotation buffer stays tiny (~1.7 MB NV12)
        if transferSession == nil {
            var ts: VTPixelTransferSession?
            guard VTPixelTransferSessionCreate(allocator: kCFAllocatorDefault, pixelTransferSessionOut: &ts) == noErr,
                  let created = ts else {
                return nil
            }
            VTSessionSetProperty(created, key: kVTPixelTransferPropertyKey_ScalingMode, value: kVTScalingMode_Normal)
            transferSession = created
        }

        guard let ts = transferSession,
              let scaledBuffer = dequeueBuffer(
                  pool: &scaledPool,
                  poolKey: &scaledPoolKey,
                  width: scaledW,
                  height: scaledH,
                  pixelFormat: pixelFormat
              ) else {
            return nil
        }

        guard VTPixelTransferSessionTransferImage(ts, from: pixelBuffer, to: scaledBuffer) == noErr else {
            return nil
        }

        // 2. Hardware rotate scaled NV12 buffer using VTPixelRotationSession (iOS 16+)
        if rotationSession == nil {
            var rs: VTPixelRotationSession?
            guard VTPixelRotationSessionCreate(kCFAllocatorDefault, &rs) == noErr,
                  let created = rs else {
                return nil
            }
            rotationSession = created
            rotationSessionOrientation = .up
        }

        guard let rs = rotationSession else { return nil }
        if rotationSessionOrientation != orientation {
            let vtAngle: CFString
            switch Self.rotationDegrees(for: orientation) {
            case 90:
                vtAngle = kVTRotation_CW90
            case 270:
                vtAngle = kVTRotation_CCW90
            case 180:
                vtAngle = kVTRotation_180
            default:
                vtAngle = kVTRotation_0
            }
            guard VTSessionSetProperty(rs, key: kVTPixelRotationPropertyKey_Rotation, value: vtAngle) == noErr else {
                return nil
            }
            rotationSessionOrientation = orientation
        }

        guard let rotatedBuffer = dequeueBuffer(
            pool: &rotatedPool,
            poolKey: &rotatedPoolKey,
            width: dstW,
            height: dstH,
            pixelFormat: pixelFormat
        ) else {
            return nil
        }

        guard VTPixelRotationSessionRotateImage(rs, scaledBuffer, rotatedBuffer) == noErr else {
            return nil
        }
        return rotatedBuffer
    }

    private func dequeueBuffer(
        pool: inout CVPixelBufferPool?,
        poolKey: inout (Int, Int, OSType),
        width: Int,
        height: Int,
        pixelFormat: OSType
    ) -> CVPixelBuffer? {
        if pool == nil || poolKey != (width, height, pixelFormat) {
            pool = nil
            let poolAttrs: [String: Any] = [
                kCVPixelBufferPoolMinimumBufferCountKey as String: 2
            ]
            let bufferAttrs: [String: Any] = [
                kCVPixelBufferPixelFormatTypeKey as String: pixelFormat,
                kCVPixelBufferWidthKey as String: width,
                kCVPixelBufferHeightKey as String: height,
                kCVPixelBufferIOSurfacePropertiesKey as String: [:] as [String: Any]
            ]
            var createdPool: CVPixelBufferPool?
            let status = CVPixelBufferPoolCreate(
                kCFAllocatorDefault,
                poolAttrs as CFDictionary,
                bufferAttrs as CFDictionary,
                &createdPool
            )
            guard status == kCVReturnSuccess, let newPool = createdPool else {
                return nil
            }
            pool = newPool
            poolKey = (width, height, pixelFormat)
        }

        guard let activePool = pool else { return nil }
        var outBuffer: CVPixelBuffer?
        let auxAttrs: [String: Any] = [
            kCVPixelBufferPoolAllocationThresholdKey as String: 4
        ]
        let status = CVPixelBufferPoolCreatePixelBufferWithAuxAttributes(
            kCFAllocatorDefault,
            activePool,
            auxAttrs as CFDictionary,
            &outBuffer
        )
        return status == kCVReturnSuccess ? outBuffer : nil
    }

    private func recreateSession(width: Int, height: Int) {
        sessionGeneration &+= 1
        if let session {
            VTCompressionSessionInvalidate(session)
            self.session = nil
        }
        encodedWidth = 0
        encodedHeight = 0
        lastSps = nil
        lastPps = nil
        lastPtsSeconds = nil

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
                let dims = CMVideoFormatDescriptionGetDimensions(fmt)
                let w = dims.width > 0 ? Int(dims.width) : encodedWidth
                let h = dims.height > 0 ? Int(dims.height) : encodedHeight
                if sps != lastSps || pps != lastPps {
                    lastSps = sps
                    lastPps = pps
                    onInitSegment?(w, h, sps, pps)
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
