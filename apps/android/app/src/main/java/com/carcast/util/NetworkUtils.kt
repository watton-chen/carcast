package com.carcast.util

import java.io.File
import java.net.Inet4Address
import java.net.NetworkInterface

object NetworkUtils {
    /**
     * 判断网卡名称是否属于移动数据蜂窝网、VPN 隧道或虚拟回环接口（此类接口绝不应用于局域网/热点投屏）。
     * 注意：绝不按 10.x.x.x IP 段过滤，因为 Android 12+ 个人热点（ap0/swlan0/wlan1）常随机分配 10.x.x.0/24！
     */
    fun isExcludedInterfaceName(rawName: String): Boolean {
        val name = rawName.trim().lowercase()
        if (name.isEmpty()) return true
        val excludedPrefixes = listOf(
            "rmnet", "ccmni", "tun", "tap", "ppp", "dummy", "clat", "v4-", "epdg", "ipsec", "lo", "sit", "ip6tnl"
        )
        return excludedPrefixes.any { name.startsWith(it) }
    }

    fun isPlainIpv4(raw: String?): Boolean {
        val cleaned = raw?.trim()?.removePrefix("::ffff:")?.substringBefore('%') ?: return false
        val parts = cleaned.split('.')
        if (parts.size != 4) return false
        val nums = parts.map { it.toIntOrNull() ?: return false }
        if (nums.any { it !in 0..255 }) return false
        return cleaned != "127.0.0.1" && cleaned != "0.0.0.0"
    }

    fun sameIpv4Prefix24(a: String?, b: String?): Boolean {
        if (!isPlainIpv4(a) || !isPlainIpv4(b)) return false
        val pa = a!!.trim().removePrefix("::ffff:").substringBefore('%').split('.')
        val pb = b!!.trim().removePrefix("::ffff:").substringBefore('%').split('.')
        return pa.size == 4 && pb.size == 4 && pa[0] == pb[0] && pa[1] == pb[1] && pa[2] == pb[2]
    }

    /**
     * 从 WebRTC candidate SDP 行（支持带或不带 "a=" 前缀）提取主机地址字段。
     */
    fun extractCandidateHost(candidateSdp: String): String? {
        val normalized = candidateSdp.trim().removePrefix("a=")
        if (!normalized.startsWith("candidate:", ignoreCase = true)) return null
        val tokens = normalized.split(Regex("\\s+"))
        return tokens.getOrNull(4)?.takeIf { it.isNotBlank() }
    }

    /**
     * 提取紧凑可读的候选摘要（例如 `10.119.57.177:51234/udp` 或 `10.119.57.177:43210/tcp-passive`），用于脱敏排障日志。
     */
    fun summarizeCandidate(candidateSdp: String): String? {
        val normalized = candidateSdp.trim().removePrefix("a=")
        if (!normalized.startsWith("candidate:", ignoreCase = true)) return null
        val tokens = normalized.split(Regex("\\s+"))
        if (tokens.size < 6) return null
        val proto = tokens[2].lowercase()
        val host = tokens[4]
        val port = tokens[5]
        val tcpIdx = tokens.indexOfFirst { it.equals("tcptype", ignoreCase = true) }
        val tcpType = if (tcpIdx >= 0) tokens.getOrNull(tcpIdx + 1)?.lowercase() else null
        val protoTag = if (proto == "tcp" && !tcpType.isNullOrBlank()) "tcp-$tcpType" else proto
        return "$host:$port/$protoTag"
    }

    enum class EndpointKind { HOTSPOT, WIFI, USB_ETH, OTHER }

    data class NetworkEndpoint(
        val interfaceName: String,
        val ip: String,
        val kind: EndpointKind,
        val label: String
    )

