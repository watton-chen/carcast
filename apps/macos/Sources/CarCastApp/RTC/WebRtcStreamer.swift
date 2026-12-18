import CarCastCore
import CoreVideo
import Foundation
import WebRTC

public final class WebRtcStreamer: NSObject {
    private static var sslInitialized = false

    private let factory: RTCPeerConnectionFactory
    private let videoSource: RTCVideoSource
    private let videoTrack: RTCVideoTrack
    private let dummyCapturer = RTCVideoCapturer()
    private let lock = NSLock()

    private final class PeerSession: NSObject, RTCPeerConnectionDelegate, RTCDataChannelDelegate {
        let clientId: UUID
        let sessionId: Int
        let pc: RTCPeerConnection
        var videoSender: RTCRtpSender?
        var dataChannel: RTCDataChannel?
        weak var owner: WebRtcStreamer?

        init(clientId: UUID, sessionId: Int, pc: RTCPeerConnection, owner: WebRtcStreamer) {
            self.clientId = clientId
            self.sessionId = sessionId
            self.pc = pc
            self.owner = owner
            super.init()
            pc.delegate = self
        }

        func peerConnection(_ peerConnection: RTCPeerConnection, didChange stateChanged: RTCSignalingState) {}
        func peerConnection(_ peerConnection: RTCPeerConnection, didAdd stream: RTCMediaStream) {}
        func peerConnection(_ peerConnection: RTCPeerConnection, didRemove stream: RTCMediaStream) {}
        func peerConnectionShouldNegotiate(_ peerConnection: RTCPeerConnection) {}
        func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceConnectionState) {}
        func peerConnection(_ peerConnection: RTCPeerConnection, didChange newState: RTCIceGatheringState) {}

        func peerConnection(_ peerConnection: RTCPeerConnection, didGenerate candidate: RTCIceCandidate) {
            owner?.emitLocalCandidate(clientId: clientId, sessionId: sessionId, candidate: candidate)
        }

        func peerConnection(_ peerConnection: RTCPeerConnection, didRemove candidates: [RTCIceCandidate]) {}
        func peerConnection(_ peerConnection: RTCPeerConnection, didOpen dataChannel: RTCDataChannel) {}

        func dataChannelDidChangeState(_ dataChannel: RTCDataChannel) {}

