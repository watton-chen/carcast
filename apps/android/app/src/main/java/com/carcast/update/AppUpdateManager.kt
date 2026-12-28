package com.carcast.update

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.core.content.FileProvider
import com.carcast.BuildConfig
import com.carcast.util.LogBook
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import java.io.BufferedInputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

sealed interface UpdateUiState {
    data object Idle : UpdateUiState
    data object Checking : UpdateUiState
    data class UpToDate(val checkedAtMs: Long) : UpdateUiState
    data class Available(val manifest: AppUpdateManifest, val cachedReady: Boolean = false) : UpdateUiState
    data class Downloading(
        val manifest: AppUpdateManifest,
        val progress: Float,
        val downloadedBytes: Long,
        val totalBytes: Long,
        val speedBps: Long,
        val sourceIndex: Int,
        val sourceCount: Int
    ) : UpdateUiState
    data class Verifying(val manifest: AppUpdateManifest) : UpdateUiState
    data class ReadyToInstall(val manifest: AppUpdateManifest, val apkFile: File) : UpdateUiState
    data class Error(val message: String, val manifest: AppUpdateManifest? = null) : UpdateUiState
}

sealed interface InstallLaunchResult {
    data object Launched : InstallLaunchResult
    data object NeedsUnknownSourcesPermission : InstallLaunchResult
    data class Failed(val reason: String) : InstallLaunchResult
}

/**
 * 免应用商店应用内自更新管理器：
 * - 多源探测 update.json（支持自定义加速源 + 内置镜像 + GitHub Releases 直连）
 * - 流式原子下载 (.part -> SHA-256 强制验签 -> .apk) + 本地缓存复用 + 历史残包自动清理
 * - FileProvider + REQUEST_INSTALL_PACKAGES 安全拉起系统覆盖安装
 */
object AppUpdateManager {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    private val _state = MutableStateFlow<UpdateUiState>(UpdateUiState.Idle)
    val state: StateFlow<UpdateUiState> = _state.asStateFlow()

    @Volatile
    private var checkJob: Job? = null

    @Volatile
    private var downloadJob: Job? = null

    @Volatile
    private var pendingInstallAfterPermission: File? = null

    private fun updatesDir(context: Context): File =
        File(context.applicationContext.cacheDir, "updates").apply { mkdirs() }

    private fun apkFileFor(context: Context, versionCode: Int): File =
        File(updatesDir(context), "jycast-$versionCode.apk")

    fun cleanupStaleApks(context: Context) {
        scope.launch {
            runCatching {
                val dir = updatesDir(context)
                val files = dir.listFiles() ?: return@runCatching
                var removed = 0
                for (file in files) {
                    if (AppUpdatePolicy.isStaleApkFile(file.name, BuildConfig.VERSION_CODE)) {
                        if (file.delete()) removed++
                    }
                }
                if (removed > 0) {
                    LogBook.i("UPDATE", "Cleaned up $removed stale update file(s)")
                }
            }
        }
    }

