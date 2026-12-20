package com.carcast.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Rect
import android.net.Uri
import com.carcast.model.AppPreferences
import com.carcast.model.PortalConfig
import com.carcast.model.WallpaperItem
import com.carcast.security.SecurityGuard
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.util.UUID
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

    val wallpapersDir: File
        get() = File(context.filesDir, "wallpapers").apply { mkdirs() }

    fun wallpaperFileFor(id: String): File? {
        if (!Regex("^[a-zA-Z0-9_-]{1,40}$").matches(id)) return null
        return File(wallpapersDir, "$id.jpg")
    }

    fun existingWallpaperAlbum(prefs: AppPreferences = load()): List<WallpaperItem> {
        return prefs.wallpaperAlbum.filter { item ->
            wallpaperFileFor(item.id)?.let { it.exists() && it.isFile } == true
        }
    }

    fun resolveActiveWallpaperFile(prefs: AppPreferences = load()): File? {
        val activeId = prefs.portalConfig.activeWallpaperId.trim()
        if (activeId.isNotEmpty()) {
            wallpaperFileFor(activeId)?.takeIf { it.exists() && it.isFile }?.let { return it }
        }
        prefs.wallpaperAlbum.firstNotNullOfOrNull { item ->
            wallpaperFileFor(item.id)?.takeIf { it.exists() && it.isFile }
        }?.let { return it }
        return wallpaperFile.takeIf { it.exists() && it.isFile }
    }

    @Synchronized
    fun load(): AppPreferences {
        var loaded = try {
            if (!prefsFile.exists()) AppPreferences()
            else json.decodeFromString<AppPreferences>(prefsFile.readText(Charsets.UTF_8))
        } catch (_: Exception) {
            AppPreferences()
        }
        var dirty = false
        if (loaded.accessPin.isBlank()) {
            loaded = loaded.copy(accessPin = SecurityGuard.generatePin(6))
            dirty = true
        }
        // 自动平滑迁移旧版单张壁纸到多图相册目录
        if (loaded.wallpaperAlbum.isEmpty() && wallpaperFile.exists() && wallpaperFile.isFile) {
            val legacyId = "wp_legacy"
            val target = File(wallpapersDir, "$legacyId.jpg")
            runCatching {
                if (!target.exists()) wallpaperFile.copyTo(target, overwrite = true)
            }
            if (target.exists() && target.isFile) {
                val ts = wallpaperFile.lastModified().takeIf { it > 0L } ?: System.currentTimeMillis()
                loaded = loaded.copy(
                    wallpaperConfigured = true,
                    wallpaperAlbum = listOf(WallpaperItem(legacyId, ts)),
                    portalConfig = loaded.portalConfig.copy(
                        activeWallpaperId = loaded.portalConfig.activeWallpaperId.ifBlank { legacyId }
                    )
                )
                dirty = true
            }
        }
        if (dirty) {
            runCatching { save(loaded) }
        }
        return loaded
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
     * 从手机相册单选或多选导入车机座舱壁纸图集（上限 20 张）：
     * 1. 优先使用 API 29+ 原生 ImageDecoder（单次读取，完整支持 JPEG/PNG/WebP/HEIC/HEIF/AVIF/10-bit ProXDR 及 EXIF 自动旋转）
     * 2. 若相册提供非 seekable 虚拟流，自动单次拷贝至本地缓存文件后二次解码（含 BitmapFactory 兜底）
     * 3. 统一绘制到 ARGB_8888 画布并压缩为最长边 ≤ 2032px 的 JPEG，彻底杜绝硬件位图/F16/透明通道编码失败
     */
    fun importWallpaperUris(uris: List<Uri>, maxAlbumSize: Int = 30): Int {
        if (uris.isEmpty()) return 0
        val maxDim = 2032
        val addedItems = mutableListOf<WallpaperItem>()
        var firstErr: Throwable? = null
        val dir = wallpapersDir

        for (uri in uris) {
            val itemResult = runCatching {
                val decoded = decodeWallpaperBitmap(uri, maxDim)
                val outBmp = try {
                    val longEdge = max(decoded.width, decoded.height).coerceAtLeast(1)
                    val scale = if (longEdge > maxDim) maxDim.toFloat() / longEdge.toFloat() else 1f
                    val dstW = (decoded.width * scale).roundToInt().coerceAtLeast(1)
                    val dstH = (decoded.height * scale).roundToInt().coerceAtLeast(1)
                    Bitmap.createBitmap(dstW, dstH, Bitmap.Config.ARGB_8888).also { canvasBmp ->
                        val canvas = Canvas(canvasBmp)
                        canvas.drawColor(Color.rgb(8, 11, 18))
                        canvas.drawBitmap(decoded, null, Rect(0, 0, dstW, dstH), null)
                    }
                } finally {
                    if (!decoded.isRecycled) decoded.recycle()
                }

                val id = "wp_${UUID.randomUUID().toString().replace("-", "").take(10)}"
                val targetFile = File(dir, "$id.jpg")
                val tmp = File(dir, "$id.jpg.tmp")
                try {
                    tmp.outputStream().use { out ->
                        if (!outBmp.compress(Bitmap.CompressFormat.JPEG, 88, out)) {
                            throw IllegalStateException("壁纸 JPEG 编码失败")
                        }
                        out.flush()
                    }
                    if (targetFile.exists()) targetFile.delete()
                    if (!tmp.renameTo(targetFile)) {
                        tmp.copyTo(targetFile, overwrite = true)
                        tmp.delete()
                    }
                } finally {
                    if (!outBmp.isRecycled) outBmp.recycle()
                    if (tmp.exists()) runCatching { tmp.delete() }
                }
                WallpaperItem(id = id, addedAt = System.currentTimeMillis())
            }

            if (itemResult.isSuccess) {
                addedItems += itemResult.getOrThrow()
            } else if (firstErr == null) {
                firstErr = itemResult.exceptionOrNull()
            }
        }

        if (addedItems.isEmpty()) {
            throw firstErr ?: IllegalArgumentException("所选图片均无法解码导入")
        }

        val version = System.currentTimeMillis()
        val current = load()
        val existing = existingWallpaperAlbum(current)
        val merged = existing + addedItems
        val overflowCount = (merged.size - maxAlbumSize).coerceAtLeast(0)
        if (overflowCount > 0) {
            merged.take(overflowCount).forEach { old ->
                runCatching { wallpaperFileFor(old.id)?.delete() }
            }
        }
        val trimmed = merged.takeLast(maxAlbumSize)
        val nextActiveId = addedItems.first().id

        save(
            current.copy(
                wallpaperConfigured = trimmed.isNotEmpty(),
                wallpaperAlbum = trimmed,
                portalConfig = current.portalConfig.copy(
                    wallpaper = "custom",
                    activeWallpaperId = nextActiveId,
                    wallpaperVersion = version
                )
            )
        )
        return addedItems.size
    }

    fun importWallpaperUri(uri: Uri): Long {
        importWallpaperUris(listOf(uri))
        return load().portalConfig.wallpaperVersion
    }

    fun removeWallpaper(id: String) {
        runCatching { wallpaperFileFor(id)?.delete() }
        val current = load()
        val remaining = existingWallpaperAlbum(current).filterNot { it.id == id }
        val wasActive = current.portalConfig.activeWallpaperId == id
        val nextActiveId = when {
            remaining.isEmpty() -> ""
            wasActive || current.portalConfig.activeWallpaperId.isBlank() -> remaining.first().id
            else -> current.portalConfig.activeWallpaperId
        }
        val nextWp = if (remaining.isEmpty() && current.portalConfig.wallpaper == "custom") {
            "none"
        } else {
            current.portalConfig.wallpaper
        }
        save(
            current.copy(
                wallpaperConfigured = remaining.isNotEmpty(),
                wallpaperAlbum = remaining,
                portalConfig = current.portalConfig.copy(
                    wallpaper = nextWp,
                    activeWallpaperId = nextActiveId,
                    wallpaperVersion = System.currentTimeMillis()
                )
            )
        )
    }

    private fun decodeWithImageDecoder(source: ImageDecoder.Source, maxDim: Int): Bitmap {
        return ImageDecoder.decodeBitmap(source) { decoder, info, _ ->
            decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            decoder.isMutableRequired = false
            val srcW = info.size.width
            val srcH = info.size.height
            val longEdge = max(srcW, srcH)
            if (longEdge > maxDim && srcW > 0 && srcH > 0) {
                val scale = maxDim.toFloat() / longEdge.toFloat()
                val dstW = (srcW * scale).roundToInt().coerceAtLeast(1)
                val dstH = (srcH * scale).roundToInt().coerceAtLeast(1)
                decoder.setTargetSize(dstW, dstH)
            }
        }
    }

    private fun decodeFileWithBitmapFactory(file: File, maxDim: Int): Bitmap {
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(file.absolutePath, bounds)
        if (bounds.outWidth <= 0 || bounds.outHeight <= 0) {
            throw IllegalArgumentException("无法识别的图片格式")
        }
        var sample = 1
        val rawLong = max(bounds.outWidth, bounds.outHeight)
        while (rawLong / sample > maxDim * 2) {
            sample *= 2
        }
        val opts = BitmapFactory.Options().apply {
            inSampleSize = sample
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        return BitmapFactory.decodeFile(file.absolutePath, opts)
            ?: throw IllegalArgumentException("图片解码失败")
    }

    private fun decodeWallpaperBitmap(uri: Uri, maxDim: Int): Bitmap {
        val resolver = context.contentResolver

        // Tier 1: 直接由系统 ImageDecoder 解码 URI（零临时文件，原生支持 HEIC/AVIF/ProXDR/EXIF 旋转）
        val directResult = runCatching {
            decodeWithImageDecoder(ImageDecoder.createSource(resolver, uri), maxDim)
        }
        if (directResult.isSuccess) return directResult.getOrThrow()

        // Tier 2: 单次读取流并落盘到本地缓存，兼容非 seekable / 一次性相册虚拟流
        val rawTmp = File(context.cacheDir, "wallpaper_raw_${System.currentTimeMillis()}.tmp")
        try {
            val stream = runCatching { resolver.openInputStream(uri) }.getOrNull()
                ?: runCatching { resolver.openAssetFileDescriptor(uri, "r")?.createInputStream() }.getOrNull()
                ?: throw IllegalArgumentException(
                    "无法读取相册图片（${directResult.exceptionOrNull()?.message ?: "无读取权限"}）"
                )

            val maxRawBytes = 60L * 1024L * 1024L
            stream.use { input ->
                rawTmp.outputStream().use { out ->
                    val buf = ByteArray(16_384)
                    var total = 0L
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        total += n
                        if (total > maxRawBytes) {
                            throw IllegalArgumentException("所选图片体积超过 60MB 上限")
                        }
                        out.write(buf, 0, n)
                    }
                }
            }
            if (!rawTmp.exists() || rawTmp.length() == 0L) {
                throw IllegalArgumentException("所选图片内容为空，请确认云端原图已下载到本地")
            }

            return runCatching {
                decodeWithImageDecoder(ImageDecoder.createSource(rawTmp), maxDim)
            }.getOrElse {
                decodeFileWithBitmapFactory(rawTmp, maxDim)
            }
        } finally {
            runCatching { if (rawTmp.exists()) rawTmp.delete() }
        }
    }

    fun clearWallpaper() {
        if (wallpaperFile.exists()) wallpaperFile.delete()
        runCatching {
            wallpapersDir.listFiles()?.forEach { it.delete() }
        }
        val current = load()
        val nextWp = if (current.portalConfig.wallpaper == "custom") "none" else current.portalConfig.wallpaper
        save(
            current.copy(
                wallpaperConfigured = false,
                wallpaperAlbum = emptyList(),
                portalConfig = current.portalConfig.copy(
                    wallpaper = nextWp,
                    activeWallpaperId = "",
                    wallpaperVersion = 0L
                )
            )
        )
    }
}