    fun classifyInterface(rawName: String): EndpointKind {
        val name = rawName.trim().lowercase()
        return when {
            name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("softap") ||
                name == "wlan1" || name == "wlan2" -> EndpointKind.HOTSPOT
            name.startsWith("wlan") || name.startsWith("wifi") -> EndpointKind.WIFI
            name.startsWith("eth") || name.startsWith("rndis") || name.startsWith("usb") ||
                name.startsWith("bridge") -> EndpointKind.USB_ETH
            else -> EndpointKind.OTHER
        }
    }

    /**
     * 枚举本机局域网可用端点（带网卡分类与人话标签），按「手机热点 > 车机热点/Wi-Fi > USB共享」排序。
     */
    fun localNetworkEndpoints(): List<NetworkEndpoint> {
        val scored = mutableListOf<Pair<Int, NetworkEndpoint>>()
        val interfaces = runCatching { NetworkInterface.getNetworkInterfaces().toList() }.getOrDefault(emptyList())
        for (intf in interfaces) {
            if (!intf.isUp || intf.isLoopback) continue
            val name = intf.name.lowercase()
            if (isExcludedInterfaceName(name)) continue
            val kind = classifyInterface(name)
            val (prio, label) = when (kind) {
                EndpointKind.HOTSPOT -> 0 to "手机热点"
                EndpointKind.WIFI -> 1 to "Wi-Fi / 车机热点"
                EndpointKind.USB_ETH -> 2 to "USB / 有线共享"
                EndpointKind.OTHER -> 3 to "局域网"
            }
            for (addr in intf.inetAddresses.toList()) {
                if (addr is Inet4Address && !addr.isLoopbackAddress) {
                    val ip = addr.hostAddress ?: continue
                    if (ip.startsWith("169.254.")) continue
                    if (scored.none { it.second.ip == ip }) {
                        scored += prio to NetworkEndpoint(intf.name, ip, kind, label)
                    }
                }
            }
        }
        return scored.sortedBy { it.first }.map { it.second }
    }

    /**
     * 根据用户选择的地址模式（mdns / hotspot / wifi）计算主地址与备选地址。
     */
    fun resolvePreferredCarUrl(
        mode: String,
        port: Int,
        mdnsHost: String,
        endpoints: List<NetworkEndpoint>
    ): Pair<String, String> {
        val mdnsUrl = "http://$mdnsHost:$port"
        val hotspotIp = endpoints.firstOrNull { it.kind == EndpointKind.HOTSPOT }?.ip
        val wifiIp = endpoints.firstOrNull { it.kind == EndpointKind.WIFI }?.ip
        val anyIp = endpoints.firstOrNull()?.ip ?: "192.168.43.1"
        return when (mode) {
            "hotspot" -> "http://${hotspotIp ?: anyIp}:$port" to mdnsUrl
            "wifi" -> "http://${wifiIp ?: anyIp}:$port" to mdnsUrl
            else -> mdnsUrl to "http://${hotspotIp ?: wifiIp ?: anyIp}:$port"
        }
    }

    /**
     * 枚举本机局域网 IPv4 地址：优先手机个人热点网卡 (ap0/swlan0/wlan1/rndis0) 与 Wi-Fi (wlan0)，剔除蜂窝网与 VPN 虚拟接口。
     */
    fun localIPv4Addresses(): List<String> = localNetworkEndpoints().map { it.ip }

    /**
     * 判断当前是否存在活跃的个人热点网卡（ap0 / swlan0 / wlan1 / wlan2）。
     */
    fun isHotspotInterfaceActive(): Boolean {
        val interfaces = runCatching { NetworkInterface.getNetworkInterfaces().toList() }.getOrDefault(emptyList())
        return interfaces.any { intf ->
            if (!intf.isUp || intf.isLoopback) return@any false
            val name = intf.name.lowercase()
            (name.startsWith("ap") || name.startsWith("swlan") || name == "wlan1" || name == "wlan2") &&
                intf.inetAddresses.toList().any { it is Inet4Address && !it.isLoopbackAddress }
        }
    }

