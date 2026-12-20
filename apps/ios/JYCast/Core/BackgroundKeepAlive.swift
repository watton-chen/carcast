import AVFoundation
import Foundation

/// Maintains a whisper-quiet silent AVAudioEngine playback session (.mixWithOthers)
/// while the LAN server is running so iOS does not suspend the HTTP/WebSocket server
/// when the user switches to Navigation or Music apps during screen casting.
public final class BackgroundKeepAlive: @unchecked Sendable {
    private let lock = NSLock()
    private var engine: AVAudioEngine?
    private var playerNode: AVAudioPlayerNode?
    private var active = false

    public init() {}

    public func setEnabled(_ enabled: Bool) {
        lock.lock()
        defer { lock.unlock() }
        if enabled == active { return }
        if enabled {
            startUnlocked()
        } else {
            stopUnlocked()
        }
    }

    private func startUnlocked() {
        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(.playback, mode: .default, options: [.mixWithOthers])
            try session.setActive(true)

            let engine = AVAudioEngine()
            let node = AVAudioPlayerNode()
            engine.attach(node)

            guard let format = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1),
                  let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 44100) else { return }
            buffer.frameLength = 44100
            if let ch = buffer.floatChannelData?[0] {
                memset(ch, 0, Int(buffer.frameLength) * MemoryLayout<Float>.size)
            }

            engine.connect(node, to: engine.mainMixerNode, format: format)
            engine.mainMixerNode.outputVolume = 0.0
            try engine.start()
            node.scheduleBuffer(buffer, at: nil, options: .loops, completionHandler: nil)
            node.play()

            self.engine = engine
            self.playerNode = node
            self.active = true
        } catch {
            self.active = false
        }
    }

    private func stopUnlocked() {
        playerNode?.stop()
        engine?.stop()
        playerNode = nil
        engine = nil
        active = false
    }
}
