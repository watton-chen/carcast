package com.carcast.data

import android.content.Context
import android.net.Uri
import com.carcast.model.AppPreferences
import com.carcast.model.PortalConfig
import com.carcast.security.SecurityGuard
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.util.zip.ZipInputStream

class ConfigStore(private val context: Context) {
    private val json = Json {
        ignoreUnknownKeys = true
        prettyPrint = true
        encodeDefaults = true
    }

    private val prefsFile: File
        get() = File(context.filesDir, "preferences.json")

    val customSiteDir: File
        get() = File(context.filesDir, "custom_site").apply { mkdirs() }

    @Synchronized
    fun load(): AppPreferences {
        val loaded = try {
            if (!prefsFile.exists()) AppPreferences()
            else json.decodeFromString<AppPreferences>(prefsFile.readText(Charsets.UTF_8))
        } catch (_: Exception) {
            AppPreferences()
        }
        return if (loaded.accessPin.isBlank()) {
            val initialized = loaded.copy(accessPin = SecurityGuard.generatePin(6))
            runCatching { save(initialized) }
            initialized
        } else {
            loaded
        }
    }

    @Synchronized
    fun save(prefs: AppPreferences) {
        val tmp = File(context.filesDir, "preferences.json.tmp")
        tmp.writeText(json.encodeToString(prefs), Charsets.UTF_8)
        tmp.renameTo(prefsFile)
    }

    @Synchronized
    fun updatePortalConfig(config: PortalConfig) {
        save(load().copy(portalConfig = config))
    }

    /**
     * 导入单个 HTML 文件或 ZIP 静态站点包到应用私有 custom_site 目录（含 Zip Slip 路径防护与 Zip Bomb 体积限制）。
     */
    fun importCustomSiteUri(uri: Uri, fileName: String): Boolean {
        val targetDir = customSiteDir
        targetDir.deleteRecursively()
        targetDir.mkdirs()

        val maxTotalBytes = 50L * 1024L * 1024L // 50 MB 上限，防止压缩炸弹
        val maxEntries = 500
        val resolver = context.contentResolver
        return if (fileName.lowercase().endsWith(".zip")) {
            resolver.openInputStream(uri)?.use { input ->
                ZipInputStream(input).use { zis ->
                    val rootCanonical = targetDir.canonicalPath + File.separator
                    var entry = zis.nextEntry
                    var entryCount = 0
                    var totalBytes = 0L
                    val buf = ByteArray(16_384)
                    while (entry != null) {
                        entryCount += 1
                        if (entryCount > maxEntries) {
                            throw SecurityException("ZIP 文件条目过多（上限 $maxEntries 个）")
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
                                        throw SecurityException("ZIP 解压体积超过安全上限（50MB）")
                                    }
                                    out.write(buf, 0, n)
                                }
                            }
                        }
                        zis.closeEntry()
                        entry = zis.nextEntry
                    }
                }
            }
            save(load().copy(customSiteConfigured = true))
            true
        } else {
            val outFile = File(targetDir, "index.html")
            resolver.openInputStream(uri)?.use { input ->
                outFile.outputStream().use { out ->
                    val buf = ByteArray(16_384)
                    var totalBytes = 0L
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        totalBytes += n
                        if (totalBytes > 20L * 1024L * 1024L) {
                            throw SecurityException("单个 HTML 文件超过 20MB 安全上限")
                        }
                        out.write(buf, 0, n)
                    }
                }
            }
            save(load().copy(customSiteConfigured = true))
            true
        }
    }

    fun clearCustomSite() {
        customSiteDir.deleteRecursively()
        customSiteDir.mkdirs()
        val current = load()
        save(
            current.copy(
                customSiteConfigured = false,
                portalConfig = current.portalConfig.copy(portalMode = "dashboard")
            )
        )
    }
}
