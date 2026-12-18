import AVFoundation
import CoreGraphics
import CoreMedia
import Foundation
import ScreenCaptureKit

public struct CaptureSourceItem: Identifiable, Hashable {
    public enum Kind: Hashable {
        case display(CGDirectDisplayID)
        case window(CGWindowID)
    }

    public let id: String
    public let kind: Kind
    public let title: String
    public let frame: CGRect

    public var isDisplay: Bool {
        if case .display = kind { return true }
        return false
    }
}

public final class ScreenCaptureEngine: NSObject, SCStreamOutput, SCStreamDelegate {
    private let videoQueue = DispatchQueue(label: "com.carcast.capture.video", qos: .userInteractive)
    private let audioQueue = DispatchQueue(label: "com.carcast.capture.audio", qos: .userInteractive)
    private var stream: SCStream?

    public private(set) var isCapturing = false
    public private(set) var activeSourceFrame: CGRect = .zero
    public private(set) var activeSourceName: String = ""

    public var onVideoFrame: ((CVPixelBuffer, Int64) -> Void)?
    public var onAudioPcm: ((Data) -> Void)?
    public var onError: ((String) -> Void)?

    public func listSources() async throws -> [CaptureSourceItem] {
        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        var items: [CaptureSourceItem] = []

        for (idx, display) in content.displays.enumerated() {
            let title = "显示器 \(idx + 1) (\(display.width)×\(display.height))"
            items.append(CaptureSourceItem(
                id: "display_\(display.displayID)",
                kind: .display(display.displayID),
                title: title,
                frame: display.frame
            ))
        }

        for win in content.windows {
            guard win.isOnScreen, win.frame.width >= 200, win.frame.height >= 150 else { continue }
            let appName = win.owningApplication?.applicationName ?? "Window"
            if appName == "CarCastApp" || appName == "Window Server" { continue }
            let rawTitle = (win.title ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
            let label = rawTitle.isEmpty ? appName : "\(appName) — \(rawTitle)"
            items.append(CaptureSourceItem(
                id: "window_\(win.windowID)",
                kind: .window(win.windowID),
                title: label,
                frame: win.frame
            ))
        }

        return items
    }

    public func start(source: CaptureSourceItem, targetHeight: Int, fps: Int, captureAudio: Bool) async throws {
        await stop()

        let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: true)
        let filter: SCContentFilter
        var sourceFrame = source.frame

        switch source.kind {
        case .display(let displayId):
            guard let display = content.displays.first(where: { $0.displayID == displayId }) else {
                throw NSError(domain: "ScreenCaptureEngine", code: 404, userInfo: [NSLocalizedDescriptionKey: "找不到所选显示器"])
            }
            sourceFrame = display.frame
            filter = SCContentFilter(display: display, excludingApplications: [], exceptingWindows: [])

        case .window(let windowId):
            guard let window = content.windows.first(where: { $0.windowID == windowId }) else {
                throw NSError(domain: "ScreenCaptureEngine", code: 404, userInfo: [NSLocalizedDescriptionKey: "找不到所选窗口"])
            }
            sourceFrame = window.frame
            filter = SCContentFilter(desktopIndependentWindow: window)
        }

        let aspect = max(0.3, min(4.0, sourceFrame.width / max(1, sourceFrame.height)))
        let outHeight = max(360, (targetHeight / 2) * 2)
        let outWidth = max(360, (Int(round(Double(outHeight) * aspect)) / 2) * 2)

        let cfg = SCStreamConfiguration()
        cfg.width = outWidth
        cfg.height = outHeight
        cfg.minimumFrameInterval = CMTime(value: 1, timescale: CMTimeScale(max(15, fps)))
        cfg.pixelFormat = kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
        cfg.showsCursor = true
        cfg.queueDepth = 4

        if captureAudio {
            cfg.capturesAudio = true
            cfg.sampleRate = 48000
            cfg.channelCount = 2
            cfg.excludesCurrentProcessAudio = true
        }

        let scStream = SCStream(filter: filter, configuration: cfg, delegate: self)
        try scStream.addStreamOutput(self, type: .screen, sampleHandlerQueue: videoQueue)
        if captureAudio {
            try scStream.addStreamOutput(self, type: .audio, sampleHandlerQueue: audioQueue)
        }
        try await scStream.startCapture()

        self.stream = scStream
        self.activeSourceFrame = sourceFrame
        self.activeSourceName = source.title
        self.isCapturing = true
    }

