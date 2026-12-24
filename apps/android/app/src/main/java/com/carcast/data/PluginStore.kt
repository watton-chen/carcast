package com.carcast.data

import android.content.Context
import android.net.Uri
import com.carcast.model.PortalWidget
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.File
import java.io.InputStream
import java.util.UUID
import java.util.zip.ZipInputStream

@Serializable
data class JyPluginManifest(
    val id: String = "",
    val name: String = "",
    val title: String = "",
    val subtitle: String = "",
    val url: String = "",
    val entry: String = "index.html",
    val openMode: String = "embed", // "embed" | "tab"
    val color: String = "#6b21d9",
    val icon: String = "puzzle"
)

/**
 * JY Cast 座舱扩展与插件管理器：
 * 支持多插件独立沙箱目录 `plugins/<pluginId>/` 并行托管，支持导入：
 * 1) `.jyplugin.json`（轻量清单插件，指向任意网址或自建服务）
 * 2) `.zip`（离线 Web 应用插件包，支持可选 manifest.json，含 Zip Slip 与 50MB 安全上限）
 * 3) `.html`（单文件本地 Web 插件）
 */
class PluginStore(private val baseDir: File) {

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    val pluginsRootDir: File
        get() = File(baseDir, "plugins").apply { mkdirs() }

    private val safeIdRegex = Regex("^[a-zA-Z0-9_-]{1,48}$")

    fun pluginDir(pluginId: String): File? {
        if (!safeIdRegex.matches(pluginId)) return null
        return File(pluginsRootDir, pluginId)
    }

    fun installFromJson(rawJson: String, nextOrder: Int): PortalWidget {
        val manifest = json.decodeFromString<JyPluginManifest>(rawJson)
        val displayTitle = manifest.name.trim().ifEmpty { manifest.title.trim() }
        require(displayTitle.isNotEmpty()) { "插件清单缺少名称（name / title）" }
        val url = manifest.url.trim()
        require(url.startsWith("http://", ignoreCase = true) || url.startsWith("https://", ignoreCase = true)) {
            "JSON 插件清单的 url 必须是 http:// 或 https:// 地址"
        }
        val safeId = sanitizeId(manifest.id).ifEmpty { "ext_${UUID.randomUUID().toString().replace("-", "").take(8)}" }
        val mode = if (manifest.openMode.equals("tab", ignoreCase = true)) "tab" else "embed"
        val sub = manifest.subtitle.trim().ifEmpty { url.removePrefix("https://").removePrefix("http://").trimEnd('/') }
        return PortalWidget(
            id = safeId,
            type = "link",
            title = displayTitle.take(32),
            subtitle = sub.take(64),
            url = url,
            color = sanitizeColor(manifest.color),
            enabled = true,
            order = nextOrder,
            openMode = mode,
            icon = manifest.icon.trim().ifEmpty { "globe" }
        )
    }

    fun installFromHtml(htmlBytes: ByteArray, fileName: String, nextOrder: Int): PortalWidget {
        require(htmlBytes.isNotEmpty()) { "所选 HTML 插件内容为空" }
        require(htmlBytes.size <= 20 * 1024 * 1024) { "单个 HTML 插件超过 20MB 安全上限" }
        val pluginId = "plg_${UUID.randomUUID().toString().replace("-", "").take(10)}"
        val targetDir = pluginDir(pluginId) ?: throw IllegalStateException("无效插件目录")
        targetDir.mkdirs()
        File(targetDir, "index.html").writeBytes(htmlBytes)

        val baseName = fileName.substringBeforeLast('.').trim().ifEmpty { "本地插件" }
        return PortalWidget(
            id = pluginId,
            type = "plugin",
            title = baseName.take(32),
            subtitle = "本地离线插件",
            url = "index.html",
            color = "#6b21d9",
            enabled = true,
            order = nextOrder,
            openMode = "embed",
            pluginId = pluginId,
            icon = "puzzle"
        )
    }

