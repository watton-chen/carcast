import Darwin
import Foundation

public struct NetworkSnapshot: Equatable, Sendable {
    public let ips: [String]
    public let hotspotIP: String?
    public let wifiIP: String?
    public let bonjourHost: String
    public let port: Int

    public var hotspotActive: Bool {
        hotspotIP != nil
    }

    /// 优先展示永不变化的固定收藏网址：
    /// 1. 个人热点活跃 -> 苹果系统硬编码固定网关 http://172.20.10.1:<port>
    /// 2. 同局域网 Wi-Fi -> 官方 Bonjour 固定域名 http://<device>.local:<port>
    public var fixedURL: String {
        if let hs = hotspotIP {
            return "http://\(hs):\(port)"
        }
        if !bonjourHost.isEmpty {
            return "http://\(bonjourHost):\(port)"
        }
        let fallback = ips.first ?? "172.20.10.1"
        return "http://\(fallback):\(port)"
    }

    public var fixedURLLabel: String {
        if hotspotActive {
            return "热点固定网址 · 永不变"
        }
        return "固定网址 · 收藏一次不再变"
    }

    public var directIPURL: String {
        let host = ips.first ?? "172.20.10.1"
        return "http://\(host):\(port)"
    }
}

public enum NetworkUtils {
    public static func isExcludedInterfaceName(_ rawName: String) -> Bool {
        let name = rawName.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        if name.isEmpty { return true }
        let excludedPrefixes = ["pdp_ip", "utun", "ipsec", "ppp", "lo", "awdl", "llw", "anpi", "stf", "gif"]
        return excludedPrefixes.contains { name.hasPrefix($0) }
    }

    public static func isHotspotInterface(name rawName: String, ip: String) -> Bool {
        let name = rawName.lowercased()
        return name.hasPrefix("bridge") || name.hasPrefix("ap") || ip == "172.20.10.1"
    }

    /// 根据接口名与 IP 列表按「个人热点 (bridge100/172.20.10.1) > Wi-Fi (en0) > 其他以太网/USB」排序，剔除蜂窝网与 VPN。
    public static func prioritizeInterfaces(_ entries: [(name: String, ip: String)]) -> (ips: [String], hotspotIP: String?, wifiIP: String?) {
        var prioritized: [(priority: Int, ip: String, isHotspot: Bool, isWifi: Bool)] = []
        for entry in entries {
            let name = entry.name.lowercased()
            let ip = entry.ip.trimmingCharacters(in: .whitespacesAndNewlines)
            if isExcludedInterfaceName(name) || ip.isEmpty || ip.hasPrefix("169.254.") || ip == "127.0.0.1" {
                continue
            }
            let isHotspot = isHotspotInterface(name: name, ip: ip)
            let isWifi = (name == "en0") && !isHotspot
            let prio: Int
            if isHotspot { prio = 0 }
            else if isWifi { prio = 1 }
            else if name.hasPrefix("en") { prio = 2 }
            else { prio = 10 }
            prioritized.append((prio, ip, isHotspot, isWifi))
        }

        let sorted = prioritized.sorted { $0.priority < $1.priority }
        var seen = Set<String>()
        var ips: [String] = []
        var hotspotIP: String?
        var wifiIP: String?
        for item in sorted {
            if seen.insert(item.ip).inserted {
                ips.append(item.ip)
            }
            if item.isHotspot && hotspotIP == nil {
                hotspotIP = item.ip
            }
            if item.isWifi && wifiIP == nil {
                wifiIP = item.ip
            }
        }
        return (ips, hotspotIP, wifiIP)
    }

    /// 规范化设备 Bonjour `.local` 主机名（无需 multicast entitlement，免费证书/侧载可用）。
    public static func normalizeBonjourHostName(_ rawHost: String) -> String {
        var host = rawHost.trimmingCharacters(in: .whitespacesAndNewlines)
        if host.isEmpty || host.lowercased() == "localhost" {
            return "iPhone.local"
        }
        if host.hasSuffix(".") {
            host.removeLast()
        }
        if !host.lowercased().hasSuffix(".local") {
            host += ".local"
        }
        return host
    }

    public static func bonjourHostName() -> String {
        normalizeBonjourHostName(ProcessInfo.processInfo.hostName)
    }

    /// 采集当前网络快照（个人热点置顶 + Wi-Fi + Bonjour 固定域名）。
    public static func networkSnapshot(port: Int) -> NetworkSnapshot {
        var ifaddr: UnsafeMutablePointer<ifaddrs>?
        var rawEntries: [(name: String, ip: String)] = []
        if getifaddrs(&ifaddr) == 0, let firstAddr = ifaddr {
            defer { freeifaddrs(ifaddr) }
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
                        rawEntries.append((name: name, ip: ip))
                    }
                }
                ptr = current.pointee.ifa_next
            }
        }

        let ordered = prioritizeInterfaces(rawEntries)
        return NetworkSnapshot(
            ips: ordered.ips,
            hotspotIP: ordered.hotspotIP,
            wifiIP: ordered.wifiIP,
            bonjourHost: bonjourHostName(),
            port: port
        )
    }

    /// Returns active non-loopback IPv4 addresses (Personal Hotspot bridge100 prioritized over Wi-Fi en0).
    public static func localIPv4Addresses() -> [String] {
        networkSnapshot(port: 8889).ips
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
        case "wasm": return "application/wasm"
        case "glb": return "model/gltf-binary"
        case "gltf": return "model/gltf+json"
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
        case "otf": return "font/otf"
        case "ttf": return "font/ttf"
        case "hdr": return "application/octet-stream"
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
