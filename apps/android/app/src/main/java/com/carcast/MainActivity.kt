package com.carcast

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.DialogProperties
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.documentfile.provider.DocumentFile
import com.carcast.control.CarCastAccessibilityService
import com.carcast.data.ConfigStore
import com.carcast.model.AppPreferences
import com.carcast.model.MediaRootConfig
import com.carcast.model.PortalWidget
import com.carcast.model.WallpaperItem
import com.carcast.server.CarCastServerService
import com.carcast.security.AppMeta
import com.carcast.security.LegalDocs
import com.carcast.security.SecurityGuard
import com.carcast.shell.BuiltInAdbEngine
import com.carcast.shell.BuiltInWirelessEngineDialog
import com.carcast.shizuku.ShizukuManager
import com.carcast.shizuku.ShizukuStatus
import com.carcast.ui.LuminousCircleIconButton
import com.carcast.ui.LuminousControlTile
import com.carcast.ui.LuminousFloatingNavBar
import com.carcast.ui.LuminousFluidBanner
import com.carcast.ui.LuminousFoldableNavRail
import com.carcast.ui.LuminousLightFieldCanvas
import com.carcast.ui.LuminousListRow
import com.carcast.ui.LuminousSwitchRow
import com.carcast.ui.JiyueColors
import com.carcast.ui.JiyueGlyph
import com.carcast.ui.JiyueLineIcon
import com.carcast.ui.JiyueLogoBadge
import com.carcast.ui.JiyueSurfaceCard
import com.carcast.ui.JiyueTipBox
import com.carcast.ui.LocalLuminousPalette
import com.carcast.ui.buildLuminousMaterialScheme
import com.carcast.ui.rememberAnimatedLuminousPalette
import com.carcast.ui.rememberJyHaptics
import com.carcast.util.LogBook
import com.carcast.util.MdnsResponder
import com.carcast.util.NetworkUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID

class MainActivity : ComponentActivity() {
    companion object {
        val resumeTick = MutableStateFlow(0)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ShizukuManager.init(this)
        setContent {
            CarCastAppRoot()
        }
    }

    override fun onResume() {
        super.onResume()
        resumeTick.value += 1
        ShizukuManager.refreshStatus()
    }
}

@Composable
private fun CarCastAppRoot() {
    val ctx = LocalContext.current
    val store = remember { ConfigStore(ctx) }
    var prefs by remember { mutableStateOf(store.load()) }

    val systemDark = isSystemInDarkTheme()
    val isAmoled = prefs.appTheme == "amoled"
    val isDark = when (prefs.appTheme) {
        "light" -> false
        "system" -> systemDark
        else -> true // "dark" | "amoled"
    }
    val palette = rememberAnimatedLuminousPalette(isDark = isDark, isAmoled = isAmoled)

    SideEffect {
        val window = (ctx as? Activity)?.window ?: return@SideEffect
        @Suppress("DEPRECATION")
        window.statusBarColor = Color.Transparent.toArgb()
        @Suppress("DEPRECATION")
        window.navigationBarColor = Color.Transparent.toArgb()
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = !isDark
        controller.isAppearanceLightNavigationBars = !isDark
    }

    CompositionLocalProvider(LocalLuminousPalette provides palette) {
        MaterialTheme(colorScheme = buildLuminousMaterialScheme(palette)) {
            Box(modifier = Modifier.fillMaxSize()) {
                // 与车机 Web 座舱 1:1 对应的光场弥散背景画布
                LuminousLightFieldCanvas(palette = palette)
                CarCastMainScreen(
                    prefs = prefs,
                    isDark = isDark,
                    store = store,
                    onPrefsChanged = { prefs = it }
                )
            }
        }
    }
}

