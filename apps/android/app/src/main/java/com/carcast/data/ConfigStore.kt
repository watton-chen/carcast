package com.carcast.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.ImageDecoder
import android.graphics.Rect
import android.graphics.drawable.AnimatedImageDrawable
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import com.carcast.model.AppPreferences
import com.carcast.model.PortalConfig
import com.carcast.model.WallpaperItem
import com.carcast.security.SecurityGuard
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.io.File
import java.io.OutputStream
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

    val pluginStore: PluginStore by lazy { PluginStore(context.filesDir) }

    val interactiveWallpaperDir: File
        get() = File(context.filesDir, "interactive_wallpaper").apply { mkdirs() }

    val customCarModelFile: File
        get() = File(context.filesDir, "car_model.glb")

    val wallpaperFile: File
        get() = File(context.filesDir, "wallpaper.jpg")

    val wallpapersDir: File
        get() = File(context.filesDir, "wallpapers").apply { mkdirs() }

    private val supportedWallpaperExts = listOf("webp", "jpg", "mp4", "webm", "mov", "gif")

    fun wallpaperFileFor(id: String): File? {
        if (!Regex("^[a-zA-Z0-9_-]{1,40}$").matches(id)) return null
        for (ext in supportedWallpaperExts) {
            val candidate = File(wallpapersDir, "$id.$ext")
            if (candidate.exists() && candidate.isFile) return candidate
        }
        return File(wallpapersDir, "$id.jpg")
    }

    fun wallpaperFileFor(item: WallpaperItem): File? {
        if (!Regex("^[a-zA-Z0-9_-]{1,40}$").matches(item.id)) return null
        val safeExt = item.ext.lowercase().takeIf { it in supportedWallpaperExts } ?: "jpg"
        val exact = File(wallpapersDir, "${item.id}.$safeExt")
        if (exact.exists() && exact.isFile) return exact
        return wallpaperFileFor(item.id)
    }

    fun wallpaperThumbFileFor(id: String): File? {
        if (!Regex("^[a-zA-Z0-9_-]{1,40}$").matches(id)) return null
        val webpThumb = File(wallpapersDir, "${id}_thumb.webp")
        if (webpThumb.exists() && webpThumb.isFile) return webpThumb
        val jpgThumb = File(wallpapersDir, "${id}_thumb.jpg")
        if (jpgThumb.exists() && jpgThumb.isFile) return jpgThumb
        return wallpaperFileFor(id)
    }

    fun existingWallpaperAlbum(prefs: AppPreferences = load()): List<WallpaperItem> {
        return prefs.wallpaperAlbum.filter { item ->
            wallpaperFileFor(item)?.let { it.exists() && it.isFile } == true
        }
    }

    fun resolveActiveWallpaperFile(prefs: AppPreferences = load()): File? {
        val activeId = prefs.portalConfig.activeWallpaperId.trim()
        if (activeId.isNotEmpty()) {
            val matchedItem = prefs.wallpaperAlbum.firstOrNull { it.id == activeId }
            val matchedFile = if (matchedItem != null) wallpaperFileFor(matchedItem) else wallpaperFileFor(activeId)
            matchedFile?.takeIf { it.exists() && it.isFile }?.let { return it }
        }
        prefs.wallpaperAlbum.firstNotNullOfOrNull { item ->
            wallpaperFileFor(item)?.takeIf { it.exists() && it.isFile }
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
        // 自动清理旧版默认预装的「B站极速版」与未配置时的空「自定义站点」占位卡片，保持原生纯净桌面
        val cleanedWidgets = loaded.portalConfig.widgets.filterNot { w ->
            val isLegacyBili = w.id == "bili" && w.type == "link" &&
                (w.url == "https://m.bilibili.com" || w.url == "https://m.bilibili.com/")
            val isEmptyLegacyCustom = !loaded.customSiteConfigured && w.id == "custom" && w.type == "custom"
            isLegacyBili || isEmptyLegacyCustom
        }
        if (cleanedWidgets.size != loaded.portalConfig.widgets.size) {
            loaded = loaded.copy(portalConfig = loaded.portalConfig.copy(widgets = cleanedWidgets))
            dirty = true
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
     * 导入本地单文件 HTML 或 ZIP 可交互壁纸包到 interactive_wallpaper 目录（含 Zip Slip 与 30MB 体积安全上限）。
     */
    fun importInteractiveWallpaperUri(uri: Uri, fileName: String): Boolean {
        val targetDir = interactiveWallpaperDir
        targetDir.deleteRecursively()
        targetDir.mkdirs()

        val maxTotalBytes = 30L * 1024L * 1024L
        val maxEntries = 400
        val resolver = context.contentResolver
        if (fileName.lowercase().endsWith(".zip")) {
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
                                        throw SecurityException("ZIP 解压体积超过安全上限（30MB）")
                                    }
                                    out.write(buf, 0, n)
                                }
                            }
                        }
                        zis.closeEntry()
                        entry = zis.nextEntry
                    }
                }
            } ?: throw IllegalStateException("无法读取所选 ZIP 文件")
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
                        if (totalBytes > 15L * 1024L * 1024L) {
                            throw SecurityException("单个 HTML 壁纸超过 15MB 安全上限")
                        }
                        out.write(buf, 0, n)
                    }
                }
            } ?: throw IllegalStateException("无法读取所选 HTML 文件")
        }
        val current = load()
        val ver = System.currentTimeMillis()
        save(
            current.copy(
                interactiveHtmlConfigured = true,
                interactiveHtmlName = fileName,
                interactiveHtmlVersion = ver,
                portalConfig = current.portalConfig.copy(
                    interactiveOverlay = "html",
                    wallpaperVersion = ver
                )
            )
        )
        return true
    }

    fun clearInteractiveWallpaper() {
        interactiveWallpaperDir.deleteRecursively()
        interactiveWallpaperDir.mkdirs()
        val current = load()
        save(
            current.copy(
                interactiveHtmlConfigured = false,
                interactiveHtmlName = "",
                interactiveHtmlVersion = System.currentTimeMillis()
            )
        )
    }

    /**
     * 导入自定义 3D 极越车模 (.glb)，限制 40MB 安全上限并自动激活 3D 车模叠加层。
     */
    fun importCustomCarModelUri(uri: Uri, fileName: String): Boolean {
        val outFile = customCarModelFile
        val tmpFile = File(context.filesDir, "car_model.glb.tmp")
        val maxBytes = 40L * 1024L * 1024L
        context.contentResolver.openInputStream(uri)?.use { input ->
            tmpFile.outputStream().use { out ->
                val buf = ByteArray(16_384)
                var total = 0L
                while (true) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    total += n
                    if (total > maxBytes) {
                        tmpFile.delete()
                        throw SecurityException("3D 车模文件超过 40MB 安全上限")
                    }
                    out.write(buf, 0, n)
                }
            }
        } ?: throw IllegalStateException("无法读取所选 GLB 模型文件")
        if (outFile.exists()) outFile.delete()
        tmpFile.renameTo(outFile)
        val current = load()
        val ver = System.currentTimeMillis()
        save(
            current.copy(
                customCarModelConfigured = true,
                customCarModelName = fileName,
                customCarModelVersion = ver,
                portalConfig = current.portalConfig.copy(
                    interactiveOverlay = "car",
                    wallpaperVersion = ver
                )
            )
        )
        return true
    }

    fun clearCustomCarModel() {
        if (customCarModelFile.exists()) customCarModelFile.delete()
        val current = load()
        save(
            current.copy(
                customCarModelConfigured = false,
                customCarModelName = "",
                customCarModelVersion = System.currentTimeMillis()
            )
        )
    }

    /**
     * 从手机相册单选或多选导入车机座舱壁纸图集（上限 30 个）：
     * - 支持静态照片（JPEG/PNG/WebP/HEIC/AVIF/10-bit ProXDR，统一转 ARGB_8888 ≤ 2032px JPEG）
     * - 支持视频壁纸（MP4/WebM/MOV，≤ 120MB，自动提取封面缩略图，车机硬件循环直放）
     * - 支持动态图片（GIF 完整保留动画帧，≤ 30MB）
     */
    fun importWallpaperUris(uris: List<Uri>, maxAlbumSize: Int = 30): Int {
        if (uris.isEmpty()) return 0
        val maxDim = 2032
        val addedItems = mutableListOf<WallpaperItem>()
        var firstErr: Throwable? = null
        val dir = wallpapersDir

        for (uri in uris) {
            val itemResult = runCatching {
                val id = "wp_${UUID.randomUUID().toString().replace("-", "").take(10)}"
                val mime = (context.contentResolver.getType(uri) ?: "").lowercase()
                val displayName = queryUriDisplayName(uri).lowercase()

                val isVideo = mime.startsWith("video/") ||
                    displayName.endsWith(".mp4") ||
                    displayName.endsWith(".webm") ||
                    displayName.endsWith(".mov") ||
                    displayName.endsWith(".m4v")
                val isGif = mime == "image/gif" || displayName.endsWith(".gif")
                val isWebp = mime == "image/webp" || displayName.endsWith(".webp")

                when {
                    isVideo -> importVideoWallpaper(uri, id, mime, displayName, dir)
                    isGif -> importGifWallpaper(uri, id, dir)
                    isWebp && isAnimatedWebpUri(uri) -> importAnimatedWebpWallpaper(uri, id, dir)
                    else -> importStaticImageWallpaper(uri, id, maxDim, dir)
                }
            }

            if (itemResult.isSuccess) {
                addedItems += itemResult.getOrThrow()
            } else if (firstErr == null) {
                firstErr = itemResult.exceptionOrNull()
            }
        }

        if (addedItems.isEmpty()) {
            throw firstErr ?: IllegalArgumentException("所选照片或视频均无法解码导入")
        }

        val version = System.currentTimeMillis()
        val current = load()
        val existing = existingWallpaperAlbum(current)
        val merged = existing + addedItems
        val overflowCount = (merged.size - maxAlbumSize).coerceAtLeast(0)
        if (overflowCount > 0) {
            merged.take(overflowCount).forEach { old ->
                deleteWallpaperFiles(old.id)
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

    private fun queryUriDisplayName(uri: Uri): String {
        return runCatching {
            context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                if (c.moveToFirst()) c.getString(0).orEmpty() else ""
            }.orEmpty()
        }.getOrDefault("")
    }

    private fun copyUriToFileAtomic(uri: Uri, targetFile: File, maxBytes: Long, typeLabel: String) {
        val resolver = context.contentResolver
        val stream = runCatching { resolver.openInputStream(uri) }.getOrNull()
            ?: runCatching { resolver.openAssetFileDescriptor(uri, "r")?.createInputStream() }.getOrNull()
            ?: throw IllegalArgumentException("无法读取所选$typeLabel（无读取权限）")
        val tmp = File(targetFile.parentFile, "${targetFile.name}.tmp")
        try {
            stream.use { input ->
                tmp.outputStream().use { out ->
                    val buf = ByteArray(32_768)
                    var total = 0L
                    while (true) {
                        val n = input.read(buf)
                        if (n <= 0) break
                        total += n
                        if (total > maxBytes) {
                            throw IllegalArgumentException("所选$typeLabel 超过 ${maxBytes / (1024 * 1024)}MB 大小上限")
                        }
                        out.write(buf, 0, n)
                    }
                    out.flush()
                }
            }
            if (!tmp.exists() || tmp.length() == 0L) {
                throw IllegalArgumentException("所选$typeLabel 内容为空，请确认已下载到本地")
            }
            if (targetFile.exists()) targetFile.delete()
            if (!tmp.renameTo(targetFile)) {
                tmp.copyTo(targetFile, overwrite = true)
                tmp.delete()
            }
        } finally {
            if (tmp.exists()) runCatching { tmp.delete() }
        }
    }

    @Suppress("DEPRECATION")
    private fun compressToWebp(bitmap: Bitmap, quality: Int, out: OutputStream): Boolean {
        val format = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Bitmap.CompressFormat.WEBP_LOSSY
        } else {
            Bitmap.CompressFormat.WEBP
        }
        return bitmap.compress(format, quality, out)
    }

    private fun isAnimatedWebpUri(uri: Uri): Boolean {
        return runCatching {
            val drawable = ImageDecoder.decodeDrawable(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, _, _ ->
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
                decoder.setTargetSampleSize(4)
            }
            drawable is AnimatedImageDrawable
        }.getOrDefault(false)
    }

    private fun writeThumbnailWebp(src: Bitmap, thumbFile: File, maxEdge: Int = 640) {
        val longEdge = max(src.width, src.height).coerceAtLeast(1)
        val scale = if (longEdge > maxEdge) maxEdge.toFloat() / longEdge.toFloat() else 1f
        val dstW = (src.width * scale).roundToInt().coerceAtLeast(1)
        val dstH = (src.height * scale).roundToInt().coerceAtLeast(1)
        val norm = Bitmap.createBitmap(dstW, dstH, Bitmap.Config.ARGB_8888)
        try {
            val canvas = Canvas(norm)
            canvas.drawColor(Color.rgb(8, 11, 18))
            canvas.drawBitmap(src, null, Rect(0, 0, dstW, dstH), null)
            thumbFile.outputStream().use { out ->
                compressToWebp(norm, 80, out)
                out.flush()
            }
        } finally {
            if (!norm.isRecycled) norm.recycle()
        }
    }

    private fun importVideoWallpaper(
        uri: Uri,
        id: String,
        mime: String,
        displayName: String,
        dir: File
    ): WallpaperItem {
        val ext = when {
            mime.contains("webm") || displayName.endsWith(".webm") -> "webm"
            mime.contains("quicktime") || displayName.endsWith(".mov") -> "mov"
            else -> "mp4"
        }
        val normalizedMime = when (ext) {
            "webm" -> "video/webm"
            "mov" -> "video/quicktime"
            else -> "video/mp4"
        }
        val targetFile = File(dir, "$id.$ext")
        copyUriToFileAtomic(uri, targetFile, 120L * 1024L * 1024L, "视频壁纸")

        // 提取高清封面帧作为 WebP 缩略图与息屏相框模糊衬底
        val thumbFile = File(dir, "${id}_thumb.webp")
        runCatching {
            val retriever = MediaMetadataRetriever()
            try {
                retriever.setDataSource(targetFile.absolutePath)
                val frame = retriever.getFrameAtTime(500_000L, MediaMetadataRetriever.OPTION_CLOSEST_SYNC)
                    ?: retriever.getFrameAtTime(0L)
                if (frame != null) {
                    try {
                        writeThumbnailWebp(frame, thumbFile, 640)
                    } finally {
                        if (!frame.isRecycled) frame.recycle()
                    }
                }
            } finally {
                runCatching { retriever.release() }
            }
        }
        return WallpaperItem(
            id = id,
            addedAt = System.currentTimeMillis(),
            mediaType = "video",
            ext = ext,
            mimeType = normalizedMime
        )
    }

    private fun importGifWallpaper(uri: Uri, id: String, dir: File): WallpaperItem {
        val targetFile = File(dir, "$id.gif")
        copyUriToFileAtomic(uri, targetFile, 30L * 1024L * 1024L, "GIF 动态壁纸")
        // 生成 WebP 首帧缩略图供手机相册条与车机选择器秒开
        val thumbFile = File(dir, "${id}_thumb.webp")
        runCatching {
            val firstFrame = decodeWithImageDecoder(ImageDecoder.createSource(targetFile), 640)
            try {
                writeThumbnailWebp(firstFrame, thumbFile, 640)
            } finally {
                if (!firstFrame.isRecycled) firstFrame.recycle()
            }
        }
        return WallpaperItem(
            id = id,
            addedAt = System.currentTimeMillis(),
            mediaType = "gif",
            ext = "gif",
            mimeType = "image/gif"
        )
    }

    private fun importAnimatedWebpWallpaper(uri: Uri, id: String, dir: File): WallpaperItem {
        val targetFile = File(dir, "$id.webp")
        copyUriToFileAtomic(uri, targetFile, 30L * 1024L * 1024L, "动态 WebP 壁纸")
        val thumbFile = File(dir, "${id}_thumb.webp")
        runCatching {
            val firstFrame = decodeWithImageDecoder(ImageDecoder.createSource(targetFile), 640)
            try {
                writeThumbnailWebp(firstFrame, thumbFile, 640)
            } finally {
                if (!firstFrame.isRecycled) firstFrame.recycle()
            }
        }
        return WallpaperItem(
            id = id,
            addedAt = System.currentTimeMillis(),
            mediaType = "animated_webp",
            ext = "webp",
            mimeType = "image/webp"
        )
    }

    private fun importStaticImageWallpaper(uri: Uri, id: String, maxDim: Int, dir: File): WallpaperItem {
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

        val targetFile = File(dir, "$id.webp")
        val tmp = File(dir, "$id.webp.tmp")
        val thumbFile = File(dir, "${id}_thumb.webp")
        try {
            tmp.outputStream().use { out ->
                if (!compressToWebp(outBmp, 86, out)) {
                    throw IllegalStateException("壁纸 WebP 编码失败")
                }
                out.flush()
            }
            if (targetFile.exists()) targetFile.delete()
            if (!tmp.renameTo(targetFile)) {
                tmp.copyTo(targetFile, overwrite = true)
                tmp.delete()
            }
            // 同步生成 640px 高清 WebP 缩略图（~18KB），相册列表加载提速 5-10x
            runCatching { writeThumbnailWebp(outBmp, thumbFile, 640) }
        } finally {
            if (!outBmp.isRecycled) outBmp.recycle()
            if (tmp.exists()) runCatching { tmp.delete() }
        }
        return WallpaperItem(
            id = id,
            addedAt = System.currentTimeMillis(),
            mediaType = "image",
            ext = "webp",
            mimeType = "image/webp"
        )
    }

    private fun deleteWallpaperFiles(id: String) {
        if (!Regex("^[a-zA-Z0-9_-]{1,40}$").matches(id)) return
        for (ext in supportedWallpaperExts) {
            runCatching { File(wallpapersDir, "$id.$ext").delete() }
        }
        runCatching { File(wallpapersDir, "${id}_thumb.webp").delete() }
        runCatching { File(wallpapersDir, "${id}_thumb.jpg").delete() }
    }

    fun importWallpaperUri(uri: Uri): Long {
        importWallpaperUris(listOf(uri))
        return load().portalConfig.wallpaperVersion
    }

    fun removeWallpaper(id: String) {
        deleteWallpaperFiles(id)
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
