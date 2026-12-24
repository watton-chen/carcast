import AVFoundation
import Foundation
import UIKit

/// Maintains a whisper-quiet silent AVAudioEngine playback session (.mixWithOthers)
/// while the LAN server is running so iOS does not suspend the HTTP/WebSocket server
/// when the user switches to Navigation or Music apps during screen casting.
/// Automatically recovers from phone call / Siri interruptions, Bluetooth route changes,
/// and audio engine reconfigurations.
public final class BackgroundKeepAlive: @unchecked Sendable {
    private let lock = NSLock()
    private var engine: AVAudioEngine?
    private var playerNode: AVAudioPlayerNode?
    private var desiredEnabled = false
    private var active = false
    private var bgTaskId: UIBackgroundTaskIdentifier = .invalid
    private var observers: [NSObjectProtocol] = []

    public init() {
        registerObservers()
    }

    deinit {
        for token in observers {
            NotificationCenter.default.removeObserver(token)
        }
        observers.removeAll()
        lock.lock()
        stopUnlocked()
        endBackgroundTaskUnlocked()
        lock.unlock()
    }

    public func setEnabled(_ enabled: Bool) {
        lock.lock()
        defer { lock.unlock() }
        desiredEnabled = enabled
        if enabled {
            ensureRunningUnlocked(forceRestart: false)
        } else {
            stopUnlocked()
            endBackgroundTaskUnlocked()
        }
    }

    public func ensureRunningIfEnabled() {
        lock.lock()
        defer { lock.unlock() }
        guard desiredEnabled else { return }
        ensureRunningUnlocked(forceRestart: false)
    }

    private func registerObservers() {
        let nc = NotificationCenter.default

        observers.append(nc.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: nil,
            queue: nil
        ) { [weak self] note in
            self?.handleAudioInterruption(note)
        })

        observers.append(nc.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.lock.lock()
            defer { self?.lock.unlock() }
            guard let self, self.desiredEnabled else { return }
            self.ensureRunningUnlocked(forceRestart: false)
        })

        observers.append(nc.addObserver(
            forName: .AVAudioEngineConfigurationChange,
            object: nil,
            queue: nil
        ) { [weak self] _ in
            self?.lock.lock()
            defer { self?.lock.unlock() }
            guard let self, self.desiredEnabled else { return }
            self.ensureRunningUnlocked(forceRestart: true)
        })

        observers.append(nc.addObserver(
            forName: UIApplication.didEnterBackgroundNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.handleDidEnterBackground()
        })

        observers.append(nc.addObserver(
            forName: UIApplication.willEnterForegroundNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in
            self?.handleWillEnterForeground()
        })
    }

    private func handleAudioInterruption(_ note: Notification) {
        guard let info = note.userInfo,
              let rawType = info[AVAudioSessionInterruptionTypeKey] as? UInt,
              let type = AVAudioSession.InterruptionType(rawValue: rawType) else { return }

        lock.lock()
        defer { lock.unlock() }
        switch type {
        case .began:
            active = false
        case .ended:
            if desiredEnabled {
                ensureRunningUnlocked(forceRestart: true)
            }
        @unknown default:
            break
        }
    }

    private func handleDidEnterBackground() {
        lock.lock()
        let shouldGuard = desiredEnabled
        if shouldGuard {
            ensureRunningUnlocked(forceRestart: false)
            if bgTaskId == .invalid {
                bgTaskId = UIApplication.shared.beginBackgroundTask(withName: "JYCastKeepAlive") { [weak self] in
                    guard let self else { return }
                    self.lock.lock()
                    self.endBackgroundTaskUnlocked()
                    self.lock.unlock()
                }
            }
        }
        lock.unlock()

        if shouldGuard {
            DispatchQueue.main.asyncAfter(deadline: .now() + 8.0) { [weak self] in
                guard let self else { return }
                self.lock.lock()
                self.endBackgroundTaskUnlocked()
                self.lock.unlock()
            }
        }
    }

    private func handleWillEnterForeground() {
        lock.lock()
        endBackgroundTaskUnlocked()
        if desiredEnabled {
            ensureRunningUnlocked(forceRestart: false)
        }
        lock.unlock()
    }

    private func endBackgroundTaskUnlocked() {
        guard bgTaskId != .invalid else { return }
        let taskToEnd = bgTaskId
        bgTaskId = .invalid
        if Thread.isMainThread {
            UIApplication.shared.endBackgroundTask(taskToEnd)
        } else {
            DispatchQueue.main.async {
                UIApplication.shared.endBackgroundTask(taskToEnd)
            }
        }
    }

    private func ensureRunningUnlocked(forceRestart: Bool) {
        if !forceRestart, active, let eng = engine, eng.isRunning, let node = playerNode, node.isPlaying {
            return
        }
        stopUnlocked()
        startUnlocked()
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
