package com.carcast.util

import java.io.File
import java.net.Inet4Address
import java.net.NetworkInterface

object NetworkUtils {
    /**
     * 枚举本机局域网 IPv4 地址：优先手机个人热点网卡 (ap0/swlan0/rndis0) 与 Wi-Fi (wlan0)。
     */
    fun localIPv4Addresses(): List<String> {
        val scored = mutableListOf<Pair<Int, String>>()
        val interfaces = runCatching { NetworkInterface.getNetworkInterfaces().toList() }.getOrDefault(emptyList())
        for (intf in interfaces) {
            if (!intf.isUp || intf.isLoopback) continue
            val name = intf.name.lowercase()
            val prio = when {
                name.startsWith("ap") || name.startsWith("swlan") -> 0
                name.startsWith("wlan") -> 1
                name.startsWith("eth") || name.startsWith("rndis") -> 2
                else -> 3
            }
            for (addr in intf.inetAddresses.toList()) {
                if (addr is Inet4Address && !addr.isLoopbackAddress) {
                    val ip = addr.hostAddress ?: continue
                    if (ip.startsWith("169.254.")) continue
                    if (scored.none { it.second == ip }) {
                        scored += prio to ip
                    }
                }
            }
        }
        return scored.sortedBy { it.first }.map { it.second }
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
