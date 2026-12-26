import CoreImage
import CoreMedia
import Foundation
import Network
import ReplayKit
import UIKit

/// ReplayKit Broadcast Upload Extension entry point.
/// Captures system-wide iOS screen (60fps H.264 hardware fMP4) + app audio (48kHz stereo PCM)
/// and streams over loopback TCP (127.0.0.1:8890) into the main JY Cast app's LAN server.
final class SampleHandler: RPBroadcastSampleHandler {
    private let queue = DispatchQueue(label: "com.carcast.ios.broadcast.pipe", qos: .userInteractive)
    private let encoder = H264Encoder()
    private let muxer = Fmp4Muxer(timescale: 90_000)
    private let ciContext = CIContext(options: [.useSoftwareRenderer: false])
    private var connection: NWConnection?
    private var isConnected = false
    private var lastJpegTs: CFTimeInterval = 0

    override func broadcastStarted(withSetupInfo setupInfo: [String: NSObject]?) {
        setupEncoderCallbacks()
        connectToMainApp()
    }

    override func broadcastPaused() {}

    override func broadcastResumed() {}

    override func broadcastFinished() {
        queue.sync {
            encoder.invalidate()
            connection?.cancel()
            connection = nil
            isConnected = false
        }
    }

    override func processSampleBuffer(_ sampleBuffer: CMSampleBuffer, with sampleBufferType: RPSampleBufferType) {
        switch sampleBufferType {
        case .video:
            queue.async { [weak self] in
                guard let self, self.isConnected else { return }
                self.encoder.encode(sampleBuffer: sampleBuffer)
                self.maybeEmitCompatJpeg(sampleBuffer: sampleBuffer)
            }
        case .audioApp:
            queue.async { [weak self] in
                guard let self, self.isConnected else { return }
                if let pcm = self.extractInt16StereoPCM(from: sampleBuffer) {
                    self.sendIngestPacket(type: 0x04, payload: pcm)
                }
            }
        case .audioMic:
            break
        @unknown default:
            break
        }
    }

    private func setupEncoderCallbacks() {
        encoder.onInitSegment = { [weak self] width, height, sps, pps in
            guard let self else { return }
            let initSeg = self.muxer.buildInitSegment(width: width, height: height, sps: sps, pps: pps)
            self.sendIngestPacket(type: 0x01, payload: initSeg)
        }

        encoder.onEncodedFrame = { [weak self] avcc, durationTicks, isKeyframe in
            guard let self else { return }
            let frag = self.muxer.buildMediaSegment(avccPayload: avcc, durationTicks: durationTicks, isKeyframe: isKeyframe)
            self.sendIngestPacket(type: isKeyframe ? 0x02 : 0x03, payload: frag)
        }
    }

    private func connectToMainApp() {
        let conn = NWConnection(host: .ipv4(.loopback), port: NWEndpoint.Port(rawValue: 8890)!, using: .tcp)
        self.connection = conn
        conn.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready:
                self.isConnected = true
            case .failed:
                self.isConnected = false
                let err = NSError(
                    domain: "JYCastBroadcast",
                    code: -10,
                    userInfo: [NSLocalizedDescriptionKey: "请先打开 JY Cast 主 App 并开启车机互联服务"]
                )
                self.finishBroadcastWithError(err)
            case .cancelled:
                self.isConnected = false
            default:
                break
            }
        }
        conn.start(queue: queue)
    }

    private func sendIngestPacket(type: UInt8, payload: Data) {
        guard isConnected, let conn = connection else { return }
        let len = UInt32(payload.count + 1)
        var frame = Data(capacity: 5 + payload.count)
        frame.append(UInt8((len >> 24) & 0xFF))
        frame.append(UInt8((len >> 16) & 0xFF))
        frame.append(UInt8((len >> 8) & 0xFF))
        frame.append(UInt8(len & 0xFF))
        frame.append(type)
        frame.append(payload)
        conn.send(content: frame, completion: .idempotent)
    }

    private func maybeEmitCompatJpeg(sampleBuffer: CMSampleBuffer) {
        let now = CACurrentMediaTime()
        guard now - lastJpegTs >= 0.45 else { return }
        lastJpegTs = now
        guard let pb = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let rawOrientation = H264Encoder.extractOrientation(from: sampleBuffer)
        let jpegOrientation = H264Encoder.compatJpegOrientation(for: rawOrientation)
        let rawCi = CIImage(cvPixelBuffer: pb)
        let ci = jpegOrientation == .up ? rawCi : rawCi.oriented(jpegOrientation)
        let scale = min(1.0, 960.0 / max(ci.extent.width, ci.extent.height))
        let scaled = scale < 1.0 ? ci.transformed(by: CGAffineTransform(scaleX: scale, y: scale)) : ci
        guard let cg = ciContext.createCGImage(scaled, from: scaled.extent),
              let jpg = UIImage(cgImage: cg).jpegData(compressionQuality: 0.65) else { return }
        sendIngestPacket(type: 0x05, payload: jpg)
    }

    /// Extracts interleaved Int16LE stereo PCM from ReplayKit's Big-Endian LPCM audioApp sample buffer.
    private func extractInt16StereoPCM(from sampleBuffer: CMSampleBuffer) -> Data? {
        guard let fmtDesc = CMSampleBufferGetFormatDescription(sampleBuffer),
              let asbdPtr = CMAudioFormatDescriptionGetStreamBasicDescription(fmtDesc) else { return nil }
        let asbd = asbdPtr.pointee
        guard asbd.mFormatID == kAudioFormatLinearPCM, asbd.mBitsPerChannel == 16 else { return nil }

        guard let blockBuffer = CMSampleBufferGetDataBuffer(sampleBuffer) else { return nil }
        var totalLen = 0
        var ptr: UnsafeMutablePointer<Int8>?
        guard CMBlockBufferGetDataPointer(blockBuffer, atOffset: 0, lengthAtOffsetOut: nil, totalLengthOut: &totalLen, dataPointerOut: &ptr) == kCMBlockBufferNoErr,
              let src = ptr, totalLen >= 4 else { return nil }

        let isBigEndian = (asbd.mFormatFlags & kAudioFormatFlagIsBigEndian) != 0
        let sampleCount = totalLen / 2
        var out = Data(count: totalLen)
        out.withUnsafeMutableBytes { dstRaw in
            let dst = dstRaw.bindMemory(to: Int16.self)
            src.withMemoryRebound(to: Int16.self, capacity: sampleCount) { src16 in
                if isBigEndian {
                    for i in 0..<sampleCount {
                        dst[i] = Int16(bigEndian: src16[i])
                    }
                } else {
                    memcpy(dst.baseAddress!, src16, totalLen)
                }
            }
        }
        return out
    }
}
