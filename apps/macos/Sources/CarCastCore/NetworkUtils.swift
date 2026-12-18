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

    /// 针对局域网车机投屏优化 Offer SDP：置顶硬件 H.264（优先无 B 帧 42e0）并注入局域网高码率提示
    public static func optimizeVideoSdp(
        _ sdp: String,
        minBitrateKbps: Int = 2500,
        startBitrateKbps: Int = 6000,
        maxBitrateKbps: Int = 12000
    ) -> String {
        let sep = sdp.contains("\r\n") ? "\r\n" : "\n"
        var lines = sdp.replacingOccurrences(of: "\r\n", with: "\n").components(separatedBy: "\n")
        guard let mVideoIdx = lines.firstIndex(where: { $0.hasPrefix("m=video ") }) else { return sdp }
        let sectionEnd = lines[(mVideoIdx + 1)...].firstIndex(where: { $0.hasPrefix("m=") }) ?? lines.count

        var h264Pts: [String] = []
        var fmtpByPt: [String: String] = [:]
        var rtxByApt: [String: String] = [:]

        for i in (mVideoIdx + 1)..<sectionEnd {
            let line = lines[i]
            if line.hasPrefix("a=rtpmap:") {
                let body = String(line.dropFirst("a=rtpmap:".count))
                let parts = body.split(separator: " ", maxSplits: 1)
                if parts.count == 2, parts[1].uppercased().hasPrefix("H264/") {
                    h264Pts.append(String(parts[0]))
                }
            } else if line.hasPrefix("a=fmtp:") {
                let body = String(line.dropFirst("a=fmtp:".count))
                let parts = body.split(separator: " ", maxSplits: 1)
                if parts.count == 2 {
                    let pt = String(parts[0])
                    let params = String(parts[1])
                    fmtpByPt[pt] = params
                    if let aptRange = params.range(of: "apt=") {
                        let tail = params[aptRange.upperBound...]
                        let digits = tail.prefix { $0.isNumber }
                        if !digits.isEmpty {
                            rtxByApt[String(digits)] = pt
                        }
                    }
                }
            }
        }

        if !h264Pts.isEmpty {
            let parts = lines[mVideoIdx].components(separatedBy: " ")
            if parts.count > 3 {
                let header = Array(parts.prefix(3))
                let existingPts = Array(parts.dropFirst(3))
                let orderedH264 = h264Pts.sorted { a, b in
                    let fa = (fmtpByPt[a] ?? "").lowercased()
                    let fb = (fmtpByPt[b] ?? "").lowercased()
                    let pa = fa.contains("profile-level-id=42e0") ? 0 : (fa.contains("profile-level-id=4200") ? 1 : 2)
                    let pb = fb.contains("profile-level-id=42e0") ? 0 : (fb.contains("profile-level-id=4200") ? 1 : 2)
                    return pa < pb
                }
                var preferred: [String] = []
                for pt in orderedH264 {
                    if existingPts.contains(pt), !preferred.contains(pt) { preferred.append(pt) }
                    if let rtx = rtxByApt[pt], existingPts.contains(rtx), !preferred.contains(rtx) {
                        preferred.append(rtx)
                    }
                }
                let rest = existingPts.filter { !preferred.contains($0) }
                lines[mVideoIdx] = (header + preferred + rest).joined(separator: " ")
            }
        }

        let h264Set = Set(h264Pts)
        for i in (mVideoIdx + 1)..<sectionEnd {
            let line = lines[i]
            guard line.hasPrefix("a=fmtp:") else { continue }
            let body = String(line.dropFirst("a=fmtp:".count))
            let parts = body.split(separator: " ", maxSplits: 1)
            if parts.count == 2 {
                let pt = String(parts[0])
                let params = String(parts[1])
                if h264Set.contains(pt), !params.contains("x-google-max-bitrate") {
                    let suffix = "x-google-min-bitrate=\(minBitrateKbps);x-google-start-bitrate=\(startBitrateKbps);x-google-max-bitrate=\(maxBitrateKbps)"
                    lines[i] = params.isEmpty ? "a=fmtp:\(pt) \(suffix)" : "a=fmtp:\(pt) \(params);\(suffix)"
                }
            }
        }

        if let bIdx = lines[(mVideoIdx + 1)..<sectionEnd].firstIndex(where: { $0.hasPrefix("b=AS:") }) {
            lines[bIdx] = "b=AS:\(maxBitrateKbps)"
        } else {
            let cIdx = lines[(mVideoIdx + 1)..<sectionEnd].firstIndex(where: { $0.hasPrefix("c=") })
            let insertAt = (cIdx ?? mVideoIdx) + 1
            lines.insert("b=AS:\(maxBitrateKbps)", at: insertAt)
        }

        return lines.joined(separator: sep)
    }
}
