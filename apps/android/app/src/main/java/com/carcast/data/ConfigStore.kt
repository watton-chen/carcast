package com.carcast.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import com.carcast.model.AppPreferences
import com.carcast.model.PortalConfig
import com.carcast.security.SecurityGuard
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.util.zip.ZipInputStream
import kotlin.math.max
import kotlin.math.roundToInt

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

    val wallpaperFile: File
        get() = File(context.filesDir, "wallpaper.jpg")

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

    /**
     * 从手机相册导入车机座舱壁纸：两阶段安全采样缩放至最长边 ≤ 2032px 并压缩为 JPEG，避免大图 OOM 与高流量占用。
     */
    fun importWallpaperUri(uri: Uri): Long {
        val resolver = context.contentResolver
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        resolver.openInputStream(uri)?.use { input ->
            BitmapFactory.decodeStream(input, null, bounds)
        } ?: throw IllegalArgumentException("无法读取所选图片")

        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
            throw IllegalArgumentException("无效的图片文件格式")
        }

        val maxDim = 2032
        var sample = 1
        val rawLong = max(bounds.outWidth, bounds.outHeight)
        while (rawLong / sample > maxDim * 2) {
            sample *= 2
        }

        val decodeOpts = BitmapFactory.Options().apply {
            inSampleSize = sample
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        val decoded = resolver.openInputStream(uri)?.use { input ->
            BitmapFactory.decodeStream(input, null, decodeOpts)
        } ?: throw IllegalArgumentException("图片解码失败")

        val finalBmp = try {
            val longEdge = max(decoded.width, decoded.height)
            if (longEdge > maxDim) {
                val scale = maxDim.toFloat() / longEdge.toFloat()
                val dstW = (decoded.width * scale).roundToInt().coerceAtLeast(1)
                val dstH = (decoded.height * scale).roundToInt().coerceAtLeast(1)
                Bitmap.createScaledBitmap(decoded, dstW, dstH, true).also {
                    if (it !== decoded) decoded.recycle()
                }
            } else {
                decoded
            }
        } catch (err: Throwable) {
            if (!decoded.isRecycled) decoded.recycle()
            throw err
        }

        try {
            val tmp = File(context.filesDir, "wallpaper.jpg.tmp")
            tmp.outputStream().use { out ->
                if (!finalBmp.compress(Bitmap.CompressFormat.JPEG, 88, out)) {
                    throw IllegalStateException("壁纸编码失败")
                }
            }
            if (wallpaperFile.exists()) wallpaperFile.delete()
            tmp.renameTo(wallpaperFile)
        } finally {
            if (!finalBmp.isRecycled) finalBmp.recycle()
        }

        val version = System.currentTimeMillis()
        val current = load()
        save(
            current.copy(
                wallpaperConfigured = true,
                portalConfig = current.portalConfig.copy(
                    wallpaper = "custom",
                    wallpaperVersion = version
                )
            )
        )
        return version
    }

    fun clearWallpaper() {
        if (wallpaperFile.exists()) wallpaperFile.delete()
        val current = load()
        val nextWp = if (current.portalConfig.wallpaper == "custom") "none" else current.portalConfig.wallpaper
        save(
            current.copy(
                wallpaperConfigured = false,
                portalConfig = current.portalConfig.copy(
                    wallpaper = nextWp,
                    wallpaperVersion = 0L
                )
            )
        )
    }
}