    fun checkForUpdate(
        context: Context,
        manual: Boolean,
        ignoredVersionCode: Int,
        customMirror: String,
        onCheckedTimestamp: (Long) -> Unit = {}
    ) {
        val currentState = _state.value
        if (currentState is UpdateUiState.Downloading || currentState is UpdateUiState.Verifying) {
            return
        }
        checkJob?.cancel()
        val appCtx = context.applicationContext
        if (manual) {
            _state.value = UpdateUiState.Checking
        }

        checkJob = scope.launch {
            val urls = AppUpdatePolicy.buildManifestUrlChain(customMirror)
            var parsed: AppUpdateManifest? = null
            var lastErr = "无法连接更新服务"

            for (url in urls) {
                ensureActive()
                val res = fetchText(url, connectTimeoutMs = 6000, readTimeoutMs = 8000)
                if (res.isSuccess) {
                    val candidate = AppUpdatePolicy.parseManifestJson(res.getOrThrow())
                    if (candidate != null) {
                        parsed = candidate
                        LogBook.i("UPDATE", "Fetched manifest v${candidate.versionName} (Build ${candidate.versionCode}) from $url")
                        break
                    } else {
                        lastErr = "更新清单格式异常"
                    }
                } else {
                    lastErr = res.exceptionOrNull()?.message ?: "网络连接失败"
                }
            }

            val now = System.currentTimeMillis()
            if (parsed == null) {
                LogBook.w("UPDATE", "Check failed (manual=$manual): $lastErr")
                if (manual) {
                    _state.value = UpdateUiState.Error("检查更新失败，请确认网络畅通后重试")
                }
                return@launch
            }

            onCheckedTimestamp(now)
            val shouldOffer = AppUpdatePolicy.hasUpdate(
                currentVersionCode = BuildConfig.VERSION_CODE,
                manifest = parsed,
                ignoredVersionCode = ignoredVersionCode,
                manualCheck = manual
            )

            if (!shouldOffer) {
                if (manual || _state.value !is UpdateUiState.Available) {
                    _state.value = UpdateUiState.UpToDate(now)
                }
                return@launch
            }

            // 如果本地已有校验通过的缓存包，直接标记就绪，无需重复下载
            val cachedApk = apkFileFor(appCtx, parsed.versionCode)
            val expectedHash = parsed.android?.sha256.orEmpty()
            val cachedReady = cachedApk.exists() && cachedApk.isFile &&
                AppUpdatePolicy.verifySha256Hex(expectedHash, sha256OfFile(cachedApk))
            _state.value = if (cachedReady) {
                UpdateUiState.ReadyToInstall(parsed, cachedApk)
            } else {
                UpdateUiState.Available(parsed, cachedReady = false)
            }
        }
    }

    fun startDownload(
        context: Context,
        manifest: AppUpdateManifest,
        customMirror: String
    ) {
        val artifact = manifest.android ?: run {
            _state.value = UpdateUiState.Error("更新清单缺少安装包信息", manifest)
            return
        }
        val appCtx = context.applicationContext
        val targetApk = apkFileFor(appCtx, manifest.versionCode)

        // 先复用已验证的缓存包
        if (targetApk.exists() && targetApk.isFile) {
            downloadJob?.cancel()
            downloadJob = scope.launch {
                _state.value = UpdateUiState.Verifying(manifest)
                val existingHash = sha256OfFile(targetApk)
                if (AppUpdatePolicy.verifySha256Hex(artifact.sha256, existingHash)) {
                    LogBook.i("UPDATE", "Reusing verified cached APK ${targetApk.name}")
                    _state.value = UpdateUiState.ReadyToInstall(manifest, targetApk)
                    return@launch
                }
                targetApk.delete()
                executeDownloadLoop(appCtx, manifest, artifact, customMirror, targetApk)
            }
            return
        }

        downloadJob?.cancel()
        downloadJob = scope.launch {
            executeDownloadLoop(appCtx, manifest, artifact, customMirror, targetApk)
        }
    }