    public func stop() async {
        guard let scStream = stream else {
            isCapturing = false
            return
        }
        self.stream = nil
        self.isCapturing = false
        try? await scStream.stopCapture()
    }

    public func stream(_ stream: SCStream, didOutputSampleBuffer sampleBuffer: CMSampleBuffer, of outputType: SCStreamOutputType) {
        guard sampleBuffer.isValid else { return }

        switch outputType {
        case .screen:
            guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
            let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
            let ns = Int64(CMTimeGetSeconds(pts) * 1_000_000_000)
            onVideoFrame?(pixelBuffer, ns)

        case .audio:
            if let pcm = extractInterleavedInt16PCM(from: sampleBuffer) {
                onAudioPcm?(pcm)
            }

        default:
            break
        }
    }

    public func stream(_ stream: SCStream, didStopWithError error: Error) {
        isCapturing = false
        onError?(error.localizedDescription)
    }

    private func extractInterleavedInt16PCM(from sampleBuffer: CMSampleBuffer) -> Data? {
        guard let formatDesc = CMSampleBufferGetFormatDescription(sampleBuffer),
              let asbdPtr = CMAudioFormatDescriptionGetStreamBasicDescription(formatDesc) else {
            return nil
        }
        let asbd = asbdPtr.pointee
        let numFrames = CMSampleBufferGetNumSamples(sampleBuffer)
        guard numFrames > 0 else { return nil }

        let isFloat = (asbd.mFormatFlags & kAudioFormatFlagIsFloat) != 0
        let isNonInterleaved = (asbd.mFormatFlags & kAudioFormatFlagIsNonInterleaved) != 0
        let channels = Int(asbd.mChannelsPerFrame)
        guard channels >= 1 else { return nil }

        var blockBuffer: CMBlockBuffer?
        let bufferListSize = MemoryLayout<AudioBufferList>.size + max(0, channels - 1) * MemoryLayout<AudioBuffer>.size
        let rawPtr = UnsafeMutableRawPointer.allocate(byteCount: bufferListSize, alignment: MemoryLayout<AudioBufferList>.alignment)
        defer { rawPtr.deallocate() }
        let ablPtr = rawPtr.bindMemory(to: AudioBufferList.self, capacity: 1)

        let status = CMSampleBufferGetAudioBufferListWithRetainedBlockBuffer(
            sampleBuffer,
            bufferListSizeNeededOut: nil,
            bufferListOut: ablPtr,
            bufferListSize: bufferListSize,
            blockBufferAllocator: nil,
            blockBufferMemoryAllocator: nil,
            flags: kCMSampleBufferFlag_AudioBufferList_Assure16ByteAlignment,
            blockBufferOut: &blockBuffer
        )
        guard status == noErr else { return nil }

        let buffers = UnsafeMutableAudioBufferListPointer(ablPtr)
        var out = [Int16](repeating: 0, count: numFrames * 2)

        if isFloat {
            if isNonInterleaved {
                guard let leftPtr = buffers[0].mData?.assumingMemoryBound(to: Float.self) else { return nil }
                let rightPtr = buffers.count > 1 ? buffers[1].mData?.assumingMemoryBound(to: Float.self) : leftPtr
                for i in 0..<numFrames {
                    let l = max(-1.0, min(1.0, leftPtr[i]))
                    let r = max(-1.0, min(1.0, (rightPtr ?? leftPtr)[i]))
                    out[i * 2] = Int16(l * 32767.0)
                    out[i * 2 + 1] = Int16(r * 32767.0)
                }
            } else {
                guard let ptr = buffers[0].mData?.assumingMemoryBound(to: Float.self) else { return nil }
                for i in 0..<numFrames {
                    let l = max(-1.0, min(1.0, ptr[i * channels]))
                    let r = max(-1.0, min(1.0, channels > 1 ? ptr[i * channels + 1] : l))
                    out[i * 2] = Int16(l * 32767.0)
                    out[i * 2 + 1] = Int16(r * 32767.0)
                }
            }
        } else {
            return nil
        }

        return out.withUnsafeBufferPointer { Data(buffer: $0) }
    }
}