@Composable
private fun CarCastMainScreen(
    prefs: AppPreferences,
    isDark: Boolean,
    store: ConfigStore,
    onPrefsChanged: (AppPreferences) -> Unit
) {
    val ctx = LocalContext.current
    val haptics = rememberJyHaptics()
    var ips by remember { mutableStateOf(NetworkUtils.localIPv4Addresses()) }
    val pagerState = rememberPagerState(initialPage = 0, pageCount = { 3 })
    val pagerScope = rememberCoroutineScope()
    var lastSettledTab by remember { mutableIntStateOf(0) }
    var programmaticTabTarget by remember { mutableIntStateOf(-1) }

    fun selectTab(target: Int) {
        val clamped = target.coerceIn(0, 2)
        if (clamped == pagerState.currentPage && pagerState.currentPageOffsetFraction == 0f) return
        programmaticTabTarget = clamped
        pagerScope.launch {
            pagerState.animateScrollToPage(clamped)
        }
    }

    LaunchedEffect(pagerState.settledPage) {
        val settled = pagerState.settledPage
        if (settled != lastSettledTab) {
            val fromTap = (settled == programmaticTabTarget)
            lastSettledTab = settled
            programmaticTabTarget = -1
            if (!fromTap) {
                haptics.tick()
            }
        }
    }

    val running by CarCastServerService.running.collectAsState()
    val serviceIps by CarCastServerService.localIps.collectAsState()
    val casting by CarCastServerService.casting.collectAsState()
    LaunchedEffect(serviceIps) {
        if (serviceIps.isNotEmpty()) {
            ips = serviceIps
        }
    }
    val virtualMode by CarCastServerService.virtualMode.collectAsState()
    val syntheticMode by CarCastServerService.syntheticMode.collectAsState()
    val detectedCarViewport by CarCastServerService.detectedCarViewport.collectAsState()
    val virtualDisplayId by CarCastServerService.virtualDisplayId.collectAsState()

    // 投屏期智能防息屏租约：服务/投屏活跃且开关开启时保持窗口常亮，退出或断开立即自动释放
    SideEffect {
        val win = (ctx as? Activity)?.window ?: return@SideEffect
        if (prefs.keepScreenOn && (running || casting)) {
            win.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        } else {
            win.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        }
    }
    val clientCount by CarCastServerService.clientCount.collectAsState()
    val lastError by CarCastServerService.lastError.collectAsState()
    val shizukuStatus by ShizukuManager.status.collectAsState()
    val physicalScreenOff by ShizukuManager.physicalScreenOff.collectAsState()
    val resumeTick by MainActivity.resumeTick.collectAsState()
    val effectiveShizukuReady = shizukuStatus == ShizukuStatus.READY
    var permRefreshKey by remember { mutableIntStateOf(0) }
    val audioPermGranted = remember(resumeTick, permRefreshKey) {
        ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
    }
    val accessibilityReady = remember(resumeTick, permRefreshKey) {
        CarCastAccessibilityService.isEnabled()
    }
    val overlayPermGranted = remember(resumeTick, permRefreshKey) {
        Settings.canDrawOverlays(ctx)
    }

    val serviceAudioRoute by CarCastServerService.audioRoute.collectAsState()
    val audioEnabled = (if (running) serviceAudioRoute else prefs.castAudioRoute) == "car"
    LaunchedEffect(serviceAudioRoute, running) {
        if (running && prefs.castAudioRoute != serviceAudioRoute) {
            onPrefsChanged(prefs.copy(castAudioRoute = serviceAudioRoute))
        }
    }
    var targetHeight by remember { mutableIntStateOf(800) }
    var targetFps by remember { mutableIntStateOf(60) }
    var controlEnabled by remember { mutableStateOf(true) }
    var virtualPreset by remember { mutableIntStateOf(0) }
    var virtualDpi by remember { mutableIntStateOf(200) }
    var pendingCastAfterPerm by remember { mutableStateOf(false) }
    var activeLegalDoc by remember { mutableStateOf<Pair<String, String>?>(null) }
    var showTutorial by remember { mutableStateOf(false) }
    var showWirelessEngineDialog by remember { mutableStateOf(false) }

    val needsPrivacyConsent = !prefs.privacyAccepted || prefs.privacyPolicyVersion != AppMeta.POLICY_VERSION

    fun saveAndNotify(updated: AppPreferences) {
        onPrefsChanged(updated)
        store.save(updated)
        if (running) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_RELOAD_CONFIG
            })
        }
    }

    val systemDarkInScreen = isSystemInDarkTheme()
    fun cycleAppTheme() {
        val next = when (prefs.appTheme) {
            "frost" -> "light"
            "light" -> "dark"
            "dark" -> "amoled"
            "amoled" -> "system"
            else -> "frost"
        }
        val tip = when (next) {
            "frost" -> "已切换：雾影琉璃·高透毛玻璃（已同步车机）"
            "light" -> "已切换：冰透凝霜（已同步车机）"
            "dark" -> "已切换：曜夜光场（已同步车机）"
            "amoled" -> "已切换：纯黑 LTPO 护屏（已同步车机）"
            else -> "已切换：跟随系统深浅色"
        }
        val nextPortalTheme = when (next) {
            "frost" -> "frost"
            "light" -> "light"
            "amoled" -> "amoled"
            "dark" -> "dark"
            else -> if (systemDarkInScreen) "dark" else "light"
        }
        saveAndNotify(
            prefs.copy(
                appTheme = next,
                portalConfig = prefs.portalConfig.copy(theme = nextPortalTheme)
            )
        )
        Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
    }

    val projectionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { res ->
        if (res.resultCode == Activity.RESULT_OK && res.data != null) {
            val intent = Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_START_CAST
                putExtra(CarCastServerService.EXTRA_RESULT_CODE, res.resultCode)
                putExtra(CarCastServerService.EXTRA_DATA_INTENT, res.data)
                putExtra(CarCastServerService.EXTRA_HEIGHT, targetHeight)
                putExtra(CarCastServerService.EXTRA_FPS, targetFps)
                putExtra(CarCastServerService.EXTRA_AUDIO, audioEnabled)
                putExtra(CarCastServerService.EXTRA_CONTROL, controlEnabled)
            }
            ContextCompat.startForegroundService(ctx, intent)
        }
    }

    fun openAppDetailsSettings(tip: String) {
        runCatching {
            val intent = Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", ctx.packageName, null)
            )
            ctx.startActivity(intent)
            Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
        }.onFailure {
            Toast.makeText(ctx, "无法打开系统应用设置：${it.message}", Toast.LENGTH_SHORT).show()
        }
    }

    fun openOverlayPermissionSettings() {
        runCatching {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:${ctx.packageName}")
            )
            ctx.startActivity(intent)
        }.onFailure {
            openAppDetailsSettings("请在系统应用权限中开启「悬浮窗 / 后台弹出界面」")
        }
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) { results ->
        permRefreshKey += 1
        if (pendingCastAfterPerm) {
            pendingCastAfterPerm = false
            runCatching {
                val mp = ctx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                projectionLauncher.launch(mp.createScreenCaptureIntent())
            }.onFailure {
                Toast.makeText(ctx, "请求录屏失败：${it.message}", Toast.LENGTH_LONG).show()
            }
        } else if (results.containsKey(Manifest.permission.RECORD_AUDIO)) {
            if (results[Manifest.permission.RECORD_AUDIO] == true) {
                Toast.makeText(ctx, "已授予系统音频内录权限", Toast.LENGTH_SHORT).show()
            } else {
                openAppDetailsSettings("请在系统权限设置中开启录音/音频权限以启用内录")
            }
        }
    }

    val mediaDirLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocumentTree()
    ) { uri: Uri? ->
        if (uri != null) {
            ctx.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            val name = DocumentFile.fromTreeUri(ctx, uri)?.name ?: "本地媒体"
            val root = MediaRootConfig(UUID.randomUUID().toString().take(8), name, uri.toString())
            saveAndNotify(prefs.copy(mediaRoots = prefs.mediaRoots + root))
            Toast.makeText(ctx, "已添加影音目录：$name", Toast.LENGTH_SHORT).show()
        }
    }

    val customSiteLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            val fileName = queryDisplayName(ctx, uri) ?: "index.html"
            runCatching { store.importCustomSiteUri(uri, fileName) }
                .onSuccess {
                    onPrefsChanged(store.load())
                    if (running) {
                        ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                            action = CarCastServerService.ACTION_RELOAD_CONFIG
                        })
                    }
                    Toast.makeText(ctx, "已导入自定义站点：$fileName", Toast.LENGTH_SHORT).show()
                }
                .onFailure {
                    Toast.makeText(ctx, "导入失败：${it.message}", Toast.LENGTH_LONG).show()
                }
        }
    }

    val ioScope = rememberCoroutineScope()

    fun importWallpapersAsync(uris: List<Uri>) {
        if (uris.isEmpty()) return
        val msg = if (uris.size == 1) "正在处理并同步照片/视频壁纸..." else "正在处理并同步 ${uris.size} 个壁纸素材..."
        Toast.makeText(ctx, msg, Toast.LENGTH_SHORT).show()
        ioScope.launch {
            val result = withContext(Dispatchers.IO) {
                runCatching { store.importWallpaperUris(uris) }
            }
            result.onSuccess { count ->
                onPrefsChanged(store.load())
                if (running) {
                    ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                        action = CarCastServerService.ACTION_RELOAD_CONFIG
                    })
                }
                Toast.makeText(ctx, "已添加 $count 个壁纸素材到图集并同步车机", Toast.LENGTH_SHORT).show()
            }.onFailure { err ->
                Toast.makeText(ctx, "导入壁纸失败：${err.message ?: err.javaClass.simpleName}", Toast.LENGTH_LONG).show()
            }
        }
    }

    val interactiveHtmlLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            val fileName = queryDisplayName(ctx, uri) ?: "index.html"
            ioScope.launch {
                val res = withContext(Dispatchers.IO) {
                    runCatching { store.importInteractiveWallpaperUri(uri, fileName) }
                }
                res.onSuccess {
                    onPrefsChanged(store.load())
                    if (running) {
                        ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                            action = CarCastServerService.ACTION_RELOAD_CONFIG
                        })
                    }
                    Toast.makeText(ctx, "已导入可交互 HTML 壁纸：$fileName", Toast.LENGTH_SHORT).show()
                }.onFailure { err ->
                    Toast.makeText(ctx, "导入交互壁纸失败：${err.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    val customCarModelLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri: Uri? ->
        if (uri != null) {
            val fileName = queryDisplayName(ctx, uri) ?: "jiyue.glb"
            ioScope.launch {
                val res = withContext(Dispatchers.IO) {
                    runCatching { store.importCustomCarModelUri(uri, fileName) }
                }
                res.onSuccess {
                    onPrefsChanged(store.load())
                    if (running) {
                        ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                            action = CarCastServerService.ACTION_RELOAD_CONFIG
                        })
                    }
                    Toast.makeText(ctx, "已导入自定义 3D 车模：$fileName", Toast.LENGTH_SHORT).show()
                }.onFailure { err ->
                    Toast.makeText(ctx, "导入 3D 车模失败：${err.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    val wallpaperPickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.PickMultipleVisualMedia(30)
    ) { uris: List<Uri> ->
        if (uris.isNotEmpty()) importWallpapersAsync(uris)
    }

    val wallpaperFallbackLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenMultipleDocuments()
    ) { uris: List<Uri> ->
        if (uris.isNotEmpty()) importWallpapersAsync(uris)
    }

    fun handleShizukuAction() {
        ShizukuManager.init(ctx)
        showWirelessEngineDialog = true
    }

    fun sendPhotoFrameCommand(frameAct: String) {
        if (!running) {
            Toast.makeText(ctx, "请先在「连接」页启动车机服务", Toast.LENGTH_SHORT).show()
        } else {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_PHOTO_FRAME_CMD
                putExtra(CarCastServerService.EXTRA_PHOTO_FRAME_ACTION, frameAct)
            })
            val tip = when (frameAct) {
                "enter" -> "已指令车机进入息屏相框"
                "next" -> "已切换车机相框下一张"
                else -> "已指令车机退出息屏相框"
            }
            Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
        }
    }

    fun togglePhysicalScreenPower() {
        if (!effectiveShizukuReady) {
            showWirelessEngineDialog = true
            Toast.makeText(ctx, "请先激活内置 UID 2000 无线调试引擎", Toast.LENGTH_SHORT).show()
            return
        }
        val nextOn = physicalScreenOff
        val ok = ShizukuManager.setPhysicalScreenPower(nextOn)
        if (ok) {
            if (running) {
                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                    action = CarCastServerService.ACTION_RELOAD_CONFIG
                })
            }
            Toast.makeText(
                ctx,
                if (nextOn) "已唤醒手机物理屏幕" else "已物理熄屏（投屏与反控继续运行，按电源键可唤醒）",
                Toast.LENGTH_SHORT
            ).show()
        } else {
            Toast.makeText(ctx, "当前系统版本不支持物理熄屏控制", Toast.LENGTH_SHORT).show()
        }
    }

    fun copyToClipboard(text: String, tip: String) {
        val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("JYCast", text))
        Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
    }

    fun toggleServer() {
        if (running) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_STOP_SERVER
            })
            Toast.makeText(ctx, "已停止车机互联服务", Toast.LENGTH_SHORT).show()
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) {
            permissionLauncher.launch(arrayOf(Manifest.permission.POST_NOTIFICATIONS))
        }
        ContextCompat.startForegroundService(
            ctx,
            Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_START_SERVER
            }
        )
    }

    fun toggleVirtualCast() {
        if (casting && virtualMode) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_STOP_CAST
            })
        } else if (shizukuStatus != ShizukuStatus.READY) {
            showWirelessEngineDialog = true
            Toast.makeText(ctx, "请先通过内置无线调试引擎一键激活 UID 2000 副屏服务", Toast.LENGTH_SHORT).show()
        } else {
            val (vw, vh) = when (virtualPreset) {
                0 -> 1600 to 800
                1 -> 1600 to 800
                2 -> 1920 to 960
                3 -> 1280 to 720
                else -> 1920 to 1080
            }
            val intent = Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_START_VIRTUAL_CAST
                putExtra(CarCastServerService.EXTRA_WIDTH, vw)
                putExtra(CarCastServerService.EXTRA_HEIGHT, vh)
                putExtra(CarCastServerService.EXTRA_DPI, virtualDpi)
                putExtra(CarCastServerService.EXTRA_FPS, targetFps)
                putExtra(CarCastServerService.EXTRA_CONTROL, controlEnabled)
                putExtra(CarCastServerService.EXTRA_AUTO_VIEWPORT, virtualPreset == 0)
            }
            ContextCompat.startForegroundService(ctx, intent)
        }
    }

    fun toggleMirrorCast() {
        if (casting && !virtualMode) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_STOP_CAST
            })
        } else {
            val missingPerms = mutableListOf<String>()
            if (audioEnabled && ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                missingPerms += Manifest.permission.RECORD_AUDIO
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                missingPerms += Manifest.permission.POST_NOTIFICATIONS
            }
            if (missingPerms.isNotEmpty()) {
                pendingCastAfterPerm = true
                permissionLauncher.launch(missingPerms.toTypedArray())
            } else {
                runCatching {
                    val mp = ctx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                    projectionLauncher.launch(mp.createScreenCaptureIntent())
                }.onFailure {
                    Toast.makeText(ctx, "请求录屏失败：${it.message}", Toast.LENGTH_LONG).show()
                }
            }
        }
    }

    val config = LocalConfiguration.current
    val isExpanded = config.screenWidthDp >= 600
    val isCompactCover = config.screenWidthDp < 370
    val hPad = if (isCompactCover) 14.dp else 18.dp

    Scaffold(
        containerColor = Color.Transparent,
        bottomBar = {
            if (!isExpanded) {
                LuminousFloatingNavBar(
                    currentTab = pagerState.targetPage,
                    currentTabPosition = pagerState.currentPage + pagerState.currentPageOffsetFraction,
                    isDragging = pagerState.isScrollInProgress,
                    onSelect = { selectTab(it) }
                )
            }
        }
    ) { innerPadding ->
        val mod = if (isExpanded) {
            Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
        } else {
            Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .padding(bottom = innerPadding.calculateBottomPadding())
        }

        Row(modifier = Modifier.fillMaxSize()) {
            if (isExpanded) {
                LuminousFoldableNavRail(
                    currentTab = pagerState.targetPage,
                    running = running,
                    casting = casting,
                    onSelect = { selectTab(it) }
                )
            }

            HorizontalPager(
                state = pagerState,
                modifier = Modifier.weight(1f).fillMaxHeight()
            ) { activeTab ->
                when (activeTab) {
                    0 -> LuminousHomeDashboard(
                        modifier = mod,
                        isExpanded = isExpanded,
                        horizontalPadding = hPad,
                        isDark = isDark,
                        appTheme = prefs.appTheme,
                        pinEnabled = prefs.pinEnabled,
                        physicalScreenOff = physicalScreenOff,
                        running = running,
                        casting = casting,
                        virtualMode = virtualMode,
                        shizukuStatus = shizukuStatus,
                        virtualPreset = virtualPreset,
                        targetFps = targetFps,
                        audioEnabled = audioEnabled,
                        accessibilityReady = accessibilityReady,
                        overlayPermGranted = overlayPermGranted,
                        clientCount = clientCount,
                        port = prefs.port,
                        ips = ips,
                        lastError = lastError,
                        onToggleTheme = { cycleAppTheme() },
                        onRefresh = {
                            ips = NetworkUtils.localIPv4Addresses()
                            ShizukuManager.refreshStatus()
                            Toast.makeText(ctx, "已刷新局域网与内置引擎状态", Toast.LENGTH_SHORT).show()
                        },
                        onToggleServer = { toggleServer() },
                        onToggleVirtualCast = { toggleVirtualCast() },
                        onToggleMirrorCast = { toggleMirrorCast() },
                        onCopyUrl = { url ->
                            val effective = if (prefs.pinEnabled && prefs.accessPin.isNotBlank()) "$url/?pin=${prefs.accessPin}" else url
                            copyToClipboard(effective, if (prefs.pinEnabled) "已复制含安全码直连地址" else "已复制车机访问地址：$url")
                        },
                        onShizukuAction = { handleShizukuAction() },
                        onTogglePhysicalScreen = { togglePhysicalScreenPower() },
                        onTriggerPhotoFrame = { sendPhotoFrameCommand("enter") },
                        onCycleQuality = {
                            virtualPreset = (virtualPreset + 1) % 5
                            val (vw, vh, fps, label) = when (virtualPreset) {
                                0 -> Quadruple(1600, 800, 60, "自适应零黑边 60fps")
                                1 -> Quadruple(1600, 800, 60, "流畅宽屏 60fps")
                                2 -> Quadruple(1920, 960, 60, "高清宽屏 60fps")
                                3 -> Quadruple(1280, 720, 60, "标准 720P 60fps")
                                else -> Quadruple(1920, 1080, 30, "超清 1080P 30fps")
                            }
                            targetHeight = vh
                            targetFps = fps
                            if (casting) {
                                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                                    action = CarCastServerService.ACTION_UPDATE_QUALITY
                                    putExtra(CarCastServerService.EXTRA_WIDTH, vw)
                                    putExtra(CarCastServerService.EXTRA_HEIGHT, vh)
                                    putExtra(CarCastServerService.EXTRA_FPS, fps)
                                    putExtra(CarCastServerService.EXTRA_AUTO_VIEWPORT, virtualPreset == 0)
                                })
                            }
                            Toast.makeText(ctx, "画质已切换为：$label", Toast.LENGTH_SHORT).show()
                        },
                        onToggleAudioAndControl = {
                            val nextRoute = if (audioEnabled) "phone" else "car"
                            saveAndNotify(prefs.copy(castAudioRoute = nextRoute))
                            if (running) {
                                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                                    action = CarCastServerService.ACTION_SET_AUDIO_ROUTE
                                    putExtra(CarCastServerService.EXTRA_AUDIO_ROUTE, nextRoute)
                                })
                            }
                            val tip = if (nextRoute == "car") {
                                if (effectiveShizukuReady) "已切换：车机网页出声（UID 2000 独占采集 · 手机静音无回音）"
                                else "已切换：车机网页出声（双端已实时同步）"
                            } else {
                                "已切换：手机 / 车载蓝牙输出（双端已实时同步）"
                            }
                            Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
                        },
                        onJumpSettings = { selectTab(2) }
                    )

                    1 -> PortalEditorTab(
                        modifier = mod.padding(horizontal = hPad),
                        isExpanded = isExpanded,
                        prefs = prefs,
                        roots = prefs.mediaRoots,
                        wallpaperFileResolver = { id -> store.wallpaperThumbFileFor(id) },
                        onUpdate = { saveAndNotify(it) },
                        onAddRoot = { mediaDirLauncher.launch(null) },
                        onRemoveRoot = { id ->
                            saveAndNotify(prefs.copy(mediaRoots = prefs.mediaRoots.filterNot { it.id == id }))
                        },
                        onImportCustomSite = { customSiteLauncher.launch(arrayOf("text/html", "application/zip", "*/*")) },
                        onClearCustomSite = {
                            store.clearCustomSite()
                            saveAndNotify(store.load())
                        },
                        onPickWallpaper = {
                            runCatching {
                                wallpaperPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageAndVideo)
                                )
                            }.onFailure {
                                wallpaperFallbackLauncher.launch(arrayOf("image/*", "video/*"))
                            }
                        },
                        onRemoveWallpaper = { id ->
                            store.removeWallpaper(id)
                            saveAndNotify(store.load())
                            Toast.makeText(ctx, "已从相册图集移除该壁纸", Toast.LENGTH_SHORT).show()
                        },
                        onClearWallpaper = {
                            store.clearWallpaper()
                            saveAndNotify(store.load())
                            Toast.makeText(ctx, "已清空自定义壁纸图集", Toast.LENGTH_SHORT).show()
                        },
                        onImportInteractiveHtml = {
                            interactiveHtmlLauncher.launch(arrayOf("text/html", "application/zip", "*/*"))
                        },
                        onClearInteractiveHtml = {
                            store.clearInteractiveWallpaper()
                            saveAndNotify(store.load())
                            Toast.makeText(ctx, "已清除自定义 HTML 交互壁纸（恢复内置示范）", Toast.LENGTH_SHORT).show()
                        },
                        onImportCustomCarModel = {
                            customCarModelLauncher.launch(arrayOf("model/gltf-binary", "application/octet-stream", "*/*"))
                        },
                        onClearCustomCarModel = {
                            store.clearCustomCarModel()
                            saveAndNotify(store.load())
                            Toast.makeText(ctx, "已清除自定义 3D 车模（恢复内置极越 07 / 01）", Toast.LENGTH_SHORT).show()
                        },
                        onPhotoFrameCommand = { frameAct -> sendPhotoFrameCommand(frameAct) }
                    )

                    else -> SecurityAndAboutTab(
                        modifier = mod.padding(horizontal = hPad),
                        isExpanded = isExpanded,
                        prefs = prefs,
                        ips = ips,
                        shizukuStatus = shizukuStatus,
                        physicalScreenOff = physicalScreenOff,
                        syntheticMode = syntheticMode,
                        detectedCarViewport = detectedCarViewport,
                        virtualDpi = virtualDpi,
                        accessibilityReady = accessibilityReady,
                        audioPermGranted = audioPermGranted,
                        overlayPermGranted = overlayPermGranted,
                        onToggleSyntheticDiag = {
                            if (casting && syntheticMode) {
                                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                                    action = CarCastServerService.ACTION_STOP_CAST
                                })
                                Toast.makeText(ctx, "已停止诊断测试画面", Toast.LENGTH_SHORT).show()
                            } else {
                                ContextCompat.startForegroundService(
                                    ctx,
                                    Intent(ctx, CarCastServerService::class.java).apply {
                                        action = CarCastServerService.ACTION_START_SYNTHETIC_CAST
                                    }
                                )
                                Toast.makeText(ctx, "已发送 60fps 诊断测试画面，请在车机浏览器进入投屏页校验", Toast.LENGTH_LONG).show()
                            }
                        },
                        onShareDiagLog = {
                            val header = "JY Cast v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE}) | ${Build.MANUFACTURER} ${Build.MODEL} | Android ${Build.VERSION.RELEASE} | CarVP=${detectedCarViewport?.let { "${it.first}x${it.second}" } ?: "未上报"}"
                            val report = LogBook.snapshotText(header)
                            runCatching {
                                val sendIntent = Intent(Intent.ACTION_SEND).apply {
                                    type = "text/plain"
                                    putExtra(Intent.EXTRA_SUBJECT, "JY Cast 诊断日志")
                                    putExtra(Intent.EXTRA_TEXT, report)
                                }
                                ctx.startActivity(Intent.createChooser(sendIntent, "导出脱敏诊断日志"))
                            }.onFailure {
                                copyToClipboard(report, "已复制脱敏诊断日志到剪贴板")
                            }
                        },
                        onRequestOrManageAudioPerm = {
                            if (audioPermGranted) {
                                openAppDetailsSettings("已打开系统应用权限页，可随时查看或管理")
                            } else {
                                permissionLauncher.launch(arrayOf(Manifest.permission.RECORD_AUDIO))
                            }
                        },
                        onOpenAccessibility = {
                            runCatching {
                                ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                            }.onFailure {
                                Toast.makeText(ctx, "无法打开无障碍设置：${it.message}", Toast.LENGTH_SHORT).show()
                            }
                        },
                        onOpenOverlayPerm = { openOverlayPermissionSettings() },
                        onUpdatePrefs = { saveAndNotify(it) },
                        onShizukuAction = { handleShizukuAction() },
                        onTogglePhysicalScreen = { togglePhysicalScreenPower() },
                        onGrantProjectMedia = {
                            if (!effectiveShizukuReady) {
                                showWirelessEngineDialog = true
                                Toast.makeText(ctx, "请先激活内置 UID 2000 引擎", Toast.LENGTH_SHORT).show()
                            } else {
                                val ok = ShizukuManager.grantProjectMediaOp(ctx.packageName)
                                Toast.makeText(
                                    ctx,
                                    if (ok) "已授予免弹窗录屏权限（下次主屏镜像生效）" else "授权未生效，请检查内置引擎状态",
                                    Toast.LENGTH_SHORT
                                ).show()
                            }
                        },
                        onSelectVirtualDpi = { dpi ->
                            virtualDpi = dpi
                            if (effectiveShizukuReady && casting && virtualMode && virtualDisplayId > 0) {
                                ShizukuManager.setVirtualDisplayDensity(virtualDisplayId, dpi)
                                if (running) {
                                    ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                                        action = CarCastServerService.ACTION_RELOAD_CONFIG
                                    })
                                }
                            }
                            Toast.makeText(ctx, "独立副屏 DPI 已设为 $dpi", Toast.LENGTH_SHORT).show()
                        },
                        onCopyText = { text, tip -> copyToClipboard(text, tip) },
                        onOpenTutorial = { showTutorial = true },
                        onOpenDoc = { title, content -> activeLegalDoc = title to content }
                    )
                }
            }
        }
    }

    // 首次启动合规弹窗：同意隐私政策与用户协议（含行车安全条款）后方可使用
    if (needsPrivacyConsent) {
        AlertDialog(
            onDismissRequest = { /* 必须明确选择同意或退出 */ },
            title = { Text("欢迎使用 ${AppMeta.APP_NAME}", fontWeight = FontWeight.SemiBold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        "本应用坚持「100% 本地局域网直连、零云端上传、零第三方统计 SDK」原则，仅在您主动触发对应功能时申请必要权限。",
                        fontSize = 13.sp
                    )
                    Text(
                        "行车安全提醒：车辆行驶期间驾驶员严禁操作投屏、反控或观看视频，请在安全驻车或由副驾操作。",
                        fontSize = 12.5.sp,
                        color = JiyueColors.PurpleLight,
                        fontWeight = FontWeight.Medium
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TextButton(onClick = { activeLegalDoc = "隐私政策" to LegalDocs.PRIVACY_POLICY }) {
                            Text("阅读《隐私政策》")
                        }
                        TextButton(onClick = { activeLegalDoc = "用户服务协议" to LegalDocs.TERMS_OF_SERVICE }) {
                            Text("阅读《用户协议》")
                        }
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        saveAndNotify(
                            prefs.copy(
                                privacyAccepted = true,
                                privacyPolicyVersion = AppMeta.POLICY_VERSION
                            )
                        )
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp)
                ) { Text("同意并继续") }
            },
            dismissButton = {
                TextButton(onClick = { (ctx as? Activity)?.finish() }) {
                    Text("暂不同意并退出")
                }
            }
        )
    }

    // 嵌入式分章详细使用教程弹窗
    if (showTutorial) {
        TutorialReaderDialog(
            includeAdvanced = true,
            isExpanded = isExpanded,
            onDismiss = { showTutorial = false }
        )
    }

    // 内置无线调试与 UID 2000 守护引擎激活弹窗（彻底告别 Shizuku 等第三方管理器）
    if (showWirelessEngineDialog) {
        BuiltInWirelessEngineDialog(
            isExpanded = isExpanded,
            shizukuStatus = shizukuStatus,
            onRequestNotificationPermission = {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
                ) {
                    permissionLauncher.launch(arrayOf(Manifest.permission.POST_NOTIFICATIONS))
                }
            },
            onCopyText = { text, tip -> copyToClipboard(text, tip) },
            onDismiss = { showWirelessEngineDialog = false }
        )
    }

    // 内置合规文档与帮助阅读器弹窗
    activeLegalDoc?.let { (docTitle, docBody) ->
        AlertDialog(
            modifier = if (isExpanded) Modifier.fillMaxWidth(0.84f).widthIn(max = 660.dp) else Modifier,
            properties = DialogProperties(usePlatformDefaultWidth = !isExpanded),
            onDismissRequest = { activeLegalDoc = null },
            title = { Text(docTitle, fontWeight = FontWeight.SemiBold) },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(if (isExpanded) 460.dp else 420.dp)
                        .verticalScroll(rememberScrollState())
                ) {
                    Text(docBody, fontSize = 12.5.sp, lineHeight = 19.sp)
                }
            },
            confirmButton = {
                Button(
                    onClick = { activeLegalDoc = null },
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp)
                ) { Text("我知道了") }
            }
        )
    }
}