    private suspend fun executeDownloadLoop(
        appCtx: Context,
        manifest: AppUpdateManifest,
        artifact: AndroidUpdateArtifact,
        customMirror: String,
        targetApk: File
    ) {
        val urls = AppUpdatePolicy.buildApkUrlChain(manifest, customMirror)
        if (urls.isEmpty()) {
            _state.value = UpdateUiState.Error("未找到可用的安装包下载地址", manifest)
            return
        }

        val partFile = File(updatesDir(appCtx), "jycast-${manifest.versionCode}.apk.part")
        var lastError = "下载失败，请稍后重试"

        for ((idx, urlStr) in urls.withIndex()) {
            currentCoroutineContext().ensureActive()
            runCatching { if (partFile.exists()) partFile.delete() }
            _state.value = UpdateUiState.Downloading(
                manifest = manifest,
                progress = 0f,
                downloadedBytes = 0L,
                totalBytes = artifact.sizeBytes,
                speedBps = 0L,
                sourceIndex = idx + 1,
                sourceCount = urls.size
            )
            LogBook.i("UPDATE", "Downloading APK from source ${idx + 1}/${urls.size}: $urlStr")

            try {
                val actualSha256 = downloadAndHash(
                    urlStr = urlStr,
                    partFile = partFile,
                    expectedSize = artifact.sizeBytes,
                    onProgress = { downloaded, total, speed ->
                        val ratio = if (total > 0L) (downloaded.toFloat() / total.toFloat()).coerceIn(0f, 1f) else 0f
                        _state.value = UpdateUiState.Downloading(
                            manifest = manifest,
                            progress = ratio,
                            downloadedBytes = downloaded,
                            totalBytes = total,
                            speedBps = speed,
                            sourceIndex = idx + 1,
                            sourceCount = urls.size
                        )
                    }
                )
                currentCoroutineContext().ensureActive()
                _state.value = UpdateUiState.Verifying(manifest)
                if (!AppUpdatePolicy.verifySha256Hex(artifact.sha256, actualSha256)) {
                    LogBook.w("UPDATE", "SHA-256 mismatch from $urlStr (got=${actualSha256.take(12)}, expected=${artifact.sha256.take(12)})")
                    runCatching { partFile.delete() }
                    lastError = "安装包安全校验未通过，正在尝试备用通道"
                    continue
                }
                if (targetApk.exists()) targetApk.delete()
                if (!partFile.renameTo(targetApk)) {
                    partFile.copyTo(targetApk, overwrite = true)
                    partFile.delete()
                }
                LogBook.i("UPDATE", "APK verified & ready: ${targetApk.name} (${targetApk.length()} bytes)")
                _state.value = UpdateUiState.ReadyToInstall(manifest, targetApk)
                return
            } catch (ce: CancellationException) {
                runCatching { partFile.delete() }
                _state.value = UpdateUiState.Available(manifest)
                throw ce
            } catch (t: Throwable) {
                runCatching { partFile.delete() }
                lastError = t.message ?: "网络中断"
                LogBook.w("UPDATE", "Download failed from $urlStr: $lastError")
            }
        }

        _state.value = UpdateUiState.Error("下载失败（$lastError），可重试或改用浏览器下载", manifest)
    }

    fun cancelDownload() {
        val st = _state.value
        downloadJob?.cancel()
        downloadJob = null
        if (st is UpdateUiState.Downloading) {
            _state.value = UpdateUiState.Available(st.manifest)
        }
    }

    fun dismissUpdateToIdle() {
        pendingInstallAfterPermission = null
        val st = _state.value
        if (st is UpdateUiState.Available || st is UpdateUiState.Error || st is UpdateUiState.UpToDate) {
            _state.value = UpdateUiState.Idle
        }
    }

    fun installApk(context: Context, apkFile: File): InstallLaunchResult {
        if (!apkFile.exists() || !apkFile.isFile) {
            return InstallLaunchResult.Failed("安装包文件不存在，请重新下载")
        }
        if (!context.packageManager.canRequestPackageInstalls()) {
            pendingInstallAfterPermission = apkFile
            return InstallLaunchResult.NeedsUnknownSourcesPermission
        }
        pendingInstallAfterPermission = null
        return runCatching {
            val uri = FileProvider.getUriForFile(
                context,
                "${context.packageName}.update_provider",
                apkFile
            )
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
            context.startActivity(intent)
            LogBook.i("UPDATE", "Launched system package installer for ${apkFile.name}")
            InstallLaunchResult.Launched
        }.getOrElse { err ->
            LogBook.w("UPDATE", "Failed to launch installer: ${err.message}")
            InstallLaunchResult.Failed("无法打开系统安装器：${err.message}")
        }
    }

