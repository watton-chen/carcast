import CommonCrypto
import Foundation

public struct ByteRange: Equatable {
    public let start: Int64
    public let end: Int64

    public var length: Int64 { end - start + 1 }

    public init(start: Int64, end: Int64) {
        self.start = start
        self.end = end
    }
}

public struct HttpRequest {
    public let method: String
    public let rawTarget: String
    public let path: String
    public let query: [String: String]
    public let headers: [String: String] // lowercased keys
    public let body: Data
}

public enum HttpHelpers {
    public static func parseRequest(_ data: Data) -> HttpRequest? {
        let separator = Data("\r\n\r\n".utf8)
        guard let headerEnd = data.range(of: separator) else { return nil }
        guard let headerStr = String(data: data[..<headerEnd.lowerBound], encoding: .utf8) else { return nil }
        let lines = headerStr.components(separatedBy: "\r\n")
        guard let requestLine = lines.first else { return nil }
        let parts = requestLine.split(separator: " ", omittingEmptySubsequences: true)
        guard parts.count >= 2 else { return nil }

        let method = String(parts[0]).uppercased()
        let rawTarget = String(parts[1])

        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            if let colon = line.firstIndex(of: ":") {
                let key = line[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
                let val = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
                headers[key] = val
            }
        }

        let comps = URLComponents(string: "http://localhost" + rawTarget)
        let path = comps?.path ?? rawTarget
        var query: [String: String] = [:]
        for item in comps?.queryItems ?? [] {
            query[item.name] = item.value ?? ""
        }

        let bodyStart = headerEnd.upperBound
        let body = bodyStart < data.endIndex ? Data(data[bodyStart...]) : Data()
        return HttpRequest(method: method, rawTarget: rawTarget, path: path, query: query, headers: headers, body: body)
    }

    public static func parseByteRange(_ header: String, fileSize: Int64) -> ByteRange? {
        guard fileSize > 0 else { return nil }
        let trimmed = header.trimmingCharacters(in: .whitespaces)
        guard trimmed.lowercased().hasPrefix("bytes=") else { return nil }
        let spec = String(trimmed.dropFirst(6)).split(separator: ",").first.map(String.init) ?? ""
        let bounds = spec.split(separator: "-", maxSplits: 1, omittingEmptySubsequences: false)
        guard bounds.count == 2 else { return nil }

        let startStr = String(bounds[0]).trimmingCharacters(in: .whitespaces)
        let endStr = String(bounds[1]).trimmingCharacters(in: .whitespaces)

        if startStr.isEmpty {
            // suffix range: bytes=-500
            guard let suffix = Int64(endStr), suffix > 0 else { return nil }
            let start = max(0, fileSize - suffix)
            return ByteRange(start: start, end: fileSize - 1)
        }

        guard let start = Int64(startStr), start >= 0, start < fileSize else { return nil }
        if endStr.isEmpty {
            return ByteRange(start: start, end: fileSize - 1)
        }
        guard let end = Int64(endStr), end >= start else { return nil }
        return ByteRange(start: start, end: min(end, fileSize - 1))
    }

    /// 安全解析相对路径，防止 ../ 路径穿越逃逸出 root 目录
    public static func resolveSafePath(root: URL, relativePath: String) -> URL? {
        let rootStd = root.standardizedFileURL.resolvingSymlinksInPath()
        let cleaned = relativePath.trimmingCharacters(in: CharacterSet(charactersIn: "/"))
        let target = cleaned.isEmpty
            ? rootStd
            : rootStd.appendingPathComponent(cleaned).standardizedFileURL.resolvingSymlinksInPath()

        let rootPrefix = rootStd.path.hasSuffix("/") ? rootStd.path : rootStd.path + "/"
        if target.path == rootStd.path || target.path.hasPrefix(rootPrefix) {
            return target
        }
        return nil
    }

    public static func mimeType(for url: URL) -> String {
        switch url.pathExtension.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "ico": return "image/x-icon"
        case "mp4", "m4v": return "video/mp4"
        case "webm": return "video/webm"
        case "mkv": return "video/x-matroska"
        case "mov": return "video/quicktime"
        case "mp3": return "audio/mpeg"
        case "m4a", "aac": return "audio/mp4"
        case "flac": return "audio/flac"
        case "wav": return "audio/wav"
        default: return "application/octet-stream"
        }
    }

    public static func mediaKind(for ext: String) -> String {
        switch ext.lowercased() {
        case "mp4", "m4v", "webm", "mkv", "mov": return "video"
        case "mp3", "m4a", "aac", "flac", "wav", "ogg": return "audio"
        default: return "other"
        }
    }

    // MARK: - WebSocket (RFC 6455)

    public static func webSocketAcceptKey(for clientKey: String) -> String {
        let magic = clientKey.trimmingCharacters(in: .whitespaces) + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
        let bytes = Array(magic.utf8)
        var digest = [UInt8](repeating: 0, count: Int(CC_SHA1_DIGEST_LENGTH))
        CC_SHA1(bytes, CC_LONG(bytes.count), &digest)
        return Data(digest).base64EncodedString()
    }

    public static func encodeWebSocketFrame(opcode: UInt8, payload: Data) -> Data {
        var frame = Data()
        frame.append(0x80 | (opcode & 0x0F))
        let len = payload.count
        if len < 126 {
            frame.append(UInt8(len))
        } else if len <= Int(UInt16.max) {
            frame.append(126)
            var be = UInt16(len).bigEndian
            withUnsafeBytes(of: &be) { frame.append(contentsOf: $0) }
        } else {
            frame.append(127)
            var be = UInt64(len).bigEndian
            withUnsafeBytes(of: &be) { frame.append(contentsOf: $0) }
        }
        frame.append(payload)
        return frame
    }

    public struct DecodedWSFrame {
        public let opcode: UInt8
        public let payload: Data
        public let consumedBytes: Int
    }

    public static func decodeWebSocketFrame(from buffer: Data) -> DecodedWSFrame? {
        guard buffer.count >= 2 else { return nil }
        let bytes = [UInt8](buffer)
        let opcode = bytes[0] & 0x0F
        let masked = (bytes[1] & 0x80) != 0
        var payloadLen = Int(bytes[1] & 0x7F)
        var offset = 2

        if payloadLen == 126 {
            guard bytes.count >= offset + 2 else { return nil }
            payloadLen = (Int(bytes[offset]) << 8) | Int(bytes[offset + 1])
            offset += 2
        } else if payloadLen == 127 {
            guard bytes.count >= offset + 8 else { return nil }
            var v: UInt64 = 0
            for i in 0..<8 {
                v = (v << 8) | UInt64(bytes[offset + i])
            }
            payloadLen = Int(v)
            offset += 8
        }

        var maskKey: [UInt8] = []
        if masked {
            guard bytes.count >= offset + 4 else { return nil }
            maskKey = Array(bytes[offset..<(offset + 4)])
            offset += 4
        }

        guard bytes.count >= offset + payloadLen else { return nil }
        var payload = [UInt8](repeating: 0, count: payloadLen)
        for i in 0..<payloadLen {
            let b = bytes[offset + i]
            payload[i] = masked ? (b ^ maskKey[i % 4]) : b
        }

        return DecodedWSFrame(opcode: opcode, payload: Data(payload), consumedBytes: offset + payloadLen)
    }
}