    fun installFromZip(input: InputStream, fileName: String, nextOrder: Int): PortalWidget {
        val pluginId = "plg_${UUID.randomUUID().toString().replace("-", "").take(10)}"
        val targetDir = pluginDir(pluginId) ?: throw IllegalStateException("无效插件目录")
        targetDir.deleteRecursively()
        targetDir.mkdirs()

        val maxTotalBytes = 50L * 1024L * 1024L
        val maxEntries = 500
        try {
            ZipInputStream(input).use { zis ->
                val rootCanonical = targetDir.canonicalPath + File.separator
                var entry = zis.nextEntry
                var entryCount = 0
                var totalBytes = 0L
                val buf = ByteArray(16_384)
                while (entry != null) {
                    entryCount++
                    if (entryCount > maxEntries) {
                        throw SecurityException("ZIP 插件条目过多（上限 $maxEntries 个）")
                    }
                    val outFile = File(targetDir, entry.name)
                    if (!outFile.canonicalPath.startsWith(rootCanonical)) {
                        throw SecurityException("Zip Slip blocked: ${entry.name}")
                    }
                    if (entry.isDirectory) {
                        outFile.mkdirs()
                    } else {
                        outFile.parentFile?.mkdirs()
                        outFile.outputStream().use { out ->
                            while (true) {
                                val n = zis.read(buf)
                                if (n <= 0) break
                                totalBytes += n
                                if (totalBytes > maxTotalBytes) {
                                    throw SecurityException("ZIP 插件解压体积超过 50MB 安全上限")
                                }
                                out.write(buf, 0, n)
                            }
                        }
                    }
                    zis.closeEntry()
                    entry = zis.nextEntry
                }
            }

            val manifestFile = File(targetDir, "manifest.json")
            val manifest = if (manifestFile.exists() && manifestFile.isFile) {
                runCatching { json.decodeFromString<JyPluginManifest>(manifestFile.readText(Charsets.UTF_8)) }.getOrNull()
            } else {
                null
            }
            val fallbackName = fileName.substringBeforeLast('.').trim().ifEmpty { "离线插件" }
            val title = manifest?.name?.trim()?.ifEmpty { manifest.title.trim() }?.ifEmpty { fallbackName } ?: fallbackName
            val entryPath = manifest?.entry?.trim()?.trimStart('/')?.ifEmpty { "index.html" } ?: "index.html"
            val mode = if (manifest?.openMode.equals("tab", ignoreCase = true)) "tab" else "embed"

            return PortalWidget(
                id = pluginId,
                type = "plugin",
                title = title.take(32),
                subtitle = manifest?.subtitle?.trim()?.ifEmpty { "本地离线插件" } ?: "本地离线插件",
                url = entryPath,
                color = sanitizeColor(manifest?.color ?: "#6b21d9"),
                enabled = true,
                order = nextOrder,
                openMode = mode,
                pluginId = pluginId,
                icon = manifest?.icon?.trim()?.ifEmpty { "puzzle" } ?: "puzzle"
            )
        } catch (t: Throwable) {
            runCatching { targetDir.deleteRecursively() }
            throw t
        }
    }

    fun importPluginUri(context: Context, uri: Uri, fileName: String, nextOrder: Int): PortalWidget {
        val lower = fileName.lowercase()
        val resolver = context.contentResolver
        return when {
            lower.endsWith(".json") -> {
                val raw = resolver.openInputStream(uri)?.use { it.readBytes().toString(Charsets.UTF_8) }
                    ?: throw IllegalStateException("无法读取插件清单文件")
                installFromJson(raw, nextOrder)
            }
            lower.endsWith(".zip") -> {
                resolver.openInputStream(uri)?.use { input ->
                    installFromZip(input, fileName, nextOrder)
                } ?: throw IllegalStateException("无法读取 ZIP 插件包")
            }
            else -> {
                val bytes = resolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("无法读取 HTML 插件文件")
                installFromHtml(bytes, fileName, nextOrder)
            }
        }
    }

    fun uninstallPlugin(pluginId: String): Boolean {
        val dir = pluginDir(pluginId) ?: return false
        return if (dir.exists()) dir.deleteRecursively() else false
    }

    private fun sanitizeId(raw: String): String {
        val cleaned = raw.trim().replace(Regex("[^a-zA-Z0-9_-]"), "_")
        return if (cleaned.isNotEmpty() && safeIdRegex.matches(cleaned.take(40))) cleaned.take(40) else ""
    }

    private fun sanitizeColor(raw: String): String {
        val trimmed = raw.trim()
        return if (Regex("^#[0-9a-fA-F]{6}$").matches(trimmed)) trimmed else "#6b21d9"
    }
}
