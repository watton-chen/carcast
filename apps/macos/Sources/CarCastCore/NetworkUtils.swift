import Darwin
import Foundation

public enum NetworkUtils {
    /// 枚举本机活跃的非回环 IPv4 地址，优先排序 en0 (Wi-Fi) 与 bridge100 (Mac 互联网共享热点)
    public static func localIPv4Addresses() -> [String] {
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&ifaddr) == 0, let first = ifaddr else { return [] }
        defer { freeifaddrs(ifaddr) }

        var scored: [(priority: Int, ip: String)] = []
        var cursor: UnsafeMutablePointer<ifaddrs>? = first
        while let current = cursor {
            defer { cursor = current.pointee.ifa_next }
            let flags = Int32(current.pointee.ifa_flags)
            guard (flags & IFF_UP) != 0, (flags & IFF_LOOPBACK) == 0 else { continue }
            guard let addr = current.pointee.ifa_addr, addr.pointee.sa_family == UInt8(AF_INET) else { continue }

            let name = String(cString: current.pointee.ifa_name)
            var host = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            if getnameinfo(addr, socklen_t(addr.pointee.sa_len), &host, socklen_t(host.count), nil, 0, NI_NUMERICHOST) == 0 {
                let ip = String(cString: host)
                if ip.hasPrefix("169.254.") { continue }
                let prio: Int
                if name == "en0" { prio = 0 }
                else if name.hasPrefix("bridge") { prio = 1 }
                else if name.hasPrefix("en") { prio = 2 }
                else { prio = 3 }
                if !scored.contains(where: { $0.ip == ip }) {
                    scored.append((prio, ip))
                }
            }
        }

        return scored.sorted { $0.priority < $1.priority }.map(\.ip)
    }

    /// 若 ICE candidate 含 .local mDNS 域名，替换为本机真实局域网 IP（解决 Android TBS 无法解析 mDNS 的问题）
    public static func patchMdnsCandidate(_ candidate: String, lanIP: String) -> String? {
        guard !lanIP.isEmpty else { return nil }
        guard let regex = try? NSRegularExpression(pattern: "[A-Za-z0-9-]+\\.local(?=\\s)") else { return nil }
        let range = NSRange(location: 0, length: candidate.utf16.count)
        guard regex.firstMatch(in: candidate, range: range) != nil else { return nil }
        return regex.stringByReplacingMatches(in: candidate, range: range, withTemplate: lanIP)
    }
}
