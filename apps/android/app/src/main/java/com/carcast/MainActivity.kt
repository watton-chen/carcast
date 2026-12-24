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
import androidx.compose.foundation.layout.heightIn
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
import com.carcast.carlink.CarLinkUiState
import com.carcast.carlink.OemBootstraps
import com.carcast.control.CarCastAccessibilityService
import com.carcast.data.ConfigStore
import com.carcast.model.AppPreferences
import com.carcast.model.MediaRootConfig
import com.carcast.model.PortalWidget
import com.carcast.model.WallpaperItem
import com.carcast.server.BackgroundKeepAliveManager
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
import com.carcast.ui.JiduSansFontFamily
import com.carcast.ui.CarLinkSettingsDialog
import com.carcast.ui.NetworkAddressDialog
import com.carcast.ui.JiyueColors
import com.carcast.ui.JiyueGlyph
import com.carcast.ui.JiyueLineIcon
import com.carcast.ui.JiyueLogoBadge
import com.carcast.ui.JiyueSurfaceCard
import com.carcast.ui.JiyueTipBox
import com.carcast.ui.JyOnboardingOverlay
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
    val carLinkState by CarCastServerService.carLinkState.collectAsState()
    val resumeTick by MainActivity.resumeTick.collectAsState()
    val localDetectedCarLink = remember(prefs.carLinkSource, resumeTick) {
        OemBootstraps.detectPreferred(ctx, com.carcast.carlink.CarLinkSourceProfile.fromId(prefs.carLinkSource))
    }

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
    val batteryOptIgnored = remember(resumeTick, permRefreshKey) {
        BackgroundKeepAliveManager.isIgnoringBatteryOptimizations(ctx)
    }
    var batteryHintDismissed by remember { mutableStateOf(false) }

    fun openBatteryOptimizationExemption() {
        val opened = BackgroundKeepAliveManager.openBatteryOptimizationSettings(ctx)
        if (!opened) {
            Toast.makeText(ctx, "请在系统应用设置中将耗电管理设为「不受限制」", Toast.LENGTH_LONG).show()
        }
        permRefreshKey += 1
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
    var showOnboardingReplay by remember { mutableStateOf(false) }
    var showWirelessEngineDialog by remember { mutableStateOf(false) }
    var showCarLinkSettings by remember { mutableStateOf(false) }
    var showNetworkPicker by remember { mutableStateOf(false) }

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
            "frost" -> "已切换：雾影琉璃"
            "light" -> "已切换：冰透凝霜"
            "dark" -> "已切换：曜夜光场"
            "amoled" -> "已切换：纯黑省电"
            else -> "已切换：跟随系统"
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
            val fileName = queryDisplayName(ctx, uri) ?: "plugin.html"
            runCatching {
                val cur = store.load()
                val nextOrder = (cur.portalConfig.widgets.maxOfOrNull { it.order } ?: -1) + 1
                val widget = store.pluginStore.importPluginUri(ctx, uri, fileName, nextOrder)
                val updatedWidgets = cur.portalConfig.widgets.filterNot { it.id == widget.id } + widget
                store.save(cur.copy(portalConfig = cur.portalConfig.copy(widgets = updatedWidgets)))
                widget.title
            }
                .onSuccess { pluginTitle ->
                    onPrefsChanged(store.load())
                    if (running) {
                        ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                            action = CarCastServerService.ACTION_RELOAD_CONFIG
                        })
                    }
                    Toast.makeText(ctx, "已安装扩展插件：$pluginTitle", Toast.LENGTH_SHORT).show()
                }
                .onFailure {
                    Toast.makeText(ctx, "导入插件失败：${it.message}", Toast.LENGTH_LONG).show()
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
            Toast.makeText(ctx, "请先开启无线调试副屏引擎", Toast.LENGTH_SHORT).show()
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

    fun toggleCarLink() {
        if (carLinkState.active) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_STOP_CARLINK
            })
            Toast.makeText(ctx, "已断开原厂手车互联", Toast.LENGTH_SHORT).show()
            return
        }
        ContextCompat.startForegroundService(
            ctx,
            Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_START_CARLINK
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
            Toast.makeText(ctx, "请先开启独立副屏引擎", Toast.LENGTH_SHORT).show()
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
                        showBatteryHint = running && !batteryOptIgnored && !batteryHintDismissed,
                        onRequestBatteryOpt = { openBatteryOptimizationExemption() },
                        onDismissBatteryHint = { batteryHintDismissed = true },
                        clientCount = clientCount,
                        port = prefs.port,
                        preferredAddressMode = prefs.preferredAddressMode,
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
                        carLinkState = carLinkState,
                        detectedCarLinkLabel = localDetectedCarLink.profile.displayName,
                        detectedCarLinkAvailable = localDetectedCarLink.available,
                        onToggleCarLink = { toggleCarLink() },
                        onOpenCarLinkSettings = { showCarLinkSettings = true },
                        onOpenNetworkPicker = {
                            ips = NetworkUtils.localIPv4Addresses()
                            showNetworkPicker = true
                        },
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
                                if (effectiveShizukuReady) "已切换为车机出声（手机静音无回音）"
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
                        onImportCustomSite = { customSiteLauncher.launch(arrayOf("application/json", "application/zip", "text/html", "*/*")) },
                        onUninstallPlugin = { pluginId ->
                            store.pluginStore.uninstallPlugin(pluginId)
                        },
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
                            Toast.makeText(ctx, "已清除自定义 3D 模型", Toast.LENGTH_SHORT).show()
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
                        batteryOptIgnored = batteryOptIgnored,
                        onRequestBatteryOpt = { openBatteryOptimizationExemption() },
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
                                Toast.makeText(ctx, "请先开启独立副屏引擎", Toast.LENGTH_SHORT).show()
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
                        onReplayOnboarding = { showOnboardingReplay = true },
                        onOpenDoc = { title, content -> activeLegalDoc = title to content }
                    )
                }
            }
        }
    }

    // 首次启动旗舰 4 步可交互 Onboarding（也可在「设置 → 重温新手引导」随时回看）
    if (needsPrivacyConsent || showOnboardingReplay) {
        JyOnboardingOverlay(
            prefs = prefs,
            ips = ips,
            isReplay = showOnboardingReplay && !needsPrivacyConsent,
            onSelectTheme = { appThemeKey, portalThemeKey ->
                saveAndNotify(
                    prefs.copy(
                        appTheme = appThemeKey,
                        portalConfig = prefs.portalConfig.copy(theme = portalThemeKey)
                    )
                )
            },
            onCopyUrl = { url ->
                copyToClipboard(url, "已复制固定网址：$url")
            },
            onOpenDoc = { title, content -> activeLegalDoc = title to content },
            onComplete = { shouldStartServer ->
                if (needsPrivacyConsent) {
                    saveAndNotify(
                        prefs.copy(
                            privacyAccepted = true,
                            privacyPolicyVersion = AppMeta.POLICY_VERSION
                        )
                    )
                }
                showOnboardingReplay = false
                if (shouldStartServer && !running) {
                    toggleServer()
                }
            },
            onExit = {
                if (showOnboardingReplay && !needsPrivacyConsent) {
                    showOnboardingReplay = false
                } else {
                    (ctx as? Activity)?.finish()
                }
            }
        )
    }

    // 原厂手车互联二级设置弹层
    if (showCarLinkSettings) {
        CarLinkSettingsDialog(
            prefs = prefs,
            onDismiss = { showCarLinkSettings = false },
            onSave = { updated ->
                saveAndNotify(updated)
                if (running) {
                    ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                        action = CarCastServerService.ACTION_UPDATE_CARLINK_PREFS
                    })
                }
                showCarLinkSettings = false
                Toast.makeText(ctx, "已更新原厂手车互联设置", Toast.LENGTH_SHORT).show()
            }
        )
    }

    // 连车网络与端口选择弹层
    if (showNetworkPicker) {
        val liveEndpoints = remember(ips, showNetworkPicker) { NetworkUtils.localNetworkEndpoints() }
        NetworkAddressDialog(
            prefs = prefs,
            endpoints = liveEndpoints,
            mdnsDiag = MdnsResponder.latestDiagnostics,
            onCopyUrl = { url ->
                val effective = if (prefs.pinEnabled && prefs.accessPin.isNotBlank()) "$url/?pin=${prefs.accessPin}" else url
                copyToClipboard(effective, "已复制访问地址：$url")
            },
            onDismiss = { showNetworkPicker = false },
            onApply = { nextMode, nextPort ->
                val portChanged = nextPort != prefs.port
                saveAndNotify(prefs.copy(preferredAddressMode = nextMode, port = nextPort))
                showNetworkPicker = false
                Toast.makeText(
                    ctx,
                    if (portChanged) "已切换服务端口为 $nextPort 并更新地址" else "已更新连车首选地址",
                    Toast.LENGTH_SHORT
                ).show()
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
    showBatteryHint: Boolean,
    onRequestBatteryOpt: () -> Unit,
    onDismissBatteryHint: () -> Unit,
    clientCount: Int,
    port: Int,
    preferredAddressMode: String,
    ips: List<String>,
    lastError: String?,
    onToggleTheme: () -> Unit,
    onRefresh: () -> Unit,
    onToggleServer: () -> Unit,
    onToggleVirtualCast: () -> Unit,
    onToggleMirrorCast: () -> Unit,
    carLinkState: CarLinkUiState,
    detectedCarLinkLabel: String,
    detectedCarLinkAvailable: Boolean,
    onToggleCarLink: () -> Unit,
    onOpenCarLinkSettings: () -> Unit,
    onOpenNetworkPicker: () -> Unit,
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
    val endpoints = remember(ips) { NetworkUtils.localNetworkEndpoints() }
    val (primaryUrl, backupUrl) = remember(preferredAddressMode, port, endpoints) {
        NetworkUtils.resolvePreferredCarUrl(preferredAddressMode, port, MdnsResponder.MDNS_HOST, endpoints)
    }
    val backupLabel = if (preferredAddressMode == "mdns") "直连地址" else "固定域名"
    val presetShort = when (virtualPreset) {
        0 -> "自适应"
        1 -> "流畅"
        2 -> "高清"
        3 -> "720P"
        else -> "1080P"
    }
    val fluidStatus = when {
        casting && virtualMode -> "正在副屏投屏 · 已连 $clientCount 台车机"
        casting -> "正在投屏 · 已连 $clientCount 台车机"
        running && clientCount > 0 -> "已连接 $clientCount 台车机"
        running -> "输入请带 http://（勿用 https）· 收藏后不变"
        else -> "点右侧电源开启车机互联"
    }
    val enginePillText = when (shizukuStatus) {
        ShizukuStatus.READY -> "副屏能力已就绪"
        ShizukuStatus.CONNECTING -> "副屏能力启动中..."
        ShizukuStatus.NOT_RUNNING -> "点击开启副屏能力"
        ShizukuStatus.NOT_PAIRED -> "开启副屏能力"
    }

    val headerBlock: @Composable () -> Unit = {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 12.dp, bottom = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                modifier = Modifier.weight(1f)
            ) {
                Text(
                    text = "JY Cast",
                    fontSize = 26.sp,
                    fontFamily = JiduSansFontFamily,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = (-0.4).sp,
                    color = palette.textPrimary
                )
                if (running) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(CircleShape)
                            .background(if (casting) JiyueColors.PurpleLight else JiyueColors.Emerald)
                    )
                }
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
                url = primaryUrl,
                statusLabel = fluidStatus,
                onCopyUrl = { onCopyUrl(primaryUrl) },
                onToggleServer = onToggleServer
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                JiyueTipBox(
                    title = "固定网址与备选地址",
                    tip = "首次在车机浏览器打开请完整输入 $primaryUrl（务必带 http://，不要用 https）。如域名打不开或换了热点，可轻触此处复制备选地址 $backupUrl，或点右侧「切换网络」选网卡与端口。",
                    onClick = {
                        haptics.tick()
                        onCopyUrl(backupUrl)
                    },
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(14.dp))
                        .background(palette.cardSubtle)
                        .padding(horizontal = 12.dp, vertical = 8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "$backupLabel：$backupUrl",
                            fontSize = 11.5.sp,
                            color = palette.textSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = "复制",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JiyueColors.PurpleLight
                        )
                    }
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(14.dp))
                        .background(palette.accentSoft)
                        .clickable {
                            haptics.tick()
                            onOpenNetworkPicker()
                        }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "切换网络",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple
                    )
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                JiyueTipBox(
                    title = "副屏与控车能力",
                    tip = "开启后可在车机独立运行横屏应用，手机照常使用或熄屏省电，且支持车机直接发声与无延迟控屏。",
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
                    title = if (pinEnabled) "安全码保护已开启" else "本地直连",
                    tip = if (pinEnabled) "车机连接前需输入 6 位安全码，点击前往「设置」管理。" else "当前为免密本地直连，适合私人热点；公共 Wi-Fi 建议前往「设置」开启安全码。",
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
                        text = if (pinEnabled) "安全码已开" else "本地直连",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textSecondary,
                        maxLines = 1
                    )
                }
            }
            if (showBatteryHint) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(palette.accentSoft)
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    JiyueLineIcon(
                        glyph = JiyueGlyph.SHIELD,
                        tint = JiyueColors.PurpleLight,
                        size = 15.dp
                    )
                    Text(
                        text = "允许后台运行，切应用不断连",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "去开启",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(palette.cardSubtle)
                            .clickable {
                                haptics.tick()
                                onRequestBatteryOpt()
                            }
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    )
                    Text(
                        text = "×",
                        fontSize = 15.sp,
                        color = palette.textSecondary,
                        modifier = Modifier
                            .clickable { onDismissBatteryHint() }
                            .padding(horizontal = 4.dp)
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
                title = "投屏手机画面",
                subtitle = if (casting && !virtualMode) "正在投屏 · 点此停止" else "实时同步当前屏幕",
                active = casting && !virtualMode,
                badge = if (casting && !virtualMode) "投屏中" else "",
                activeGradient = listOf(JiyueColors.PurpleLight, JiyueColors.Purple),
                tall = true,
                tip = "将手机当前屏幕同步到车机大屏，开启权限后可在车机直接触控操作手机。",
                modifier = Modifier.weight(1f),
                onClick = onToggleMirrorCast
            )
            LuminousControlTile(
                glyph = JiyueGlyph.VIRTUAL_SCREEN,
                title = "独立副屏",
                subtitle = when {
                    casting && virtualMode -> "运行中 · 点此停止"
                    shizukuReady -> "车机横屏 · 手机照常用"
                    else -> "点此开启副屏能力"
                },
                active = casting && virtualMode,
                badge = if (casting && virtualMode) "副屏中" else "",
                activeGradient = listOf(JiyueColors.Purple, JiyueColors.Indigo),
                tall = true,
                tip = "在车机独立打开横屏应用，手机主屏仍可照常使用或熄屏省电，互不打扰。",
                modifier = Modifier.weight(1f),
                onClick = onToggleVirtualCast
            )
        }
    }

    val carLinkBlock: @Composable () -> Unit = {
        val active = carLinkState.active
        val sub = when {
            active && carLinkState.browserConnected -> "车机画面同步中 · 点此断开"
            active -> carLinkState.statusText
            detectedCarLinkAvailable -> "已识别 $detectedCarLinkLabel · 一键互联"
            else -> "支持 OPPO / 三星 / 小米 / vivo / 荣耀原厂车联"
        }
        JiyueSurfaceCard(
            modifier = Modifier
                .fillMaxWidth()
                .clickable {
                    haptics.toggle(!active)
                    onToggleCarLink()
                },
            cornerRadius = 22.dp,
            borderColor = if (active) JiyueColors.PurpleLight.copy(alpha = 0.7f) else palette.border
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Box(
                    modifier = Modifier
                        .size(42.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (active) JiyueColors.Purple else palette.accentSoft),
                    contentAlignment = Alignment.Center
                ) {
                    JiyueLineIcon(
                        glyph = JiyueGlyph.CAR,
                        tint = if (active) Color.White else JiyueColors.PurpleLight,
                        size = 21.dp
                    )
                }
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "原厂手车互联",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textPrimary
                        )
                        if (active) {
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(palette.emeraldSoft)
                                    .padding(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Text(
                                    text = if (carLinkState.browserConnected) "已上屏" else "互联中",
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JiyueColors.Emerald
                                )
                            }
                        }
                    }
                    Text(
                        text = sub,
                        fontSize = 12.sp,
                        color = palette.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .clickable {
                            haptics.tick()
                            onOpenCarLinkSettings()
                        }
                        .padding(horizontal = 12.dp, vertical = 7.dp)
                ) {
                    Text(
                        text = "设置",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textPrimary
                    )
                }
            }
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
                            Text("开启车机控手机或副屏能力，体验更顺手", fontSize = 12.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                            Text("前往「设置 → 权限与副屏」按需开启", fontSize = 11.sp, color = palette.textSecondary)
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
                carLinkBlock()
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
            item { carLinkBlock() }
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
    onUninstallPlugin: (String) -> Unit,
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
        "car" -> "3D"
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
            Text("座舱", fontSize = 26.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
        }
    }

    val themeCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("外观主题", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                val systemDarkNow = isSystemInDarkTheme()
                val themeRows = listOf(
                    listOf(
                        Triple("frost", "雾影琉璃", "frost"),
                        Triple("light", "冰透凝霜", "light")
                    ),
                    listOf(
                        Triple("dark", "曜夜光场", "dark"),
                        Triple("amoled", "纯黑省电", "amoled"),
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
                title = "本地影音库",
                subtitle = if (roots.isEmpty()) "选择手机电影或音乐文件夹" else "已添加 ${roots.size} 个文件夹",
                iconBg = palette.emeraldSoft,
                iconTint = JiyueColors.Emerald,
                statusPill = if (roots.isEmpty()) "去添加" else "${roots.size} 个",
                statusActive = roots.isNotEmpty(),
                tip = "授权手机本地文件夹后，车机可直接播放里面的高清电影和无损音乐，不消耗流量。",
                onClick = { showMediaSheet = true }
            )
        }
    }

    val installedPluginCount = cfg.widgets.count { it.enabled && (it.type == "link" || it.type == "plugin" || (it.type == "custom" && prefs.customSiteConfigured)) }
    val customSitesCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            LuminousListRow(
                glyph = JiyueGlyph.PORTAL,
                title = "扩展与插件",
                subtitle = if (installedPluginCount > 0) "已安装 $installedPluginCount 项扩展" else "按需添加网页应用或导入插件包",
                iconBg = palette.accentSoft,
                iconTint = JiyueColors.PurpleLight,
                statusPill = if (installedPluginCount > 0) "$installedPluginCount 项" else "添加",
                statusActive = installedPluginCount > 0,
                tip = "所有第三方网页与本地离线应用均在此按需安装或卸载，支持导入 .jyplugin.json / .zip / .html 插件包。",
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
            onUninstallPlugin = onUninstallPlugin,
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
    batteryOptIgnored: Boolean,
    onRequestBatteryOpt: () -> Unit,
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
    onReplayOnboarding: () -> Unit,
    onOpenDoc: (String, String) -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val baseUrl = "http://${ips.firstOrNull() ?: "192.168.43.1"}:${prefs.port}"
    val pinUrl = "$baseUrl/?pin=${prefs.accessPin}"
    val compatUrl = if (prefs.pinEnabled && prefs.accessPin.isNotBlank()) "$baseUrl/compat?pin=${prefs.accessPin}" else "$baseUrl/compat"
    val shizukuReady = shizukuStatus == ShizukuStatus.READY

    var showPermissionsSheet by remember { mutableStateOf(false) }
    var showAdvancedSheet by remember { mutableStateOf(false) }

    val shizukuSub = when (shizukuStatus) {
        ShizukuStatus.READY -> "已就绪 · 断网可用"
        ShizukuStatus.CONNECTING -> "正在开启..."
        ShizukuStatus.NOT_RUNNING -> "已配对 · 点击恢复"
        ShizukuStatus.NOT_PAIRED -> "按步骤完成一次配对"
    }
    val shizukuPill = when (shizukuStatus) {
        ShizukuStatus.READY -> "已就绪"
        ShizukuStatus.CONNECTING -> "开启中"
        ShizukuStatus.NOT_RUNNING -> "去恢复"
        ShizukuStatus.NOT_PAIRED -> "去开启"
    }
    val permReadyCount = listOf(shizukuReady, batteryOptIgnored, audioPermGranted, accessibilityReady, overlayPermGranted).count { it }

    val headerBlock: @Composable () -> Unit = {
        Column(modifier = Modifier.padding(top = 12.dp, bottom = 2.dp)) {
            Text("设置", fontSize = 26.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
        }
    }

    // 1. 常用设置（一级直达，零技术词）
    val securityCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                LuminousSwitchRow(
                    title = "访问安全码",
                    subtitle = "连接前需输入 6 位数字",
                    checked = prefs.pinEnabled,
                    onCheckedChange = { enabled ->
                        val pin = prefs.accessPin.ifBlank { SecurityGuard.generatePin(6) }
                        onUpdatePrefs(prefs.copy(pinEnabled = enabled, accessPin = pin))
                    },
                    tip = "开启后车机连接前需输入 6 位安全码，防止公共 Wi-Fi 下被误连。"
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
                            Text("当前安全码", fontSize = 11.sp, color = palette.textSecondary)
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
                                    onCopyText(pinUrl, "已复制带安全码直连链接")
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("复制链接", fontSize = 12.sp) }
                        }
                    }
                }

                LuminousSwitchRow(
                    title = "允许车机触控手机",
                    subtitle = "关闭后车机仅观看画面",
                    checked = prefs.allowRemoteControl,
                    onCheckedChange = { onUpdatePrefs(prefs.copy(allowRemoteControl = it)) },
                    tip = "控制车机是否可以点击或滑动操作手机。"
                )

                LuminousSwitchRow(
                    title = "互联时保持屏幕常亮",
                    subtitle = "避免锁屏导致画面中断",
                    checked = prefs.keepScreenOn,
                    onCheckedChange = { onUpdatePrefs(prefs.copy(keepScreenOn = it)) },
                    tip = "仅在前台互联活跃时生效，退出或断开后自动恢复正常锁屏。"
                )
            }
        }
    }

    // 2. 权限与副屏能力（聚合为清爽入口，按需展开二级抽屉）
    val capabilitiesCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column {
                LuminousListRow(
                    glyph = JiyueGlyph.KEY,
                    title = "权限与副屏能力",
                    subtitle = if (shizukuReady && batteryOptIgnored) "副屏与后台保活已就绪 · 点此管理" else "已开 $permReadyCount / 5 项 · 按需开启",
                    iconBg = if (shizukuReady) palette.emeraldSoft else palette.accentSoft,
                    iconTint = if (shizukuReady) JiyueColors.Emerald else JiyueColors.PurpleLight,
                    statusPill = if (shizukuReady) "已就绪" else "去设置",
                    statusActive = shizukuReady,
                    showDivider = true,
                    tip = "集中管理副屏能力、声音权限、车机触控权限、后台打开应用及副屏画面大小。",
                    onClick = { showPermissionsSheet = true }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.TUNE,
                    title = "高级与问题排查",
                    subtitle = "兼容模式 · 画面测试 · 问题日志",
                    iconBg = palette.cardSubtle,
                    iconTint = palette.iconPrimary,
                    statusPill = "展开",
                    tip = "老款车机画面异常时可获取兼容模式地址，或一键测试画面与导出问题日志。",
                    onClick = { showAdvancedSheet = true }
                )
            }
        }
    }

    // 3. 帮助与关于（极简清爽）
    val helpAndLegalCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column {
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "使用指南",
                    subtitle = "连接步骤与常见问题",
                    iconBg = palette.cyanSoft,
                    iconTint = JiyueColors.Cyan,
                    statusPill = "查看",
                    showDivider = true,
                    tip = "查看连车步骤、音乐与影音玩法及常见问题解答。",
                    onClick = onOpenTutorial
                )
                LuminousListRow(
                    glyph = JiyueGlyph.SUN,
                    title = "重温新手引导",
                    subtitle = "重新体验 4 步快速配置",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    statusPill = "打开",
                    showDivider = true,
                    tip = "随时重新打开首次欢迎引导，快速挑选连车方式与座舱主题。",
                    onClick = onReplayOnboarding
                )
                LuminousListRow(
                    glyph = JiyueGlyph.SHIELD,
                    title = "隐私与协议",
                    subtitle = "全程本地直连 · v${AppMeta.VERSION_NAME}",
                    iconBg = palette.emeraldSoft,
                    iconTint = JiyueColors.Emerald,
                    statusPill = "查看",
                    tip = "JY Cast v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE}) · 全程本地直连，不上传任何数据。",
                    onClick = { onOpenDoc("JY Cast 隐私政策", LegalDocs.PRIVACY_POLICY) }
                )
            }
        }
    }

    val versionCard: @Composable () -> Unit = {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                JiyueLogoBadge(size = 32.dp)
                Text("${AppMeta.APP_NAME} v${AppMeta.VERSION_NAME}", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = palette.textSecondary)
            }
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    "用户协议",
                    fontSize = 12.sp,
                    color = palette.textSecondary,
                    modifier = Modifier.clickable { onOpenDoc("用户服务协议", LegalDocs.TERMS_OF_SERVICE) }
                )
                Text(
                    "开源许可",
                    fontSize = 12.sp,
                    color = palette.textSecondary,
                    modifier = Modifier.clickable { onOpenDoc("开源软件许可", LegalDocs.OPEN_SOURCE_NOTICES) }
                )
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
                capabilitiesCard()
                helpAndLegalCard()
                versionCard()
                Spacer(Modifier.height(14.dp))
            }
        }
    } else {
        LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { headerBlock() }
            item { securityCard() }
            item { capabilitiesCard() }
            item { helpAndLegalCard() }
            item { versionCard() }
            item { Spacer(Modifier.height(10.dp)) }
        }
    }

    // 二级抽屉 1：权限与副屏能力（按需展开，功能零删减）
    if (showPermissionsSheet) {
        AlertDialog(
            onDismissRequest = { showPermissionsSheet = false },
            title = { Text("权限与副屏能力", fontWeight = FontWeight.SemiBold) },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 520.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                        Column {
                            LuminousListRow(
                                glyph = JiyueGlyph.KEY,
                                title = "副屏与控车引擎",
                                subtitle = shizukuSub,
                                iconBg = if (shizukuReady) palette.emeraldSoft else palette.accentSoft,
                                iconTint = if (shizukuReady) JiyueColors.Emerald else JiyueColors.PurpleLight,
                                statusPill = shizukuPill,
                                statusActive = shizukuReady,
                                showDivider = true,
                                tip = "开启后可在车机独立运行横屏应用、车机直接发声与熄灭手机屏省电。",
                                onClick = {
                                    showPermissionsSheet = false
                                    onShizukuAction()
                                }
                            )
                            LuminousListRow(
                                glyph = JiyueGlyph.MOON,
                                title = "投屏时熄灭手机屏",
                                subtitle = if (physicalScreenOff) "已熄屏 · 按电源键点亮" else "省电防烧屏",
                                iconBg = palette.accentSoft,
                                iconTint = JiyueColors.PurpleLight,
                                statusPill = if (physicalScreenOff) "点亮" else "熄屏",
                                statusActive = physicalScreenOff,
                                showDivider = true,
                                tip = "投屏期间关闭手机屏幕显示以省电降温，车机画面与触控不受影响。",
                                onClick = onTogglePhysicalScreen
                            )
                            LuminousListRow(
                                glyph = JiyueGlyph.SHIELD,
                                title = "免重复确认投屏弹窗",
                                subtitle = "跳过每次系统提示框",
                                iconBg = palette.cyanSoft,
                                iconTint = JiyueColors.Cyan,
                                statusPill = "一键开启",
                                showDivider = true,
                                tip = "授权后投屏手机画面时不再每次弹出系统确认框。",
                                onClick = onGrantProjectMedia
                            )
                            LuminousListRow(
                                glyph = JiyueGlyph.SHIELD,
                                title = "后台运行无限制",
                                subtitle = "切应用或锁屏不断连",
                                iconBg = if (batteryOptIgnored) palette.emeraldSoft else palette.accentSoft,
                                iconTint = if (batteryOptIgnored) JiyueColors.Emerald else JiyueColors.PurpleLight,
                                statusPill = if (batteryOptIgnored) "已开启" else "去开启",
                                statusActive = batteryOptIgnored,
                                showDivider = true,
                                tip = "允许 JY Cast 不受系统省电限制，切换导航、微信或手机熄屏时保持车机在线。",
                                onClick = onRequestBatteryOpt
                            )
                            LuminousListRow(
                                glyph = JiyueGlyph.SPEAKER,
                                title = "投屏声音权限",
                                subtitle = "仅传媒体声音 · 不录通话",
                                iconBg = palette.accentSoft,
                                iconTint = JiyueColors.PurpleLight,
                                statusPill = if (audioPermGranted) "已授权" else "去授权",
                                statusActive = audioPermGranted,
                                showDivider = true,
                                tip = "用于将手机音乐与导航声音传到车机音响，不录制麦克风通话。",
                                onClick = onRequestOrManageAudioPerm
                            )
                            LuminousListRow(
                                glyph = JiyueGlyph.KEY,
                                title = "车机触控权限",
                                subtitle = "在车机大屏反向操作手机",
                                iconBg = palette.emeraldSoft,
                                iconTint = JiyueColors.Emerald,
                                statusPill = if (accessibilityReady) "已开启" else "去设置",
                                statusActive = accessibilityReady,
                                showDivider = true,
                                tip = "仅用于把车机屏幕上的点击与滑动同步给手机，不读取任何文字或密码。",
                                onClick = onOpenAccessibility
                            )
                            LuminousListRow(
                                glyph = JiyueGlyph.PORTAL,
                                title = "后台打开应用权限",
                                subtitle = "从车机直接拉起导航与音乐",
                                iconBg = palette.cyanSoft,
                                iconTint = JiyueColors.Cyan,
                                statusPill = if (overlayPermGranted) "已授权" else "去开启",
                                statusActive = overlayPermGranted,
                                tip = "开启后可直接从车机主页一键打开手机里的导航或车载音乐应用。",
                                onClick = onOpenOverlayPerm
                            )
                        }
                    }

                    Text("副屏画面大小", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = palette.textSecondary)
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(999.dp))
                            .background(palette.cardSubtle)
                            .padding(4.dp),
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        val sizeOptions = listOf(160 to "极简", 180 to "紧凑", 200 to "标准", 240 to "大字", 280 to "超大")
                        sizeOptions.forEach { (dpi, label) ->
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
                }
            },
            confirmButton = {
                TextButton(onClick = { showPermissionsSheet = false }) { Text("完成") }
            }
        )
    }

    // 二级抽屉 2：高级与问题排查（按需展开）
    if (showAdvancedSheet) {
        val vpShort = detectedCarViewport?.let { "${it.first}×${it.second}" } ?: "未连接车机"
        AlertDialog(
            onDismissRequest = { showAdvancedSheet = false },
            title = { Text("高级与问题排查", fontWeight = FontWeight.SemiBold) },
            text = {
                JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                    Column {
                        LuminousListRow(
                            glyph = JiyueGlyph.PORTAL,
                            title = "兼容模式地址",
                            subtitle = "老款车机画面异常时使用",
                            iconBg = palette.cardSubtle,
                            iconTint = palette.iconPrimary,
                            statusPill = "复制",
                            showDivider = true,
                            tip = "完整地址：$compatUrl\n个别老款车机浏览器若画面黑屏，打开此地址可自动切换为高兼容模式。",
                            onClick = { onCopyText(compatUrl, "已复制兼容模式地址") }
                        )
                        LuminousListRow(
                            glyph = JiyueGlyph.QUALITY,
                            title = "测试投屏画面",
                            subtitle = if (syntheticMode) "测试画面发送中" else "快速检验车机画面与触控",
                            iconBg = if (syntheticMode) palette.emeraldSoft else palette.cyanSoft,
                            iconTint = if (syntheticMode) JiyueColors.Emerald else JiyueColors.Cyan,
                            statusPill = if (syntheticMode) "停止" else "测试",
                            statusActive = syntheticMode,
                            showDivider = true,
                            tip = "无需额外授权，直接向车机发送测试画面以检查流畅度与屏幕适配。",
                            onClick = onToggleSyntheticDiag
                        )
                        LuminousListRow(
                            glyph = JiyueGlyph.TUNE,
                            title = "导出问题日志",
                            subtitle = "屏幕 $vpShort · ${LogBook.size()} 条记录",
                            iconBg = palette.accentSoft,
                            iconTint = JiyueColors.PurpleLight,
                            statusPill = "导出",
                            tip = "自动隐藏安全码等隐私信息，便于反馈与排查连接问题。",
                            onClick = onShareDiagLog
                        )
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showAdvancedSheet = false }) { Text("关闭") }
            }
        )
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