@Composable
private fun LuminousHomeDashboard(
    modifier: Modifier,
    isExpanded: Boolean,
    horizontalPadding: Dp,
    isDark: Boolean,
    appTheme: String,
    pinEnabled: Boolean,
    physicalScreenOff: Boolean,
    running: Boolean,
    casting: Boolean,
    virtualMode: Boolean,
    shizukuStatus: ShizukuStatus,
    virtualPreset: Int,
    targetFps: Int,
    audioEnabled: Boolean,
    accessibilityReady: Boolean,
    overlayPermGranted: Boolean,
    clientCount: Int,
    port: Int,
    ips: List<String>,
    lastError: String?,
    onToggleTheme: () -> Unit,
    onRefresh: () -> Unit,
    onToggleServer: () -> Unit,
    onToggleVirtualCast: () -> Unit,
    onToggleMirrorCast: () -> Unit,
    onCopyUrl: (String) -> Unit,
    onShizukuAction: () -> Unit,
    onTogglePhysicalScreen: () -> Unit,
    onTriggerPhotoFrame: () -> Unit,
    onCycleQuality: () -> Unit,
    onToggleAudioAndControl: () -> Unit,
    onJumpSettings: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val shizukuReady = shizukuStatus == ShizukuStatus.READY
    val fixedUrl = "http://${MdnsResponder.MDNS_HOST}:$port"
    val directIpUrl = "http://${ips.firstOrNull() ?: "192.168.43.1"}:$port"
    val presetShort = when (virtualPreset) {
        0 -> "自适应"
        1 -> "流畅"
        2 -> "高清"
        3 -> "720P"
        else -> "1080P"
    }
    val fluidStatus = when {
        casting && virtualMode -> "专属副屏运行中 · 已连 $clientCount 台（固定网址）"
        casting -> "主屏镜像中 · 已连 $clientCount 台（固定网址）"
        running -> "固定域名在线 · 收藏一次不再变（已连 $clientCount 台）"
        else -> "服务未开启 · 点右侧电源启动互联"
    }
    val themeTag = when (appTheme) {
        "frost" -> "雾影琉璃"
        "light" -> "冰透凝霜"
        "amoled" -> "纯黑 LTPO"
        "system" -> "跟随系统"
        else -> "曜夜光场"
    }
    val enginePillText = when (shizukuStatus) {
        ShizukuStatus.READY -> "UID 2000 已就绪"
        ShizukuStatus.CONNECTING -> "引擎激活中..."
        ShizukuStatus.NOT_RUNNING -> "点击一键激活引擎"
        ShizukuStatus.NOT_PAIRED -> "激活 UID 2000 引擎"
    }

    val headerBlock: @Composable () -> Unit = {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 12.dp, bottom = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "JY Cast",
                    fontSize = 26.sp,
                    fontWeight = FontWeight.SemiBold,
                    letterSpacing = (-0.4).sp,
                    color = palette.textPrimary
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = "${Build.MANUFACTURER} · $themeTag · ${targetFps}fps",
                    fontSize = 12.sp,
                    color = palette.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.width(8.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                LuminousCircleIconButton(
                    glyph = if (isDark) JiyueGlyph.SUN else JiyueGlyph.MOON,
                    tint = if (isDark) Color(0xFFFDE68A) else JiyueColors.Purple,
                    onClick = onToggleTheme
                )
                LuminousCircleIconButton(
                    glyph = JiyueGlyph.REFRESH,
                    onClick = onRefresh
                )
            }
        }
    }

    val connectHubBlock: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
            LuminousFluidBanner(
                running = running,
                casting = casting,
                url = fixedUrl,
                statusLabel = fluidStatus,
                onCopyUrl = { onCopyUrl(fixedUrl) },
                onToggleServer = onToggleServer
            )
            JiyueTipBox(
                title = "固定网址 vs 局域网直连 IP",
                tip = "车机浏览器建议收藏上方固定域名 $fixedUrl（mDNS 纯局域网解析，切热点或重连车机 Wi-Fi 后无需改网址）。若老旧车机浏览器暂不支持 .local 解析，可轻触此处复制当前直连 IP：$directIpUrl。",
                onClick = {
                    haptics.tick()
                    onCopyUrl(directIpUrl)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(palette.surfaceSoft)
                    .padding(horizontal = 12.dp, vertical = 8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "备选直连 IP：$directIpUrl",
                        fontSize = 11.5.sp,
                        color = palette.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = "复制 IP",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JiyueColors.PurpleLight
                    )
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                JiyueTipBox(
                    title = "内置 UID 2000 无线调试引擎",
                    tip = "原生内置无线调试守护进程，免装 Shizuku 等第三方管理器。激活后关闭无线调试与断网依然可用，支持独立虚拟副屏、48kHz 零回音内录与真·物理熄屏。",
                    onClick = {
                        haptics.tick()
                        onShizukuAction()
                    },
                    modifier = Modifier
                        .weight(1.35f)
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (shizukuReady) palette.emeraldSoft else palette.accentSoft)
                        .padding(horizontal = 12.dp, vertical = 9.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        JiyueLineIcon(
                            glyph = JiyueGlyph.KEY,
                            tint = if (shizukuReady) JiyueColors.Emerald else JiyueColors.PurpleLight,
                            size = 15.dp
                        )
                        Text(
                            text = enginePillText,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (shizukuReady) JiyueColors.Emerald else if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                JiyueTipBox(
                    title = if (pinEnabled) "局域网安全码保护中" else "局域网直连模式",
                    tip = if (pinEnabled) "已开启 6 位访问安全码保护，车机端需输入安全码或扫描直连链接方可连接。点击前往「设置」管理。" else "当前为免密局域网直连模式，适合车内个人热点。若在公共 Wi-Fi 下使用，建议前往「设置」开启 6 位安全码。",
                    onClick = {
                        haptics.tick()
                        onJumpSettings()
                    },
                    modifier = Modifier
                        .weight(0.85f)
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .padding(horizontal = 10.dp, vertical = 9.dp)
                ) {
                    Text(
                        text = if (pinEnabled) "安全码已开" else "直连模式",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textSecondary,
                        maxLines = 1
                    )
                }
            }
        }
    }

    val heroCastBlock: @Composable () -> Unit = {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            LuminousControlTile(
                glyph = JiyueGlyph.MIRROR_CAST,
                title = "主屏镜像",
                subtitle = if (casting && !virtualMode) "推流中 · 点此停止" else "同步手机屏幕",
                active = casting && !virtualMode,
                badge = if (casting && !virtualMode) "LIVE" else "60fps",
                activeGradient = listOf(JiyueColors.PurpleLight, JiyueColors.Purple),
                tall = true,
                tip = "将手机当前屏幕 60fps 硬件 H.264 实时同步至车机大屏；配合无障碍或 UID 2000 引擎可直接从车机大屏反控手机。",
                modifier = Modifier.weight(1f),
                onClick = onToggleMirrorCast
            )
            LuminousControlTile(
                glyph = JiyueGlyph.VIRTUAL_SCREEN,
                title = "车机专属副屏",
                subtitle = when {
                    casting && virtualMode -> "输出中 · 点此停止"
                    shizukuReady -> "手机照常用 · 车机横屏"
                    else -> "点此激活高阶副屏"
                },
                active = casting && virtualMode,
                badge = if (casting && virtualMode) "LIVE" else "UID 2000",
                activeGradient = listOf(JiyueColors.Purple, JiyueColors.Indigo),
                tall = true,
                tip = "借助内置 UID 2000 引擎创建车机专属横屏虚拟副屏：车机全屏运行高德/汽水等车载应用时，手机主屏可完全独立使用或物理熄屏互不干扰。",
                modifier = Modifier.weight(1f),
                onClick = onToggleVirtualCast
            )
        }
    }

    val quickActionStrip: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 22.dp) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                val quickItems = listOf(
                    Quadruple(JiyueGlyph.QUALITY, "画质", presetShort, false),
                    Quadruple(JiyueGlyph.SPEAKER, "声音", if (audioEnabled) "车机出声" else "手机/蓝牙", audioEnabled),
                    Quadruple(JiyueGlyph.MOON, "熄屏", if (physicalScreenOff) "已熄屏" else "防烧屏", physicalScreenOff),
                    Quadruple(JiyueGlyph.PORTAL, "相框", "一键切", false)
                )
                val quickTips = listOf(
                    "一键循环切换投屏清晰度与码率档位（流畅 / 均衡 / 超清），立即生效无需重连。",
                    "切换投屏声音输出通道：车机出声（经局域网实时串流至车机音响）或手机/蓝牙出声（推荐已连车载蓝牙时使用，延迟更低）。",
                    "投屏期间关闭手机物理屏幕供电以省电防烧屏，车机画面与触控反控完全不受影响；按电源键或停止投屏自动亮屏。",
                    "远程控制车机座舱一键进入息屏相框模式，展示全屏壁纸、时钟、音乐卡片与交互灯效。"
                )
                val quickClicks = listOf(
                    {
                        haptics.tick()
                        onCycleQuality()
                    },
                    {
                        haptics.toggle(!audioEnabled)
                        onToggleAudioAndControl()
                    },
                    {
                        haptics.toggle(!physicalScreenOff)
                        onTogglePhysicalScreen()
                    },
                    {
                        haptics.toggle(true)
                        onTriggerPhotoFrame()
                    }
                )
                quickItems.forEachIndexed { idx, (glyph, title, value, isActive) ->
                    JiyueTipBox(
                        title = "快捷开关 · $title",
                        tip = quickTips[idx],
                        onClick = { quickClicks[idx]() },
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(16.dp))
                            .background(if (isActive) palette.accentSoft else Color.Transparent)
                            .padding(vertical = 10.dp, horizontal = 4.dp)
                    ) {
                        Column(
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(5.dp)
                        ) {
                            JiyueLineIcon(
                                glyph = glyph,
                                tint = if (isActive) JiyueColors.PurpleLight else palette.iconPrimary,
                                size = 20.dp
                            )
                            Text(
                                text = title,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textPrimary,
                                maxLines = 1
                            )
                            Text(
                                text = value,
                                fontSize = 10.5.sp,
                                color = if (isActive) JiyueColors.PurpleLight else palette.textSecondary,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }

    val contextTipBlock: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (!lastError.isNullOrBlank()) {
                JiyueSurfaceCard(
                    modifier = Modifier.fillMaxWidth(),
                    cornerRadius = 18.dp,
                    borderColor = JiyueColors.Danger.copy(alpha = 0.45f)
                ) {
                    Text("⚠️ $lastError", color = JiyueColors.Danger, fontSize = 12.sp, modifier = Modifier.padding(14.dp))
                }
            }
            if (!shizukuReady && (!accessibilityReady || !overlayPermGranted)) {
                JiyueSurfaceCard(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { onJumpSettings() },
                    cornerRadius = 18.dp
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("提示：开启触摸反控或激活 UID 2000 体验更佳", fontSize = 12.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                            Text("前往「设置」管理无障碍 / 悬浮窗或一键激活内置引擎", fontSize = 11.sp, color = palette.textSecondary)
                        }
                        Text("去设置 →", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.PurpleLight)
                    }
                }
            }
        }
    }

    if (isExpanded) {
        Row(
            modifier = modifier.padding(horizontal = horizontalPadding),
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Column(
                modifier = Modifier
                    .weight(0.46f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                headerBlock()
                connectHubBlock()
                contextTipBlock()
                Spacer(Modifier.height(14.dp))
            }
            Column(
                modifier = Modifier
                    .weight(0.54f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Spacer(Modifier.height(12.dp))
                heroCastBlock()
                quickActionStrip()
                Spacer(Modifier.height(14.dp))
            }
        }
    } else {
        LazyColumn(
            modifier = modifier.padding(horizontal = horizontalPadding),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item { headerBlock() }
            item { connectHubBlock() }
            item { heroCastBlock() }
            item { quickActionStrip() }
            item { contextTipBlock() }
            item { Spacer(Modifier.height(10.dp)) }
        }
    }
}

@Composable
private fun PortalEditorTab(
    modifier: Modifier,
    isExpanded: Boolean,
    prefs: AppPreferences,
    roots: List<MediaRootConfig>,
    wallpaperFileResolver: (String) -> File?,
    onUpdate: (AppPreferences) -> Unit,
    onAddRoot: () -> Unit,
    onRemoveRoot: (String) -> Unit,
    onImportCustomSite: () -> Unit,
    onClearCustomSite: () -> Unit,
    onPickWallpaper: () -> Unit,
    onRemoveWallpaper: (String) -> Unit,
    onClearWallpaper: () -> Unit,
    onImportInteractiveHtml: () -> Unit,
    onClearInteractiveHtml: () -> Unit,
    onImportCustomCarModel: () -> Unit,
    onClearCustomCarModel: () -> Unit,
    onPhotoFrameCommand: (String) -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val cfg = prefs.portalConfig
    var showWallpaperSheet by remember { mutableStateOf(false) }
    var showMediaSheet by remember { mutableStateOf(false) }
    var showSitesSheet by remember { mutableStateOf(false) }

    val overlayName = when (cfg.interactiveOverlay) {
        "weather" -> "雨雾天气"
        "music" -> "RGB 音乐灯"
        "fluid" -> "流体丝绸"
        "car" -> "极越 3D 车模"
        "html" -> "HTML 活壁纸"
        else -> "纯净底图"
    }
    val baseWpName = when (cfg.wallpaper) {
        "custom" -> "相册图集 (${prefs.wallpaperAlbum.size})"
        "nebula" -> "极越星云"
        "aurora" -> "极地极光"
        "sunset" -> "落日熔金"
        "ocean" -> "深海静谧"
        "ltpo_stars" -> "纯黑星点"
        else -> "默认光场"
    }
    val enabledWidgetCount = cfg.widgets.count { it.enabled }

    val headerBlock: @Composable () -> Unit = {
        Column(modifier = Modifier.padding(top = 12.dp, bottom = 2.dp)) {
            Text("座舱与媒体", fontSize = 26.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
            Spacer(Modifier.height(2.dp))
            Text("主题、壁纸特效、息屏相框、本地影音与自建站点", fontSize = 12.sp, color = palette.textSecondary)
        }
    }

    val themeCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("外观主题（双端实时同步）", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                val systemDarkNow = isSystemInDarkTheme()
                val themeRows = listOf(
                    listOf(
                        Triple("frost", "雾影琉璃 · 毛玻璃", "frost"),
                        Triple("light", "冰透凝霜", "light")
                    ),
                    listOf(
                        Triple("dark", "曜夜光场", "dark"),
                        Triple("amoled", "纯黑 LTPO", "amoled"),
                        Triple("system", "跟随系统", if (systemDarkNow) "dark" else "light")
                    )
                )
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    themeRows.forEach { rowItems ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(999.dp))
                                .background(palette.cardSubtle)
                                .padding(4.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            rowItems.forEach { (key, label, portalTheme) ->
                                val selected = prefs.appTheme == key
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(if (selected) JiyueColors.Purple else Color.Transparent)
                                        .clickable {
                                            if (!selected) haptics.tick()
                                            onUpdate(
                                                prefs.copy(
                                                    appTheme = key,
                                                    portalConfig = cfg.copy(theme = portalTheme)
                                                )
                                            )
                                        }
                                        .padding(vertical = 9.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        label,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (selected) Color.White else palette.textSecondary,
                                        maxLines = 1
                                    )
                                }
                            }
                        }
                    }
                }

                LuminousSwitchRow(
                    title = "车机首页展示大号时钟",
                    subtitle = "当前：${if (cfg.portalMode == "dashboard") "JY Cast 座舱" else "自定义 HTML 站点"}",
                    checked = cfg.showClock,
                    onCheckedChange = { onUpdate(prefs.copy(portalConfig = cfg.copy(showClock = it))) },
                    tip = "控制车机座舱主页是否展示大号数字时钟；点击右侧按钮可在「JY Cast 座舱」与「自托管自定义 HTML 站点」之间切换。",
                    trailingExtra = {
                        TextButton(
                            onClick = {
                                haptics.toggle(cfg.portalMode == "dashboard")
                                val nextMode = if (cfg.portalMode == "dashboard") "custom_site" else "dashboard"
                                onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = nextMode)))
                            }
                        ) {
                            Text(if (cfg.portalMode == "dashboard") "切 HTML" else "切座舱", fontSize = 12.sp)
                        }
                    }
                )
            }
        }
    }

    val wallpaperOverviewCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("壁纸、交互特效与息屏相框", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                        Text("底图：$baseWpName · 特效：$overlayName", fontSize = 12.sp, color = palette.textSecondary)
                    }
                    OutlinedButton(
                        onClick = { showWallpaperSheet = true },
                        shape = RoundedCornerShape(999.dp)
                    ) { Text("管理", fontSize = 12.5.sp) }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Button(
                        onClick = {
                            haptics.toggle(true)
                            onPhotoFrameCommand("enter")
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.weight(1.2f)
                    ) { Text("开启息屏相框", fontSize = 12.sp) }
                    OutlinedButton(
                        onClick = {
                            haptics.tick()
                            onPhotoFrameCommand("next")
                        },
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.weight(0.9f)
                    ) { Text("下一张", fontSize = 12.sp) }
                    OutlinedButton(
                        onClick = {
                            haptics.toggle(false)
                            onPhotoFrameCommand("exit")
                        },
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.weight(0.9f)
                    ) { Text("退出", fontSize = 12.sp) }
                }
            }
        }
    }

    val mediaLibraryCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            LuminousListRow(
                glyph = JiyueGlyph.MEDIA,
                title = "本地影音库（电影 / 无损音乐）",
                subtitle = if (roots.isEmpty()) "手机目录 60fps 硬解原画直放" else "已授权 ${roots.size} 个目录 · 点击管理",
                iconBg = palette.emeraldSoft,
                iconTint = JiyueColors.Emerald,
                statusPill = if (roots.isEmpty()) "添加目录" else "${roots.size} 个目录",
                statusActive = roots.isNotEmpty(),
                tip = "授权手机本地影音目录后，车机浏览器可通过局域网 Range 断点直连播放高清电影与 FLAC/WAV 无损音乐，零压缩、不消耗流量。",
                onClick = { showMediaSheet = true }
            )
        }
    }

    val customSitesCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            LuminousListRow(
                glyph = JiyueGlyph.PORTAL,
                title = "自定义网站卡片与静态 HTML 站点",
                subtitle = if (prefs.customSiteConfigured) "已启 $enabledWidgetCount 张卡 · 已托管 HTML" else "已启 $enabledWidgetCount 张卡 · 支持 Emby/AList",
                iconBg = palette.accentSoft,
                iconTint = JiyueColors.PurpleLight,
                statusPill = "管理站点",
                tip = "管理车机主页快捷网站卡片（支持 Emby、Jellyfin、AList、网页音乐等），也可导入本地静态 HTML 站点直接托管到车机首页。",
                onClick = { showSitesSheet = true }
            )
        }
    }

    if (isExpanded) {
        Row(
            modifier = modifier,
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Column(
                modifier = Modifier
                    .weight(0.5f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                headerBlock()
                themeCard()
                Spacer(Modifier.height(14.dp))
            }
            Column(
                modifier = Modifier
                    .weight(0.5f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Spacer(Modifier.height(12.dp))
                wallpaperOverviewCard()
                mediaLibraryCard()
                customSitesCard()
                Spacer(Modifier.height(14.dp))
            }
        }
    } else {
        LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { headerBlock() }
            item { themeCard() }
            item { wallpaperOverviewCard() }
            item { mediaLibraryCard() }
            item { customSitesCard() }
            item { Spacer(Modifier.height(10.dp)) }
        }
    }

    if (showWallpaperSheet) {
        WallpaperAndEffectsSheetDialog(
            isExpanded = isExpanded,
            prefs = prefs,
            wallpaperFileResolver = wallpaperFileResolver,
            onUpdate = onUpdate,
            onPickWallpaper = onPickWallpaper,
            onRemoveWallpaper = onRemoveWallpaper,
            onClearWallpaper = onClearWallpaper,
            onImportInteractiveHtml = onImportInteractiveHtml,
            onClearInteractiveHtml = onClearInteractiveHtml,
            onImportCustomCarModel = onImportCustomCarModel,
            onClearCustomCarModel = onClearCustomCarModel,
            onDismiss = { showWallpaperSheet = false }
        )
    }

    if (showMediaSheet) {
        MediaLibrarySheetDialog(
            isExpanded = isExpanded,
            roots = roots,
            onAddRoot = onAddRoot,
            onRemoveRoot = onRemoveRoot,
            onDismiss = { showMediaSheet = false }
        )
    }

    if (showSitesSheet) {
        CustomSitesSheetDialog(
            isExpanded = isExpanded,
            prefs = prefs,
            onUpdate = onUpdate,
            onImportCustomSite = onImportCustomSite,
            onClearCustomSite = onClearCustomSite,
            onDismiss = { showSitesSheet = false }
        )
    }
}

