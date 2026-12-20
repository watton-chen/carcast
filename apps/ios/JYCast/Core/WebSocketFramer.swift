import Foundation

public enum WebSocketOpcode: UInt8, Sendable {
    case continuation = 0x0
    case text = 0x1
    case binary = 0x2
    case close = 0x8
    case ping = 0x9
    case pong = 0xA
}

public struct WebSocketFrame: Sendable {
    public let opcode: WebSocketOpcode
    public let payload: Data

    public init(opcode: WebSocketOpcode, payload: Data) {
        self.opcode = opcode
        self.payload = payload
    }
}

/// Pure-Swift RFC 6455 WebSocket frame encoder & incremental decoder.
public enum WebSocketFramer {
    public static func encode(opcode: WebSocketOpcode, payload: Data) -> Data {
        var out = Data()
        out.reserveCapacity(payload.count + 10)
        out.append(0x80 | opcode.rawValue) // FIN=1

        let len = payload.count
        if len < 126 {
            out.append(UInt8(len))
        } else if len <= 0xFFFF {
            out.append(126)
            out.append(UInt8((len >> 8) & 0xFF))
            out.append(UInt8(len & 0xFF))
        } else {
            out.append(127)
            let len64 = UInt64(len)
            for shift in stride(from: 56, through: 0, by: -8) {
                out.append(UInt8((len64 >> shift) & 0xFF))
            }
        }
        out.append(payload)
        return out
    }

    public static func encodeText(_ text: String) -> Data {
        encode(opcode: .text, payload: Data(text.utf8))
    }

    public static func encodeBinary(_ data: Data) -> Data {
        encode(opcode: .binary, payload: data)
    }

    /// Parses all complete frames from `buffer`, mutating `buffer` to drop consumed bytes.
    public static func decodeFrames(from buffer: inout Data) -> [WebSocketFrame] {
        var frames: [WebSocketFrame] = []
        while buffer.count >= 2 {
            let b0 = buffer[buffer.startIndex]
            let b1 = buffer[buffer.startIndex + 1]
            let rawOp = b0 & 0x0F
            let masked = (b1 & 0x80) != 0
            var payloadLen = Int(b1 & 0x7F)
            var offset = 2

            if payloadLen == 126 {
                guard buffer.count >= 4 else { break }
                payloadLen = (Int(buffer[buffer.startIndex + 2]) << 8) | Int(buffer[buffer.startIndex + 3])
                offset = 4
            } else if payloadLen == 127 {
                guard buffer.count >= 10 else { break }
                var len64: UInt64 = 0
                for i in 0..<8 {
                    len64 = (len64 << 8) | UInt64(buffer[buffer.startIndex + 2 + i])
                }
                guard len64 <= UInt64(16 * 1024 * 1024) else {
                    buffer.removeAll()
                    break
                }
                payloadLen = Int(len64)
                offset = 10
            }

            let maskLen = masked ? 4 : 0
            let totalLen = offset + maskLen + payloadLen
            guard buffer.count >= totalLen else { break }

            var payload = Data(count: payloadLen)
            if masked {
                let m0 = buffer[buffer.startIndex + offset]
                let m1 = buffer[buffer.startIndex + offset + 1]
                let m2 = buffer[buffer.startIndex + offset + 2]
                let m3 = buffer[buffer.startIndex + offset + 3]
                let mask = [m0, m1, m2, m3]
                let dataStart = buffer.startIndex + offset + 4
                payload.withUnsafeMutableBytes { dstRaw in
                    let dst = dstRaw.bindMemory(to: UInt8.self)
                    buffer.withUnsafeBytes { srcRaw in
                        let src = srcRaw.bindMemory(to: UInt8.self)
                        for i in 0..<payloadLen {
                            dst[i] = src[dataStart - buffer.startIndex + i] ^ mask[i & 3]
                        }
                    }
                }
            } else if payloadLen > 0 {
                let start = buffer.startIndex + offset
                payload = buffer.subdata(in: start..<(start + payloadLen))
            }

            buffer.removeFirst(totalLen)
            if let op = WebSocketOpcode(rawValue: rawOp) {
                frames.append(WebSocketFrame(opcode: op, payload: payload))
            }
        }
        return frames
    }
}
