import Darwin
import Foundation

public enum NetworkUtils {
    /// Returns active non-loopback IPv4 addresses (Wi-Fi en0 / Personal Hotspot bridge100 prioritized).
    public static func localIPv4Addresses() -> [String] {
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifaddr) == 0, let firstAddr = ifaddr else { return [] }
        defer { freeifaddrs(ifaddr) }

        var prioritized: [(priority: Int, ip: String)] = []
        var ptr: UnsafeMutablePointer<ifaddrs>? = firstAddr
        while let current = ptr {
            let flags = Int32(current.pointee.ifa_flags)
            let isUp = (flags & IFF_UP) != 0
            let isRunning = (flags & IFF_RUNNING) != 0
            let isLoopback = (flags & IFF_LOOPBACK) != 0

            if isUp && isRunning && !isLoopback, let sa = current.pointee.ifa_addr, sa.pointee.sa_family == UInt8(AF_INET) {
                let name = String(cString: current.pointee.ifa_name)
                var addr = sa.withMemoryRebound(to: sockaddr_in.self, capacity: 1) { $0.pointee.sin_addr }
                var buf = [CChar](repeating: 0, count: Int(INET_ADDRSTRLEN))
                if inet_ntop(AF_INET, &addr, &buf, socklen_t(INET_ADDRSTRLEN)) != nil {
                    let ip = String(cString: buf)
                    if !ip.hasPrefix("169.254.") {
                        let prio: Int
                        if name == "en0" { prio = 0 }
                        else if name.hasPrefix("bridge") || name.hasPrefix("ap") { prio = 1 }
                        else if name.hasPrefix("en") { prio = 2 }
                        else { prio = 10 }
                        prioritized.append((prio, ip))
                    }
                }
            }
            ptr = current.pointee.ifa_next
        }

        var seen = Set<String>()
        return prioritized
            .sorted { $0.priority < $1.priority }
            .map(\.ip)
            .filter { seen.insert($0).inserted }
    }

    public static func mimeType(forPath path: String) -> String {
        let ext = (path as NSString).pathExtension.lowercased()
        switch ext {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "application/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "gif": return "image/gif"
        case "ico": return "image/x-icon"
        case "mp4", "m4v": return "video/mp4"
        case "mov": return "video/quicktime"
        case "webm": return "video/webm"
        case "mkv": return "video/x-matroska"
        case "mp3": return "audio/mpeg"
        case "flac": return "audio/flac"
        case "wav": return "audio/wav"
        case "m4a", "aac": return "audio/mp4"
        case "ogg": return "audio/ogg"
        case "woff2": return "font/woff2"
        default: return "application/octet-stream"
        }
    }

    public static func mediaKind(forFileName name: String) -> String {
        let ext = (name as NSString).pathExtension.lowercased()
        switch ext {
        case "mp4", "m4v", "mov", "webm", "mkv", "avi":
            return "video"
        case "mp3", "flac", "wav", "m4a", "aac", "ogg", "alac":
            return "audio"
        default:
            return "other"
        }
    }
}