        func dataChannel(_ dataChannel: RTCDataChannel, didReceiveMessageWith buffer: RTCDataBuffer) {
            guard !buffer.isBinary,
                  let payload = try? JSONDecoder().decode(ControlPayload.self, from: buffer.data) else { return }
            owner?.onControlPayload?(payload)
        }
    }

    private var sessions: [UUID: PeerSession] = [:]
    private var nextSessionId = 1

    public var onSendJsonToClient: ((UUID, [String: Any]) -> Void)?
    public var onControlPayload: ((ControlPayload) -> Void)?

    public override init() {
        if !Self.sslInitialized {
            RTCInitializeSSL()
            Self.sslInitialized = true
        }
        let encoderFactory = RTCDefaultVideoEncoderFactory()
        let decoderFactory = RTCDefaultVideoDecoderFactory()
        self.factory = RTCPeerConnectionFactory(encoderFactory: encoderFactory, decoderFactory: decoderFactory)
        self.videoSource = factory.videoSource()
        self.videoTrack = factory.videoTrack(with: videoSource, trackId: "carcast_video_0")
        super.init()
    }

    public func pushPixelBuffer(_ pixelBuffer: CVPixelBuffer, timeStampNs: Int64) {
        let rtcBuffer = RTCCVPixelBuffer(pixelBuffer: pixelBuffer)
        let frame = RTCVideoFrame(buffer: rtcBuffer, rotation: ._0, timeStampNs: timeStampNs)
        videoSource.capturer(dummyCapturer, didCapture: frame)
    }

    public func createOffer(for clientId: UUID) {
        closeSession(for: clientId)

        let cfg = RTCConfiguration()
        cfg.sdpSemantics = .unifiedPlan
        cfg.iceServers = []

        let constraints = RTCMediaConstraints(mandatoryConstraints: nil, optionalConstraints: nil)
        guard let pc = factory.peerConnection(with: cfg, constraints: constraints, delegate: nil) else { return }

        lock.lock()
        let sid = nextSessionId
        nextSessionId += 1
        let session = PeerSession(clientId: clientId, sessionId: sid, pc: pc, owner: self)
        sessions[clientId] = session
        lock.unlock()

        let sender = pc.add(videoTrack, streamIds: ["carcast_stream"])
        session.videoSender = sender
        applyEncodingParams(sender)

        let dcConfig = RTCDataChannelConfiguration()
        dcConfig.isOrdered = true
        if let dc = pc.dataChannel(forLabel: "control", configuration: dcConfig) {
            dc.delegate = session
            session.dataChannel = dc
        }

        let offerConstraints = RTCMediaConstraints(
            mandatoryConstraints: ["OfferToReceiveAudio": "false", "OfferToReceiveVideo": "false"],
            optionalConstraints: nil
        )
        pc.offer(for: offerConstraints) { [weak self] sdp, error in
            guard let self, let sdp, error == nil else { return }
            let optimizedSdpStr = NetworkUtils.optimizeVideoSdp(sdp.sdp, minBitrateKbps: 2500, startBitrateKbps: 6000, maxBitrateKbps: 12000)
            let optimizedDesc = RTCSessionDescription(type: sdp.type, sdp: optimizedSdpStr)
            pc.setLocalDescription(optimizedDesc) { err in
                guard err == nil else { return }
                self.onSendJsonToClient?(clientId, [
                    "type": "rtc_offer",
                    "sessionId": sid,
                    "sdp": [
                        "type": RTCSessionDescription.string(for: optimizedDesc.type),
                        "sdp": optimizedDesc.sdp
                    ]
                ])
            }
        }
    }

    public func applyAnswer(clientId: UUID, sessionId: Int, sdpType: String, sdp: String) {
        lock.lock()
        let session = sessions[clientId]
        lock.unlock()
        guard let session, session.sessionId == sessionId else { return }

        let type = RTCSessionDescription.type(for: sdpType)
        let desc = RTCSessionDescription(type: type, sdp: sdp)
        session.pc.setRemoteDescription(desc) { [weak self] err in
            guard err == nil else { return }
            self?.applyEncodingParams(session.videoSender)
        }
    }

    private func applyEncodingParams(_ sender: RTCRtpSender?) {
        guard let sender else { return }
        let params = sender.parameters
        params.degradationPreference = NSNumber(value: RTCDegradationPreference.maintainFramerate.rawValue)
        for enc in params.encodings {
            enc.maxBitrateBps = NSNumber(value: 12_000_000)
            enc.minBitrateBps = NSNumber(value: 2_500_000)
            enc.maxFramerate = NSNumber(value: 60)
            enc.scaleResolutionDownBy = NSNumber(value: 1.0)
        }
        sender.parameters = params
    }

    public func addRemoteCandidate(clientId: UUID, sessionId: Int, candidate: String, sdpMid: String?, sdpMLineIndex: Int32) {
        lock.lock()
        let session = sessions[clientId]
        lock.unlock()
        guard let session, session.sessionId == sessionId else { return }

        let ice = RTCIceCandidate(sdp: candidate, sdpMLineIndex: sdpMLineIndex, sdpMid: sdpMid)
        session.pc.add(ice) { _ in }
    }

    public func closeSession(for clientId: UUID) {
        lock.lock()
        let removed = sessions.removeValue(forKey: clientId)
        lock.unlock()
        removed?.dataChannel?.close()
        removed?.pc.close()
    }

    public func closeAllSessions() {
        lock.lock()
        let all = Array(sessions.values)
        sessions.removeAll()
        lock.unlock()
        for s in all {
            s.dataChannel?.close()
            s.pc.close()
            onSendJsonToClient?(s.clientId, ["type": "rtc_closed", "sessionId": s.sessionId, "reason": "stopped"])
        }
    }

    private func emitLocalCandidate(clientId: UUID, sessionId: Int, candidate: RTCIceCandidate) {
        let base: [String: Any] = [
            "type": "rtc_ice",
            "sessionId": sessionId,
            "candidate": [
                "candidate": candidate.sdp,
                "sdpMid": candidate.sdpMid ?? "0",
                "sdpMLineIndex": Int(candidate.sdpMLineIndex)
            ]
        ]
        onSendJsonToClient?(clientId, base)

        if let lanIP = NetworkUtils.localIPv4Addresses().first,
           let patched = NetworkUtils.patchMdnsCandidate(candidate.sdp, lanIP: lanIP) {
            onSendJsonToClient?(clientId, [
                "type": "rtc_ice",
                "sessionId": sessionId,
                "candidate": [
                    "candidate": patched,
                    "sdpMid": candidate.sdpMid ?? "0",
                    "sdpMLineIndex": Int(candidate.sdpMLineIndex)
                ]
            ])
        }
    }
}