    fun resolveSafeFile(root: File, relativePath: String): File? {
        val rootCanonical = root.canonicalFile
        val cleaned = relativePath.trimStart('/')
        val target = if (cleaned.isEmpty()) rootCanonical else File(rootCanonical, cleaned).canonicalFile
        val rootPrefix = rootCanonical.path.let { if (it.endsWith(File.separator)) it else it + File.separator }
        return if (target.path == rootCanonical.path || target.path.startsWith(rootPrefix)) target else null
    }

    fun patchMdnsCandidate(candidate: String, lanIP: String): String? {
        if (lanIP.isBlank()) return null
        val regex = Regex("[A-Za-z0-9-]+\\.local(?=\\s)")
        return if (regex.containsMatchIn(candidate)) regex.replace(candidate, lanIP) else null
    }

    /**
     * 修补 Answer / Offer SDP 正文中内联的 `a=candidate:... xxx.local ...` 行：
     * 保留原行并在紧邻下一行插入替换为真实局域网 IPv4 的候选，防止车机在 setLocalDescription 阶段直接把 .local 嵌进 SDP 而未走独立 trickle ICE。
     */
    fun patchMdnsInSdp(sdp: String, lanIP: String): String {
        if (lanIP.isBlank() || !sdp.contains(".local")) return sdp
        val lineSep = if (sdp.contains("\r\n")) "\r\n" else "\n"
        val out = ArrayList<String>()
        for (line in sdp.split(Regex("\\r?\\n"))) {
            out += line
            if (line.startsWith("a=candidate:", ignoreCase = true)) {
                val patched = patchMdnsCandidate(line, lanIP)
                if (patched != null && patched != line) {
                    out += patched
                }
            }
        }
        return out.joinToString(lineSep)
    }