    fun consumePendingInstallAfterPermission(context: Context): InstallLaunchResult? {
        val pending = pendingInstallAfterPermission ?: return null
        if (!context.packageManager.canRequestPackageInstalls()) return null
        return installApk(context, pending)
    }

    fun buildUnknownSourcesIntent(context: Context): Intent =
        Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${context.packageName}")
        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

    private fun openFollowingRedirects(urlStr: String, connectTimeoutMs: Int, readTimeoutMs: Int): HttpURLConnection {
        var current = urlStr
        repeat(6) {
            val conn = (URL(current).openConnection() as HttpURLConnection).apply {
                instanceFollowRedirects = false
                connectTimeout = connectTimeoutMs
                readTimeout = readTimeoutMs
                requestMethod = "GET"
                setRequestProperty("User-Agent", "JYCast-Android/${BuildConfig.VERSION_NAME}")
                setRequestProperty("Accept", "*/*")
            }
            val code = conn.responseCode
            if (code in 300..399) {
                val loc = conn.getHeaderField("Location")
                conn.disconnect()
                if (loc.isNullOrBlank()) throw IllegalStateException("重定向缺少目标地址")
                current = URL(URL(current), loc).toString()
            } else {
                if (code !in 200..299) {
                    conn.disconnect()
                    throw IllegalStateException("HTTP $code")
                }
                return conn
            }
        }
        throw IllegalStateException("重定向次数过多")
    }

    private fun fetchText(urlStr: String, connectTimeoutMs: Int, readTimeoutMs: Int): Result<String> {
        return runCatching {
            val conn = openFollowingRedirects(urlStr, connectTimeoutMs, readTimeoutMs)
            try {
                conn.inputStream.bufferedReader(Charsets.UTF_8).use { it.readText() }
            } finally {
                conn.disconnect()
            }
        }
    }

    private suspend fun downloadAndHash(
        urlStr: String,
        partFile: File,
        expectedSize: Long,
        onProgress: (downloaded: Long, total: Long, speedBps: Long) -> Unit
    ): String {
        val conn = openFollowingRedirects(urlStr, connectTimeoutMs = 10_000, readTimeoutMs = 20_000)
        try {
            val contentLength = conn.contentLengthLong
            val total = if (contentLength > 0L) contentLength else expectedSize
            val digest = MessageDigest.getInstance("SHA-256")
            val buf = ByteArray(16 * 1024)
            var downloaded = 0L
            var lastTickMs = System.currentTimeMillis()
            var lastTickBytes = 0L

            BufferedInputStream(conn.inputStream).use { input ->
                FileOutputStream(partFile).use { output ->
                    while (true) {
                        kotlinx.coroutines.currentCoroutineContext().ensureActive()
                        val read = input.read(buf)
                        if (read <= 0) break
                        output.write(buf, 0, read)
                        digest.update(buf, 0, read)
                        downloaded += read

                        val now = System.currentTimeMillis()
                        val elapsed = now - lastTickMs
                        if (elapsed >= 200L) {
                            val speed = ((downloaded - lastTickBytes) * 1000L) / elapsed.coerceAtLeast(1L)
                            onProgress(downloaded, total, speed)
                            lastTickMs = now
                            lastTickBytes = downloaded
                        }
                    }
                    output.flush()
                }
            }
            onProgress(downloaded, total.coerceAtLeast(downloaded), 0L)
            return digest.digest().joinToString("") { "%02x".format(it) }
        } finally {
            conn.disconnect()
        }
    }

    private fun sha256OfFile(file: File): String {
        return runCatching {
            val digest = MessageDigest.getInstance("SHA-256")
            val buf = ByteArray(16 * 1024)
            FileInputStream(file).use { input ->
                while (true) {
                    val read = input.read(buf)
                    if (read <= 0) break
                    digest.update(buf, 0, read)
                }
            }
            digest.digest().joinToString("") { "%02x".format(it) }
        }.getOrDefault("")
    }
}