private data class Quadruple<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)

@Composable
private fun SecurityAndAboutTab(
    modifier: Modifier,
    isExpanded: Boolean,
    prefs: AppPreferences,
    ips: List<String>,
    shizukuStatus: ShizukuStatus,
    physicalScreenOff: Boolean,
    syntheticMode: Boolean,
    detectedCarViewport: Pair<Int, Int>?,
    virtualDpi: Int,
    accessibilityReady: Boolean,
    audioPermGranted: Boolean,
    overlayPermGranted: Boolean,
    onToggleSyntheticDiag: () -> Unit,
    onShareDiagLog: () -> Unit,
    onRequestOrManageAudioPerm: () -> Unit,
    onOpenAccessibility: () -> Unit,
    onOpenOverlayPerm: () -> Unit,
    onUpdatePrefs: (AppPreferences) -> Unit,
    onShizukuAction: () -> Unit,
    onTogglePhysicalScreen: () -> Unit,
    onGrantProjectMedia: () -> Unit,
    onSelectVirtualDpi: (Int) -> Unit,
    onCopyText: (String, String) -> Unit,
    onOpenTutorial: () -> Unit,
    onOpenDoc: (String, String) -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val baseUrl = "http://${ips.firstOrNull() ?: "192.168.43.1"}:${prefs.port}"
    val pinUrl = "$baseUrl/?pin=${prefs.accessPin}"
    val shizukuReady = shizukuStatus == ShizukuStatus.READY

    val shizukuSub = when (shizukuStatus) {
        ShizukuStatus.READY -> "UID 2000 已就绪 · 断网可用"
        ShizukuStatus.CONNECTING -> "正在握手激活守护引擎..."
        ShizukuStatus.NOT_RUNNING -> "已配对 · 点击激活或重连"
        ShizukuStatus.NOT_PAIRED -> "免装 Shizuku · 无线调试配对"
    }
    val shizukuTip = when (shizukuStatus) {
        ShizukuStatus.READY -> "内置 UID 2000 守护进程已就绪（关闭无线调试与断网依然可用），支持独立虚拟副屏、48kHz 零回音内录、Display 级触控注入与真·物理熄屏。"
        ShizukuStatus.CONNECTING -> "正在通过本地无线调试端口握手拉起内置 UID 2000 守护引擎，请稍候片刻。"
        ShizukuStatus.NOT_RUNNING -> "本机已完成无线调试配对，点击可一键激活或离线重连后台守护进程，免装 Shizuku 等任何第三方管理器。"
        ShizukuStatus.NOT_PAIRED -> "原生内置无线调试引擎，无需安装 Shizuku。点击按引导在「开发者选项 → 无线调试」完成一次配对即可使用全部高阶功能。"
    }
    val shizukuPill = when (shizukuStatus) {
        ShizukuStatus.READY -> "已就绪"
        ShizukuStatus.CONNECTING -> "激活中"
        ShizukuStatus.NOT_RUNNING -> "去激活"
        ShizukuStatus.NOT_PAIRED -> "去配对"
    }

    val headerBlock: @Composable () -> Unit = {
        Column(modifier = Modifier.padding(top = 12.dp, bottom = 2.dp)) {
            Text("设置与引擎", fontSize = 26.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
            Spacer(Modifier.height(2.dp))
            Text("高阶引擎 · 权限安全 · 长按任意项看完整说明", fontSize = 12.sp, color = palette.textSecondary)
        }
    }

    val securityCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                LuminousSwitchRow(
                    title = "6 位局域网访问安全码",
                    subtitle = "公共 Wi-Fi 防误连保护",
                    checked = prefs.pinEnabled,
                    onCheckedChange = { enabled ->
                        val pin = prefs.accessPin.ifBlank { SecurityGuard.generatePin(6) }
                        onUpdatePrefs(prefs.copy(pinEnabled = enabled, accessPin = pin))
                    },
                    tip = "开启后车机端必须输入 6 位安全码或通过直连链接方可访问，连续输错 5 次自动锁定 30 秒。公共 Wi-Fi 下强烈建议开启。"
                )

                if (prefs.pinEnabled) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(palette.cardSubtle)
                            .padding(horizontal = 14.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column {
                            Text("当前访问安全码", fontSize = 11.sp, color = palette.textSecondary)
                            Text(
                                text = prefs.accessPin.chunked(3).joinToString(" "),
                                fontSize = 24.sp,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = 2.sp,
                                color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple
                            )
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedButton(
                                onClick = {
                                    haptics.tick()
                                    onUpdatePrefs(prefs.copy(accessPin = SecurityGuard.generatePin(6)))
                                },
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("换码", fontSize = 12.sp) }
                            Button(
                                onClick = {
                                    haptics.tick()
                                    onCopyText(pinUrl, "已复制免输直连安全链接")
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("复制直连", fontSize = 12.sp) }
                        }
                    }
                }

                LuminousSwitchRow(
                    title = "允许车机大屏触控手机",
                    subtitle = "关闭后车机仅观看画面",
                    checked = prefs.allowRemoteControl,
                    onCheckedChange = { onUpdatePrefs(prefs.copy(allowRemoteControl = it)) },
                    tip = "控制车机是否可反控操作手机；关闭后来自车机的点击、滑动与导航键指令会被本地拦截，仅保留单向画面观看。"
                )

                LuminousSwitchRow(
                    title = "投屏与服务在线时保持常亮",
                    subtitle = "仅前台活跃连接时生效",
                    checked = prefs.keepScreenOn,
                    onCheckedChange = { onUpdatePrefs(prefs.copy(keepScreenOn = it)) },
                    tip = "仅在 App 处于前台运行且互联服务或投屏活跃时阻止系统自动息屏，切回后台或断开连接后自动恢复系统锁屏策略。"
                )
            }
        }
    }

    val diagCard: @Composable () -> Unit = {
        val vpShort = detectedCarViewport?.let { "视口 ${it.first}×${it.second}" } ?: "未探测视口"
        val vpFull = detectedCarViewport?.let { "已探测车机视口 ${it.first}×${it.second}" } ?: "车机连入投屏页后将自动探测真实分辨率"
        val compatUrl = if (prefs.pinEnabled && prefs.accessPin.isNotBlank()) "$baseUrl/compat?pin=${prefs.accessPin}" else "$baseUrl/compat"
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("车机连接诊断与脱敏日志", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = palette.textSecondary, modifier = Modifier.padding(start = 6.dp))
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                LuminousListRow(
                    glyph = JiyueGlyph.QUALITY,
                    title = "发送 60fps 合成诊断画面",
                    subtitle = if (syntheticMode) "测试推流中 · 可校验帧率触控" else "免授权自检帧率与触控",
                    iconBg = if (syntheticMode) palette.emeraldSoft else palette.cyanSoft,
                    iconTint = if (syntheticMode) JiyueColors.Emerald else JiyueColors.Cyan,
                    statusPill = if (syntheticMode) "停止测试" else "开始测试",
                    statusActive = syntheticMode,
                    showDivider = true,
                    tip = if (syntheticMode) "正在推送 60fps 合成自检画面，可在车机端直观校验硬件解码帧率、全屏零黑边与触控落点精度。" else "无需录屏授权与无线调试，一键推送 60fps 合成测试画面，快速验证车机 H.264 硬解流畅度与零黑边适配。",
                    onClick = onToggleSyntheticDiag
                )
                LuminousListRow(
                    glyph = JiyueGlyph.TUNE,
                    title = "查看与导出脱敏诊断日志",
                    subtitle = "$vpShort · 缓冲 ${LogBook.size()} 条",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    statusPill = "导出日志",
                    showDivider = true,
                    tip = "$vpFull · 当前缓冲 ${LogBook.size()} 条诊断记录。导出日志时会自动屏蔽访问安全码等敏感信息，便于排查连线、音视频与引擎状态。",
                    onClick = onShareDiagLog
                )
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "老旧车机兼容模式直达地址",
                    subtitle = "无 WebRTC 旧车机降级入口",
                    iconBg = palette.cardSubtle,
                    iconTint = palette.iconPrimary,
                    statusPill = "复制地址",
                    tip = "完整直达地址：$compatUrl\n适用于不支持 WebRTC 或硬件解码的老旧车机浏览器，自动降级为高兼容帧流模式。",
                    onClick = {
                        onCopyText(compatUrl, "已复制兼容模式直达地址")
                    }
                )
            }
        }
    }

    val advancedCard: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                "高阶投屏引擎（内置 UID 2000 · 免装 Shizuku）",
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                color = if (palette.isDark) Color(0xFFD8B4FE) else JiyueColors.Purple,
                modifier = Modifier.padding(start = 6.dp)
            )
            JiyueSurfaceCard(
                modifier = Modifier.fillMaxWidth(),
                borderColor = JiyueColors.PurpleLight.copy(alpha = 0.42f)
            ) {
                Column {
                    LuminousListRow(
                        glyph = JiyueGlyph.KEY,
                        title = "内置无线调试与守护进程",
                        subtitle = shizukuSub,
                        iconBg = if (shizukuReady) palette.emeraldSoft else palette.accentSoft,
                        iconTint = if (shizukuReady) JiyueColors.Emerald else JiyueColors.PurpleLight,
                        statusPill = shizukuPill,
                        statusActive = shizukuReady,
                        showDivider = true,
                        tip = shizukuTip,
                        onClick = onShizukuAction
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.MOON,
                        title = "真·物理熄屏防烧屏",
                        subtitle = if (physicalScreenOff) "已关物理供电 · 电源键唤醒" else "投屏时关屏省电防烧屏",
                        iconBg = palette.accentSoft,
                        iconTint = JiyueColors.PurpleLight,
                        statusPill = if (physicalScreenOff) "点击唤醒" else "点击熄屏",
                        statusActive = physicalScreenOff,
                        showDivider = true,
                        tip = if (physicalScreenOff) "当前已关闭手机物理屏幕供电，大幅降低发热与 OLED 烧屏风险；按手机电源键或停止投屏即可自动恢复亮屏。" else "投屏期间关闭手机物理屏幕供电省电防烧屏，车机画面与触控反控完全不受影响；按电源键或停止投屏自动唤醒。",
                        onClick = onTogglePhysicalScreen
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.SHIELD,
                        title = "免重复确认录屏授权",
                        subtitle = "跳过每次系统录屏弹窗",
                        iconBg = palette.cyanSoft,
                        iconTint = JiyueColors.Cyan,
                        statusPill = "一键授权",
                        statusActive = false,
                        showDivider = true,
                        tip = "通过内置 UID 2000 一次性授予 PROJECT_MEDIA 权限，开启后使用主屏镜像不再每次弹出系统「开始录制或投射」确认框。",
                        onClick = onGrantProjectMedia
                    )
                    Column(
                        modifier = Modifier.padding(horizontal = 16.dp, vertical = 14.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Text(
                            "车机副屏界面大小（数值越小显示内容越多）",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textPrimary
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(999.dp))
                                .background(palette.cardSubtle)
                                .padding(4.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            val dpiOptions = listOf(160 to "超小", 180 to "平板", 200 to "推荐", 240 to "大字", 280 to "超大")
                            dpiOptions.forEach { (dpi, label) ->
                                val selected = virtualDpi == dpi
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(if (selected) JiyueColors.Purple else Color.Transparent)
                                        .clickable {
                                            if (!selected) haptics.tick()
                                            onSelectVirtualDpi(dpi)
                                        }
                                        .padding(vertical = 8.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        label,
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (selected) Color.White else palette.textSecondary
                                    )
                                }
                            }
                        }
                        Text(
                            "激活后支持独立虚拟副屏、48kHz 零回音内录、Display 级触控注入与真·物理熄屏。",
                            fontSize = 11.5.sp,
                            color = palette.textSecondary
                        )
                    }
                }
            }
        }
    }

    val permissionsCard: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("权限状态透明清单", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = palette.textSecondary, modifier = Modifier.padding(start = 6.dp))
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                LuminousListRow(
                    glyph = JiyueGlyph.SPEAKER,
                    title = "投屏媒体声音权限",
                    subtitle = "投屏向车机传声 · 不录通话",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    statusPill = if (audioPermGranted) "已授权" else "去授权",
                    statusActive = audioPermGranted,
                    showDivider = true,
                    tip = "仅用于在投屏期间采集手机媒体音频传至车机扬声器，绝不录制麦克风语音或通话内容。",
                    onClick = onRequestOrManageAudioPerm
                )
                LuminousListRow(
                    glyph = JiyueGlyph.KEY,
                    title = "无障碍触摸反控权限",
                    subtitle = "注入点击与滑动坐标",
                    iconBg = palette.emeraldSoft,
                    iconTint = JiyueColors.Emerald,
                    statusPill = if (accessibilityReady) "已开启" else "去设置",
                    statusActive = accessibilityReady,
                    showDivider = true,
                    tip = "仅用于将车机大屏上的点击、滑动与返回坐标转发至手机，绝不读取屏幕文字、通知或密码。",
                    onClick = onOpenAccessibility
                )
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "悬浮窗 / 后台弹出界面权限",
                    subtitle = "后台拉起车载版应用",
                    iconBg = palette.cyanSoft,
                    iconTint = JiyueColors.Cyan,
                    statusPill = if (overlayPermGranted) "已授权" else "去开启",
                    statusActive = overlayPermGranted,
                    tip = "开启后无需激活高阶引擎，也能从车机主屏直接拉起汽水车载版、高德车机版等车载应用。",
                    onClick = onOpenOverlayPerm
                )
            }
        }
    }

    val helpAndLegalCard: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("帮助、协议与隐私政策", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = palette.textSecondary, modifier = Modifier.padding(start = 6.dp))
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "详细使用教程与常见问题",
                    subtitle = "7 大章节 · 连接与 FAQ",
                    iconBg = palette.cyanSoft,
                    iconTint = JiyueColors.Cyan,
                    statusPill = "查看教程",
                    showDivider = true,
                    tip = "内含 7 大图文指南章节：极速连车机、音乐网页听歌、专属副屏、息屏相框、交互壁纸、常见问题排查与高阶玩法。",
                    onClick = onOpenTutorial
                )
                LuminousListRow(
                    glyph = JiyueGlyph.SHIELD,
                    title = "隐私政策",
                    subtitle = "纯本地局域网 · 版本 ${AppMeta.POLICY_VERSION}",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    showDivider = true,
                    tip = "100% 本地局域网点对点直连，零云端服务器上传、零账号追踪、零广告；当前隐私政策版本 ${AppMeta.POLICY_VERSION}。",
                    onClick = { onOpenDoc("JY Cast 隐私政策", LegalDocs.PRIVACY_POLICY) }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.TUNE,
                    title = "用户服务协议与行车安全须知",
                    subtitle = "驻车规范与免责条款",
                    iconBg = palette.emeraldSoft,
                    iconTint = JiyueColors.Emerald,
                    showDivider = true,
                    tip = "包含驻车使用规范、行车安全提示、局域网安全建议与开源免责条款。",
                    onClick = { onOpenDoc("用户服务协议与行车安全", LegalDocs.TERMS_OF_SERVICE) }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.FOLDER,
                    title = "第三方开源软件许可",
                    subtitle = "WebRTC · Ktor · LibADB 等",
                    iconBg = palette.cardSubtle,
                    iconTint = palette.iconPrimary,
                    tip = "列出本应用使用的全部开源组件与许可证声明：WebRTC、Ktor、LibADB、Conscrypt、BouncyCastle、Lottie 与 Jetpack Compose。",
                    onClick = { onOpenDoc("第三方开源软件许可", LegalDocs.OPEN_SOURCE_NOTICES) }
                )
            }
        }
    }

    val versionCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(18.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                JiyueLogoBadge(size = 46.dp)
                Spacer(Modifier.width(14.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(AppMeta.APP_NAME, fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                    Spacer(Modifier.height(2.dp))
                    Text(
                        "版本 v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE})",
                        fontSize = 12.5.sp,
                        color = if (palette.isDark) Color(0xFFD8B4FE) else JiyueColors.Purple
                    )
                    Spacer(Modifier.height(2.dp))
                    Text("${AppMeta.COPYRIGHT} · 纯本地局域网架构", fontSize = 11.sp, color = palette.textSecondary)
                }
            }
        }
    }

    if (isExpanded) {
        Row(
            modifier = modifier,
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Column(
                modifier = Modifier
                    .weight(0.48f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                headerBlock()
                advancedCard()
                securityCard()
                Spacer(Modifier.height(14.dp))
            }
            Column(
                modifier = Modifier
                    .weight(0.52f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Spacer(Modifier.height(12.dp))
                permissionsCard()
                diagCard()
                helpAndLegalCard()
                versionCard()
                Spacer(Modifier.height(14.dp))
            }
        }
    } else {
        LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { headerBlock() }
            item { advancedCard() }
            item { securityCard() }
            item { permissionsCard() }
            item { diagCard() }
            item { helpAndLegalCard() }
            item { versionCard() }
            item { Spacer(Modifier.height(10.dp)) }
        }
    }
}

