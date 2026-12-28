package com.carcast.update

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.util.Locale

@Serializable
data class AndroidUpdateArtifact(
    val apkName: String = "",
    val apkUrl: String = "",
    val mirrorUrls: List<String> = emptyList(),
    val sha256: String = "",
    val sizeBytes: Long = 0L,
    val abi: String = "arm64-v8a"
)

@Serializable
data class AppUpdateManifest(
    val schemaVersion: Int = 1,
    val channel: String = "stable",
    val versionCode: Int = 0,
    val versionName: String = "",
    val tag: String = "",
    val publishedAt: String = "",
    val minSupportedVersionCode: Int = 0,
    val forceUpdate: Boolean = false,
    val releaseNotes: String = "",
    val android: AndroidUpdateArtifact? = null
)

/**
 * 纯 Kotlin 应用内更新策略引擎（零 Android 框架依赖，支持 JVM 完整单测）。
 */
object AppUpdatePolicy {

    const val DEFAULT_REPO = "watton-chen/carcast"
    const val DIRECT_MANIFEST_URL = "https://github.com/$DEFAULT_REPO/releases/latest/download/update.json"
    const val RELEASES_PAGE_URL = "https://github.com/$DEFAULT_REPO/releases/latest"
    const val AUTO_CHECK_INTERVAL_MS = 12L * 60L * 60L * 1000L

    private val BUILTIN_PROXY_PREFIXES = listOf(
        "https://ghfast.top/",
        "https://gh-proxy.com/"
    )

    private val SHA256_REGEX = Regex("^[0-9a-fA-F]{64}$")

    private val manifestJson = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    fun parseManifestJson(raw: String): AppUpdateManifest? {
        if (raw.isBlank()) return null
        return runCatching {
            val parsed = manifestJson.decodeFromString<AppUpdateManifest>(raw)
            val androidArtifact = parsed.android
            if (parsed.versionCode <= 0 || parsed.versionName.isBlank() || androidArtifact == null) {
                return null
            }
            if (androidArtifact.apkUrl.isBlank() || !isValidSha256Hex(androidArtifact.sha256)) {
                return null
            }
            parsed
        }.getOrNull()
    }

    fun hasUpdate(
        currentVersionCode: Int,
        manifest: AppUpdateManifest,
        ignoredVersionCode: Int,
        manualCheck: Boolean
    ): Boolean {
        if (manifest.versionCode <= currentVersionCode) return false
        if (!manualCheck && !manifest.forceUpdate && manifest.versionCode == ignoredVersionCode) {
            return false
        }
        return true
    }

    fun shouldAutoCheck(
        lastCheckEpochMs: Long,
        nowEpochMs: Long,
        intervalMs: Long = AUTO_CHECK_INTERVAL_MS
    ): Boolean {
        if (lastCheckEpochMs <= 0L) return true
        if (nowEpochMs < lastCheckEpochMs) return true
        return (nowEpochMs - lastCheckEpochMs) >= intervalMs
    }

    /**
     * 规范化用户可选的自定义更新源（支持两种形态）：
     * 1. 完整 update.json 地址，例如 `https://dl.example.com/jycast/update.json`
     * 2. 反代/镜像前缀，例如 `https://proxy.example.com/` 或 `https://dl.example.com/jycast`
     */
    fun normalizeCustomMirror(raw: String?): String {
        val trimmed = raw?.trim().orEmpty()
        if (trimmed.isEmpty()) return ""
        if (!trimmed.startsWith("https://", ignoreCase = true) && !trimmed.startsWith("http://", ignoreCase = true)) {
            return ""
        }
        return trimmed
    }

    fun buildManifestUrlChain(customMirror: String? = null): List<String> {
        val urls = LinkedHashSet<String>()
        val custom = normalizeCustomMirror(customMirror)
        if (custom.isNotEmpty()) {
            when {
                custom.endsWith(".json", ignoreCase = true) -> urls += custom
                custom.endsWith("/") -> urls += "${custom}${DIRECT_MANIFEST_URL}"
                else -> {
                    urls += "$custom/update.json"
                    urls += "$custom/$DIRECT_MANIFEST_URL"
                }
            }
        }
        for (prefix in BUILTIN_PROXY_PREFIXES) {
            urls += "${prefix}${DIRECT_MANIFEST_URL}"
        }
        urls += DIRECT_MANIFEST_URL
        return urls.toList()
    }

    fun buildApkUrlChain(manifest: AppUpdateManifest, customMirror: String? = null): List<String> {
        val artifact = manifest.android ?: return emptyList()
        val urls = LinkedHashSet<String>()
        val custom = normalizeCustomMirror(customMirror)
        if (custom.isNotEmpty()) {
            when {
                custom.endsWith(".json", ignoreCase = true) -> {
                    val dir = custom.substringBeforeLast('/')
                    if (dir.startsWith("http", ignoreCase = true) && artifact.apkName.isNotBlank()) {
                        urls += "$dir/${artifact.apkName}"
                    }
                }
                custom.endsWith("/") -> urls += "${custom}${artifact.apkUrl}"
                else -> {
                    if (artifact.apkName.isNotBlank()) urls += "$custom/${artifact.apkName}"
                    urls += "$custom/${artifact.apkUrl}"
                }
            }
        }
        artifact.mirrorUrls
            .map { it.trim() }
            .filter { it.startsWith("https://", ignoreCase = true) || it.startsWith("http://", ignoreCase = true) }
            .forEach { urls += it }
        for (prefix in BUILTIN_PROXY_PREFIXES) {
            if (artifact.apkUrl.startsWith("https://github.com/", ignoreCase = true)) {
                urls += "${prefix}${artifact.apkUrl}"
            }
        }
        if (artifact.apkUrl.isNotBlank()) {
            urls += artifact.apkUrl.trim()
        }
        return urls.toList()
    }

    fun isValidSha256Hex(hex: String): Boolean = SHA256_REGEX.matches(hex.trim())

    fun verifySha256Hex(expectedHex: String, actualHex: String): Boolean {
        val expected = expectedHex.trim().lowercase(Locale.US)
        val actual = actualHex.trim().lowercase(Locale.US)
        if (!isValidSha256Hex(expected) || !isValidSha256Hex(actual)) return false
        return expected == actual
    }

    fun isStaleApkFile(fileName: String, currentVersionCode: Int): Boolean {
        if (fileName.endsWith(".part")) return true
        val match = Regex("""^jycast-(\d+)\.apk$""").matchEntire(fileName) ?: return false
        val code = match.groupValues[1].toIntOrNull() ?: return true
        return code <= currentVersionCode
    }

    fun formatSizeMb(bytes: Long): String {
        if (bytes <= 0L) return "--"
        val mb = bytes.toDouble() / (1024.0 * 1024.0)
        return String.format(Locale.US, "%.1f MB", mb)
    }

    fun formatSpeed(bytesPerSec: Long): String {
        if (bytesPerSec <= 0L) return ""
        return if (bytesPerSec >= 1024L * 1024L) {
            String.format(Locale.US, "%.1f MB/s", bytesPerSec.toDouble() / (1024.0 * 1024.0))
        } else {
            String.format(Locale.US, "%d KB/s", (bytesPerSec / 1024L).coerceAtLeast(1L))
        }
    }
}
