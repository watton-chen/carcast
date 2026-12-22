import Foundation
import Network

/// Local loopback TCP receiver (127.0.0.1:8890) that receives compressed hardware H.264 fMP4 chunks,
/// 48kHz stereo PCM audio, and compat JPEG snapshots from the ReplayKit Broadcast Upload Extension.
///
/// Wire format from Broadcast Extension:
///   [4-byte Big-Endian payload length][1-byte packet type][payload...]
/// Packet types:
///   0x01 = fMP4 init segment (ftyp+moov)
///   0x02 = fMP4 keyframe fragment (moof+mdat)
///   0x03 = fMP4 delta fragment (moof+mdat)
///   0x04 = Int16LE 48kHz stereo PCM audio packet
///   0x05 = Compat JPEG snapshot frame
public final class LocalIngestReceiver: @unchecked Sendable {
    public enum PacketType: UInt8, Sendable {
        case fmp4Init = 0x01
        case fmp4Keyframe = 0x02
        case fmp4Delta = 0x03
        case pcmAudio = 0x04
        case compatJpeg = 0x05
    }

    private let queue = DispatchQueue(label: "com.carcast.ios.ingest", qos: .userInteractive)
    private var listener: NWListener?
    private var activeConnection: NWConnection?
    private var rxBuffer = Data()

    public var onBroadcastStateChanged: ((Bool) -> Void)?
    public var onPacket: ((PacketType, Data) -> Void)?

    public init() {}

    public func start(port: UInt16 = AppMeta.ingestPort) {
        stop()
        let params = NWParameters.tcp
        params.requiredLocalEndpoint = NWEndpoint.hostPort(host: .ipv4(.loopback), port: NWEndpoint.Port(rawValue: port)!)
        params.allowLocalEndpointReuse = true

        guard let nwListener = try? NWListener(using: params) else { return }
        self.listener = nwListener

        nwListener.newConnectionHandler = { [weak self] conn in
            self?.acceptConnection(conn)
        }
        nwListener.start(queue: queue)
    }

    public func stop() {
        queue.sync {
            activeConnection?.cancel()
            activeConnection = nil
            listener?.cancel()
            listener = nil
            rxBuffer.removeAll(keepingCapacity: false)
        }
    }

    private func acceptConnection(_ conn: NWConnection) {
        activeConnection?.cancel()
        activeConnection = conn
        rxBuffer.removeAll(keepingCapacity: true)

        conn.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready:
                self.onBroadcastStateChanged?(true)
                self.readNextChunk(from: conn)
            case .failed, .cancelled:
                if self.activeConnection === conn {
                    self.activeConnection = nil
                    self.onBroadcastStateChanged?(false)
                }
            default:
                break
            }
        }
        conn.start(queue: queue)
    }

    private func readNextChunk(from conn: NWConnection) {
        conn.receive(minimumIncompleteLength: 1, maximumLength: 262_144) { [weak self] data, _, isComplete, error in
            guard let self else { return }
            if let data, !data.isEmpty {
                self.rxBuffer.append(data)
                self.drainFrames()
            }
            if isComplete || error != nil {
                conn.cancel()
                if self.activeConnection === conn {
                    self.activeConnection = nil
                    self.onBroadcastStateChanged?(false)
                }
                return
            }
            self.readNextChunk(from: conn)
        }
    }

    private func drainFrames() {
        while rxBuffer.count >= 5 {
            let s = rxBuffer.startIndex
            let length = (Int(rxBuffer[s]) << 24)
                | (Int(rxBuffer[s + 1]) << 16)
                | (Int(rxBuffer[s + 2]) << 8)
                | Int(rxBuffer[s + 3])
            guard length >= 1, length <= 8 * 1024 * 1024 else {
                rxBuffer.removeAll()
                return
            }
            guard rxBuffer.count >= 4 + length else { return }
            let rawType = rxBuffer[s + 4]
            let payload = rxBuffer.subdata(in: (s + 5)..<(s + 4 + length))
            rxBuffer.removeFirst(4 + length)
            if let pktType = PacketType(rawValue: rawType) {
                onPacket?(pktType, payload)
            }
        }
    }
}