@Composable
private fun TutorialReaderDialog(
    includeAdvanced: Boolean,
    isExpanded: Boolean,
    onDismiss: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val chapters = remember(includeAdvanced) { LegalDocs.tutorialChapters(includeAdvanced) }
    val pagerState = rememberPagerState(initialPage = 0, pageCount = { chapters.size })
    val pagerScope = rememberCoroutineScope()
    val selectedIdx = pagerState.targetPage.coerceIn(0, chapters.lastIndex)

    fun selectChapter(target: Int) {
        val clamped = target.coerceIn(0, chapters.lastIndex)
        haptics.tick()
        pagerScope.launch {
            pagerState.animateScrollToPage(clamped)
        }
    }

    val chapterPagerBlock: @Composable (Modifier) -> Unit = { contentMod ->
        HorizontalPager(
            state = pagerState,
            modifier = contentMod
        ) { pageIdx ->
            val active = chapters[pageIdx.coerceIn(0, chapters.lastIndex)]
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text(
                    active.title,
                    fontSize = 15.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary
                )
                Text(
                    active.summary,
                    fontSize = 12.5.sp,
                    lineHeight = 18.sp,
                    color = palette.textSecondary
                )
                active.steps.forEachIndexed { idx, step ->
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(16.dp))
                            .background(palette.cardSubtle)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(22.dp)
                                    .clip(CircleShape)
                                    .background(JiyueColors.Purple),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    "${idx + 1}",
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = Color.White
                                )
                            }
                            Text(
                                step.title,
                                fontSize = 13.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textPrimary
                            )
                        }
                        Text(
                            step.detail,
                            fontSize = 12.5.sp,
                            lineHeight = 19.sp,
                            color = palette.textSecondary
                        )
                    }
                }
                if (!active.tip.isNullOrBlank()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(palette.accentSoft)
                            .padding(12.dp),
                        verticalArrangement = Arrangement.spacedBy(3.dp)
                    ) {
                        Text(
                            "💡 小贴士",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple
                        )
                        Text(
                            active.tip,
                            fontSize = 12.sp,
                            lineHeight = 18.sp,
                            color = palette.textPrimary
                        )
                    }
                }
            }
        }
    }

    AlertDialog(
        modifier = if (isExpanded) Modifier.fillMaxWidth(0.88f).widthIn(max = 720.dp) else Modifier,
        properties = DialogProperties(usePlatformDefaultWidth = !isExpanded),
        onDismissRequest = onDismiss,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "JY Cast 详细使用教程（支持左右横划）",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary
                )
                if (!isExpanded) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        chapters.forEachIndexed { idx, ch ->
                            val isSel = idx == selectedIdx
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(if (isSel) JiyueColors.Purple else palette.cardSubtle)
                                    .clickable { selectChapter(idx) }
                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Text(
                                    text = ch.shortTitle,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (isSel) Color.White else palette.textSecondary
                                )
                            }
                        }
                    }
                }
            }
        },
        text = {
            if (isExpanded) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(450.dp),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    Column(
                        modifier = Modifier
                            .width(152.dp)
                            .fillMaxHeight()
                            .verticalScroll(rememberScrollState()),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        chapters.forEachIndexed { idx, ch ->
                            val isSel = idx == selectedIdx
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(if (isSel) JiyueColors.Purple else palette.cardSubtle)
                                    .clickable { selectChapter(idx) }
                                    .padding(horizontal = 12.dp, vertical = 10.dp)
                            ) {
                                Text(
                                    text = "${idx + 1}. ${ch.shortTitle}",
                                    fontSize = 12.5.sp,
                                    fontWeight = if (isSel) FontWeight.SemiBold else FontWeight.Medium,
                                    color = if (isSel) Color.White else palette.textSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                    chapterPagerBlock(Modifier.weight(1f).fillMaxHeight())
                }
            } else {
                chapterPagerBlock(Modifier.fillMaxWidth().height(430.dp))
            }
        },
        dismissButton = {
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (selectedIdx > 0) {
                    TextButton(onClick = { selectChapter(selectedIdx - 1) }) { Text("上一章") }
                }
                if (selectedIdx < chapters.lastIndex) {
                    TextButton(onClick = { selectChapter(selectedIdx + 1) }) { Text("下一章") }
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                shape = RoundedCornerShape(999.dp)
            ) { Text("我知道了") }
        }
    )
}