    /**
     * 针对局域网车机低延迟投屏优化 WebRTC Offer SDP：
     * 1. 将硬件 H.264（优先无 B 帧的 Constrained Baseline 42e0）及对应 RTX 重排到 m=video 最前，避免回退 VP8/VP9 软编软解；
     * 2. 注入局域网高起始/峰值码率提示（b=AS + x-google-*-bitrate），避免初始 300kbps 糊画与帧率抖动。
     */
    fun optimizeVideoSdp(
        sdp: String,
        minBitrateKbps: Int = 2500,
        startBitrateKbps: Int = 6000,
        maxBitrateKbps: Int = 12000
    ): String {
        val lineSep = if (sdp.contains("\r\n")) "\r\n" else "\n"
        val lines = sdp.split(Regex("\\r?\\n")).toMutableList()
        val mVideoIdx = lines.indexOfFirst { it.startsWith("m=video ") }
        if (mVideoIdx < 0) return sdp

        val sectionEnd = (mVideoIdx + 1 until lines.size)
            .firstOrNull { lines[it].startsWith("m=") } ?: lines.size

        val h264Pts = mutableListOf<String>()
        val fmtpByPt = mutableMapOf<String, String>()
        val rtxByApt = mutableMapOf<String, String>()

        val rtpmapRegex = Regex("^a=rtpmap:(\\d+)\\s+H264/", RegexOption.IGNORE_CASE)
        val fmtpRegex = Regex("^a=fmtp:(\\d+)\\s+(.*)$")
        val aptRegex = Regex("apt=(\\d+)")

        for (i in mVideoIdx + 1 until sectionEnd) {
            val line = lines[i]
            rtpmapRegex.find(line)?.let { h264Pts += it.groupValues[1] }
            fmtpRegex.find(line)?.let { m ->
                val pt = m.groupValues[1]
                val params = m.groupValues[2]
                fmtpByPt[pt] = params
                aptRegex.find(params)?.let { apt ->
                    rtxByApt[apt.groupValues[1]] = pt
                }
            }
        }

        // 1. 重排 m=video 编解码优先级：H264 Baseline (42e0) -> 其余 H264 -> 其余编解码
        if (h264Pts.isNotEmpty()) {
            val parts = lines[mVideoIdx].split(" ")
            if (parts.size > 3) {
                val header = parts.take(3)
                val existingPts = parts.drop(3)
                val orderedH264 = h264Pts.sortedBy { pt ->
                    val fmtp = fmtpByPt[pt]?.lowercase().orEmpty()
                    when {
                        fmtp.contains("profile-level-id=42e0") -> 0
                        fmtp.contains("profile-level-id=4200") -> 1
                        else -> 2
                    }
                }
                val preferred = mutableListOf<String>()
                for (pt in orderedH264) {
                    if (pt in existingPts && pt !in preferred) preferred += pt
                    val rtx = rtxByApt[pt]
                    if (rtx != null && rtx in existingPts && rtx !in preferred) preferred += rtx
                }
                val rest = existingPts.filter { it !in preferred }
                lines[mVideoIdx] = (header + preferred + rest).joinToString(" ")
            }
        }

        // 2. 给 H.264 的 a=fmtp 注入局域网码率提示
        val h264Set = h264Pts.toSet()
        for (i in mVideoIdx + 1 until sectionEnd) {
            val m = fmtpRegex.find(lines[i]) ?: continue
            val pt = m.groupValues[1]
            if (pt in h264Set) {
                val params = m.groupValues[2]
                if (!params.contains("x-google-max-bitrate")) {
                    val suffix = "x-google-min-bitrate=$minBitrateKbps;x-google-start-bitrate=$startBitrateKbps;x-google-max-bitrate=$maxBitrateKbps"
                    lines[i] = if (params.isBlank()) "a=fmtp:$pt $suffix" else "a=fmtp:$pt $params;$suffix"
                }
            }
        }

        // 3. 在 video 段注入/更新 b=AS 带宽上限
        val existingBIdx = (mVideoIdx + 1 until sectionEnd).firstOrNull { lines[it].startsWith("b=AS:") }
        if (existingBIdx != null) {
            lines[existingBIdx] = "b=AS:$maxBitrateKbps"
        } else {
            val cLineIdx = (mVideoIdx + 1 until sectionEnd).firstOrNull { lines[it].startsWith("c=") }
            val insertAt = if (cLineIdx != null) cLineIdx + 1 else mVideoIdx + 1
            lines.add(insertAt, "b=AS:$maxBitrateKbps")
        }

        return lines.joinToString(lineSep)
    }

    fun mediaKind(fileName: String): String {
        return when (fileName.substringAfterLast('.', "").lowercase()) {
            "mp4", "m4v", "mkv", "webm", "mov" -> "video"
            "mp3", "m4a", "aac", "flac", "wav", "ogg" -> "audio"
            else -> "other"
        }
    }

    fun mimeType(fileName: String): String {
        return when (fileName.substringAfterLast('.', "").lowercase()) {
            "html", "htm" -> "text/html; charset=utf-8"
            "js", "mjs" -> "application/javascript; charset=utf-8"
            "css" -> "text/css; charset=utf-8"
            "json" -> "application/json; charset=utf-8"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "jpg", "jpeg" -> "image/jpeg"
            "webp" -> "image/webp"
            "gif" -> "image/gif"
            "wasm" -> "application/wasm"
            "glb" -> "model/gltf-binary"
            "gltf" -> "model/gltf+json"
            "hdr" -> "application/octet-stream"
            "woff2" -> "font/woff2"
            "otf" -> "font/otf"
            "ttf" -> "font/ttf"
            "mp4", "m4v" -> "video/mp4"
            "webm" -> "video/webm"
            "mkv" -> "video/x-matroska"
            "mov" -> "video/quicktime"
            "mp3" -> "audio/mpeg"
            "m4a", "aac" -> "audio/mp4"
            "flac" -> "audio/flac"
            "wav" -> "audio/wav"
            else -> "application/octet-stream"
        }
    }
}