@Composable
internal fun WallpaperThumbTile(
    item: WallpaperItem,
    file: File?,
    version: Long,
    selected: Boolean,
    onSelect: () -> Unit,
    onRemove: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val thumb by produceState<ImageBitmap?>(initialValue = null, key1 = item.id, key2 = version) {
        value = withContext(Dispatchers.IO) {
            if (file == null || !file.exists() || !file.isFile) return@withContext null
            runCatching {
                val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
                BitmapFactory.decodeFile(file.absolutePath, bounds)
                var sample = 1
                while (bounds.outWidth / sample > 280 && bounds.outHeight / sample > 200) {
                    sample *= 2
                }
                val opts = BitmapFactory.Options().apply { inSampleSize = sample }
                BitmapFactory.decodeFile(file.absolutePath, opts)?.asImageBitmap()
            }.getOrNull()
        }
    }
    val imgAlpha by animateFloatAsState(
        targetValue = if (thumb != null) 1f else 0f,
        animationSpec = tween(220, easing = FastOutSlowInEasing),
        label = "thumbFade"
    )

    Box(
        modifier = Modifier
            .size(width = 96.dp, height = 62.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(palette.cardSubtle)
            .border(
                width = if (selected) 2.dp else 1.dp,
                color = if (selected) JiyueColors.PurpleLight else palette.border,
                shape = RoundedCornerShape(14.dp)
            )
            .clickable {
                haptics.tick()
                onSelect()
            }
    ) {
        val img = thumb
        if (img != null) {
            Image(
                bitmap = img,
                contentDescription = "壁纸缩略图",
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .fillMaxSize()
                    .graphicsLayer { alpha = imgAlpha }
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(
                        Brush.verticalGradient(
                            colors = listOf(Color.Transparent, Color.Black.copy(alpha = 0.36f))
                        )
                    )
            )
        } else {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text("WebP", fontSize = 10.sp, color = palette.textSecondary)
            }
        }

        val mediaBadgeLabel = when (item.mediaType) {
            "video" -> "视频"
            "animated_webp" -> "动图"
            "gif" -> "GIF"
            else -> null
        }
        if (mediaBadgeLabel != null) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopStart)
                    .padding(4.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(Color(0xFF0EA5E9).copy(alpha = 0.88f))
                    .padding(horizontal = 5.dp, vertical = 1.dp)
            ) {
                Text(
                    mediaBadgeLabel,
                    fontSize = 9.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Color.White
                )
            }
        }

        if (selected) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomStart)
                    .padding(4.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(JiyueColors.Purple.copy(alpha = 0.88f))
                    .padding(horizontal = 5.dp, vertical = 1.dp)
            ) {
                Text("使用中", fontSize = 9.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }

        Box(
            modifier = Modifier
                .align(Alignment.TopEnd)
                .padding(3.dp)
                .size(20.dp)
                .clip(CircleShape)
                .background(Color.Black.copy(alpha = 0.62f))
                .clickable(onClick = onRemove),
            contentAlignment = Alignment.Center
        ) {
            Text("×", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = Color.White)
        }
    }
}

private fun queryDisplayName(context: Context, uri: Uri): String? {
    context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) return cursor.getString(0)
    }
    return null
}
