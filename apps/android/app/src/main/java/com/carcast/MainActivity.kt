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
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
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
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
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
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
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
import com.carcast.ui.LuminousHeroStageCard
import com.carcast.ui.LuminousLightFieldCanvas
import com.carcast.ui.LuminousListRow
import com.carcast.ui.JiyueColors
import com.carcast.ui.JiyueGlyph
import com.carcast.ui.JiyueLineIcon
import com.carcast.ui.JiyueLogoBadge
import com.carcast.ui.JiyueSurfaceCard
import com.carcast.ui.LocalLuminousPalette
import com.carcast.ui.buildLuminousMaterialScheme
import com.carcast.ui.rememberAnimatedLuminousPalette
import com.carcast.util.LogBook
import com.carcast.util.NetworkUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

class MainActivity : ComponentActivity() {
    companion object {
        val resumeTick = MutableStateFlow(0)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        if (ConfigStore(this).load().advancedModeEnabled) {
            ShizukuManager.init(this)
        }
        setContent {
            CarCastAppRoot()
        }
    }

    override fun onResume() {
        super.onResume()
        resumeTick.value += 1
        if (ConfigStore(this).load().advancedModeEnabled) {
            ShizukuManager.refreshStatus()
        }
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
    var ips by remember { mutableStateOf(NetworkUtils.localIPv4Addresses()) }
    var tab by remember { mutableIntStateOf(0) }

    val running by CarCastServerService.running.collectAsState()
    val casting by CarCastServerService.casting.collectAsState()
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
    val effectiveShizukuReady = prefs.advancedModeEnabled && shizukuStatus == ShizukuStatus.READY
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

    var targetHeight by remember { mutableIntStateOf(800) }
    var targetFps by remember { mutableIntStateOf(60) }
    var audioEnabled by remember { mutableStateOf(true) }
    var controlEnabled by remember { mutableStateOf(true) }
    var virtualPreset by remember { mutableIntStateOf(0) }
    var virtualDpi by remember { mutableIntStateOf(200) }
    var pendingCastAfterPerm by remember { mutableStateOf(false) }
    var activeLegalDoc by remember { mutableStateOf<Pair<String, String>?>(null) }
    var showTutorial by remember { mutableStateOf(false) }
    var showWirelessEngineDialog by remember { mutableStateOf(false) }

    val needsPrivacyConsent = !prefs.privacyAccepted || prefs.privacyPolicyVersion != AppMeta.POLICY_VERSION

    // 实时时钟（与车机 Web 座舱 Flux 大时钟同步）
    var nowTime by remember { mutableStateOf(formatTimeNow()) }
    var nowDate by remember { mutableStateOf(formatDateNow()) }
    LaunchedEffect(Unit) {
        while (true) {
            nowTime = formatTimeNow()
            nowDate = formatDateNow()
            delay(5_000L)
        }
    }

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
        if (!prefs.advancedModeEnabled) return
        ShizukuManager.init(ctx)
        showWirelessEngineDialog = true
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
                LuminousFloatingNavBar(currentTab = tab, onSelect = { tab = it })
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
                    currentTab = tab,
                    running = running,
                    casting = casting,
                    onSelect = { tab = it }
                )
            }

            AnimatedContent(
                modifier = Modifier.weight(1f).fillMaxHeight(),
                targetState = tab,
                transitionSpec = {
                    val forward = targetState >= initialState
                    val enterOffset: (Int) -> Int = { if (forward) it / 16 else -it / 16 }
                    val exitOffset: (Int) -> Int = { if (forward) -it / 24 else it / 24 }
                    (fadeIn(tween(220, easing = FastOutSlowInEasing)) +
                        slideInHorizontally(tween(250, easing = FastOutSlowInEasing), enterOffset))
                        .togetherWith(
                            fadeOut(tween(150)) +
                                slideOutHorizontally(tween(180, easing = FastOutSlowInEasing), exitOffset)
                        )
                },
                label = "tabTransition"
            ) { activeTab ->
                when (activeTab) {
                    0 -> LuminousHomeDashboard(
                        modifier = mod,
                        isExpanded = isExpanded,
                        horizontalPadding = hPad,
                        isDark = isDark,
                        appTheme = prefs.appTheme,
                        advancedMode = prefs.advancedModeEnabled,
                        physicalScreenOff = physicalScreenOff,
                        timeText = nowTime,
                        dateText = nowDate,
                        running = running,
                        casting = casting,
                        virtualMode = virtualMode,
                        virtualDisplayId = virtualDisplayId,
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
                            if (prefs.advancedModeEnabled) {
                                ShizukuManager.refreshStatus()
                                Toast.makeText(ctx, "已刷新网络与内置引擎状态", Toast.LENGTH_SHORT).show()
                            } else {
                                Toast.makeText(ctx, "已刷新局域网地址", Toast.LENGTH_SHORT).show()
                            }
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
                        onCycleQuality = {
                            virtualPreset = (virtualPreset + 1) % 5
                            val (vw, vh, fps, label) = when (virtualPreset) {
                                0 -> Quadruple(1600, 800, 60, "自适应车机零黑边 60fps")
                                1 -> Quadruple(1600, 800, 60, "流畅宽屏 60fps（1600×800）")
                                2 -> Quadruple(1920, 960, 60, "高清宽屏 60fps（1920×960）")
                                3 -> Quadruple(1280, 720, 60, "标准 720P 60fps（1280×720）")
                                else -> Quadruple(1920, 1080, 30, "超清 1080P 30fps（1920×1080）")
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
                            audioEnabled = !audioEnabled
                            val tip = when {
                                casting && !virtualMode -> if (audioEnabled) "已设为网页出声（下次重新开始主屏镜像时生效）" else "已设为静音（当前可在车机「⋯ 更多」随时静音）"
                                audioEnabled -> "已开启投屏声音（由车机网页播放）"
                                else -> "已静音（推荐走车载蓝牙，避免双声回音）"
                            }
                            Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
                        },
                        onOpenAccessibility = { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) },
                        onOpenOverlayPerm = { openOverlayPermissionSettings() },
                        onOpenTutorial = { showTutorial = true },
                        onJumpTab = { tab = it }
                    )

                    1 -> PortalEditorTab(
                        modifier = mod.padding(horizontal = hPad),
                        isExpanded = isExpanded,
                        prefs = prefs,
                        wallpaperFileResolver = { id -> store.wallpaperThumbFileFor(id) },
                        onUpdate = { saveAndNotify(it) },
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
                        onPhotoFrameCommand = { frameAct ->
                            if (!running) {
                                Toast.makeText(ctx, "请先在「智联」页启动车机服务", Toast.LENGTH_SHORT).show()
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
                    )

                    2 -> MediaRootsTab(
                        modifier = mod.padding(horizontal = hPad),
                        isExpanded = isExpanded,
                        roots = prefs.mediaRoots,
                        onAddRoot = { mediaDirLauncher.launch(null) },
                        onRemoveRoot = { id ->
                            saveAndNotify(prefs.copy(mediaRoots = prefs.mediaRoots.filterNot { it.id == id }))
                        }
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
                        onEnableAdvancedMode = {
                            ShizukuManager.init(ctx)
                            saveAndNotify(prefs.copy(advancedModeEnabled = true))
                            Toast.makeText(ctx, "已开启高级实验模式（内置 UID 2000 无线调试引擎）", Toast.LENGTH_LONG).show()
                        },
                        onDisableAdvancedMode = {
                            if (ShizukuManager.physicalScreenOff.value) {
                                ShizukuManager.setPhysicalScreenPower(true)
                            }
                            if (casting && virtualMode) {
                                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                                    action = CarCastServerService.ACTION_STOP_CAST
                                })
                            }
                            saveAndNotify(prefs.copy(advancedModeEnabled = false))
                            Toast.makeText(ctx, "已关闭高级实验模式并隐藏增强引擎选项", Toast.LENGTH_SHORT).show()
                        },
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
            includeAdvanced = prefs.advancedModeEnabled,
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
    advancedMode: Boolean,
    physicalScreenOff: Boolean,
    timeText: String,
    dateText: String,
    running: Boolean,
    casting: Boolean,
    virtualMode: Boolean,
    virtualDisplayId: Int,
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
    onCycleQuality: () -> Unit,
    onToggleAudioAndControl: () -> Unit,
    onOpenAccessibility: () -> Unit,
    onOpenOverlayPerm: () -> Unit,
    onOpenTutorial: () -> Unit,
    onJumpTab: (Int) -> Unit
) {
    val palette = LocalLuminousPalette.current
    val shizukuReady = advancedMode && shizukuStatus == ShizukuStatus.READY
    val primaryUrl = "http://${ips.firstOrNull() ?: "192.168.43.1"}:$port"
    val shizukuSub = when (shizukuStatus) {
        ShizukuStatus.READY -> "内置 UID 2000 硬件级副屏与反控已就绪（免第三方管理器）"
        ShizukuStatus.CONNECTING -> "正在握手激活内置 UID 2000 守护引擎..."
        ShizukuStatus.NOT_RUNNING -> "已配对 · 点此一键无线激活或离线重连"
        ShizukuStatus.NOT_PAIRED -> "内置免装 Shizuku · 点此无线调试配对并激活"
    }
    val shizukuPill = when (shizukuStatus) {
        ShizukuStatus.READY -> "已就绪"
        ShizukuStatus.CONNECTING -> "激活中"
        ShizukuStatus.NOT_RUNNING -> "去激活"
        ShizukuStatus.NOT_PAIRED -> "去配对"
    }
    val presetText = when (virtualPreset) {
        0 -> "自适应零黑边 · ${targetFps}fps"
        1 -> "流畅宽屏 · ${targetFps}fps"
        2 -> "高清宽屏 · ${targetFps}fps"
        3 -> "720P · ${targetFps}fps"
        else -> "1080P · ${targetFps}fps"
    }
    val fluidStatus = when {
        casting && virtualMode -> "车机副屏运行中 · 已连 $clientCount 台（点此复制网址）"
        casting -> "主屏镜像中 · 已连 $clientCount 台（点此复制网址）"
        running -> "服务在线 · 已连 $clientCount 台（点此复制网址）"
        else -> "服务未开启 · 点右侧电源启动互联"
    }
    val themeTag = when (appTheme) {
        "frost" -> "雾影琉璃"
        "light" -> "冰透凝霜"
        "amoled" -> "纯黑 LTPO"
        "system" -> "跟随系统"
        else -> "曜夜光场"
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
                    text = "${Build.MANUFACTURER} · $themeTag · H.264 60fps",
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

    val bannerBlock: @Composable () -> Unit = {
        LuminousFluidBanner(
            running = running,
            casting = casting,
            url = primaryUrl,
            statusLabel = fluidStatus,
            onCopyUrl = { onCopyUrl(primaryUrl) },
            onToggleServer = onToggleServer
        )
    }

    val heroBlock: @Composable () -> Unit = {
        LuminousHeroStageCard(
            timeText = timeText,
            dateText = dateText,
            running = running,
            casting = casting,
            sourceLabel = if (virtualMode) "车机专属副屏" else "手机主屏镜像",
            clientCount = clientCount,
            onClick = { onCopyUrl(primaryUrl) }
        )
    }

    val tilesBlock: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                LuminousControlTile(
                    glyph = JiyueGlyph.MIRROR_CAST,
                    title = "主屏镜像",
                    subtitle = if (casting && !virtualMode) "正在推流 · 点此停止" else "同步手机屏幕与声音",
                    active = casting && !virtualMode,
                    badge = if (casting && !virtualMode) "LIVE" else "60fps",
                    activeGradient = listOf(JiyueColors.PurpleLight, JiyueColors.Purple),
                    tall = true,
                    modifier = Modifier.weight(1f),
                    onClick = onToggleMirrorCast
                )
                if (advancedMode) {
                    LuminousControlTile(
                        glyph = JiyueGlyph.VIRTUAL_SCREEN,
                        title = "车机专属副屏",
                        subtitle = if (casting && virtualMode) "正在输出大屏 · 点此停止" else "手机照常用 · 车机跑横屏",
                        active = casting && virtualMode,
                        badge = if (casting && virtualMode) "LIVE" else "UID 2000",
                        activeGradient = listOf(JiyueColors.Purple, JiyueColors.Indigo),
                        tall = true,
                        modifier = Modifier.weight(1f),
                        onClick = onToggleVirtualCast
                    )
                }
            }
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                LuminousControlTile(
                    glyph = JiyueGlyph.QUALITY,
                    title = "画质与帧率",
                    subtitle = "$presetText · 点此切换",
                    active = false,
                    tall = false,
                    modifier = Modifier.weight(1f),
                    onClick = onCycleQuality
                )
                LuminousControlTile(
                    glyph = JiyueGlyph.SPEAKER,
                    title = "投屏声音",
                    subtitle = if (audioEnabled) "网页出声 · 系统内录" else "已静音 · 推荐走蓝牙",
                    active = audioEnabled,
                    tall = false,
                    modifier = Modifier.weight(1f),
                    onClick = onToggleAudioAndControl
                )
            }
        }
    }

    val errorBlock: @Composable () -> Unit = {
        if (!lastError.isNullOrBlank()) {
            JiyueSurfaceCard(
                modifier = Modifier.fillMaxWidth(),
                cornerRadius = 20.dp,
                borderColor = JiyueColors.Danger.copy(alpha = 0.45f)
            ) {
                Text("⚠️ $lastError", color = JiyueColors.Danger, fontSize = 12.sp, modifier = Modifier.padding(14.dp))
            }
        }
    }

    val permissionsBlock: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = "权限与反控引擎",
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                color = palette.textSecondary,
                modifier = Modifier.padding(start = 6.dp)
            )
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                if (advancedMode) {
                    val showAcc = !shizukuReady && !accessibilityReady
                    val showScreenOff = shizukuReady
                    LuminousListRow(
                        glyph = JiyueGlyph.KEY,
                        title = "内置无线调试引擎（免装 Shizuku）",
                        subtitle = shizukuSub,
                        iconBg = if (shizukuReady) palette.emeraldSoft else palette.accentSoft,
                        iconTint = if (shizukuReady) JiyueColors.Emerald else JiyueColors.PurpleLight,
                        statusPill = shizukuPill,
                        statusActive = shizukuReady,
                        showDivider = showAcc || showScreenOff,
                        onClick = onShizukuAction
                    )
                    if (showScreenOff) {
                        LuminousListRow(
                            glyph = JiyueGlyph.MOON,
                            title = if (physicalScreenOff) "唤醒手机物理屏幕" else "物理熄屏省电防烧屏",
                            subtitle = if (physicalScreenOff) "当前物理屏已关闭，投屏与反控正常运行" else "仅关闭 OLED 屏幕供电，车机画面持续输出",
                            iconBg = palette.accentSoft,
                            iconTint = JiyueColors.PurpleLight,
                            statusPill = if (physicalScreenOff) "已熄屏" else "点此熄屏",
                            statusActive = physicalScreenOff,
                            showDivider = showAcc,
                            onClick = onTogglePhysicalScreen
                        )
                    }
                    if (showAcc) {
                        LuminousListRow(
                            glyph = JiyueGlyph.TUNE,
                            title = "无障碍触摸反控",
                            subtitle = "未激活 Shizuku 时的主屏备选触摸反控",
                            iconBg = palette.cyanSoft,
                            iconTint = JiyueColors.Cyan,
                            statusPill = "去设置",
                            onClick = onOpenAccessibility
                        )
                    }
                } else {
                    LuminousListRow(
                        glyph = JiyueGlyph.TUNE,
                        title = "无障碍触摸反控",
                        subtitle = if (accessibilityReady) "已在系统无障碍中开启，支持车机触摸控制手机" else "开启后可在车机大屏直接触控操作手机",
                        iconBg = if (accessibilityReady) palette.emeraldSoft else palette.cyanSoft,
                        iconTint = if (accessibilityReady) JiyueColors.Emerald else JiyueColors.Cyan,
                        statusPill = if (accessibilityReady) "已就绪" else "去设置",
                        statusActive = accessibilityReady,
                        showDivider = true,
                        onClick = onOpenAccessibility
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.PORTAL,
                        title = "后台拉起车机应用（悬浮窗）",
                        subtitle = if (overlayPermGranted) "已授权 · 车机主屏可直接拉起汽水车载/高德车机版" else "免 Shizuku 从车机主屏一键打开手机里的车机版 App",
                        iconBg = if (overlayPermGranted) palette.emeraldSoft else palette.accentSoft,
                        iconTint = if (overlayPermGranted) JiyueColors.Emerald else JiyueColors.PurpleLight,
                        statusPill = if (overlayPermGranted) "已授权" else "去开启",
                        statusActive = overlayPermGranted,
                        onClick = onOpenOverlayPerm
                    )
                }
            }
        }
    }

    val extensionsBlock: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                text = "座舱服务扩展",
                fontSize = 13.sp,
                fontWeight = FontWeight.Medium,
                color = palette.textSecondary,
                modifier = Modifier.padding(start = 6.dp)
            )
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "自定义车机页面",
                    subtitle = "管理 2032×960 座舱卡片或导入本地 HTML 站点",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    showDivider = true,
                    onClick = { onJumpTab(1) }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.MEDIA,
                    title = "本地影音媒体库",
                    subtitle = "授权手机电影与音乐文件夹，车机 60fps 硬解直播",
                    iconBg = palette.emeraldSoft,
                    iconTint = JiyueColors.Emerald,
                    showDivider = true,
                    onClick = { onJumpTab(2) }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.SHIELD,
                    title = "详细使用教程与上手指南",
                    subtitle = "3 步连车机 · 音乐网页版 · 投屏操控 · 常见问题排查",
                    iconBg = palette.cyanSoft,
                    iconTint = JiyueColors.Cyan,
                    statusPill = "图文教程",
                    onClick = onOpenTutorial
                )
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
                bannerBlock()
                heroBlock()
                errorBlock()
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
                tilesBlock()
                permissionsBlock()
                extensionsBlock()
                Spacer(Modifier.height(14.dp))
            }
        }
    } else {
        LazyColumn(
            modifier = modifier.padding(horizontal = horizontalPadding),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item { headerBlock() }
            item { bannerBlock() }
            item { heroBlock() }
            item { tilesBlock() }
            if (!lastError.isNullOrBlank()) {
                item { errorBlock() }
            }
            item { permissionsBlock() }
            item { extensionsBlock() }
            item { Spacer(Modifier.height(10.dp)) }
        }
    }
}

@Composable
private fun PortalEditorTab(
    modifier: Modifier,
    isExpanded: Boolean,
    prefs: AppPreferences,
    wallpaperFileResolver: (String) -> File?,
    onUpdate: (AppPreferences) -> Unit,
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
    var newTitle by remember { mutableStateOf("") }
    var newUrl by remember { mutableStateOf("https://") }
    val cfg = prefs.portalConfig

    val headerBlock: @Composable () -> Unit = {
        Column(modifier = Modifier.padding(top = 12.dp, bottom = 2.dp)) {
            Text("车机桌面与主题", fontSize = 26.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
            Spacer(Modifier.height(2.dp))
            Text("修改后车机大屏将实时同步生效", fontSize = 12.sp, color = palette.textSecondary)
        }
    }

    val themeAndModeCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("座舱外观主题（App 与车机实时同步）", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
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

                Text("车机首页展示模式", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    val isDash = cfg.portalMode == "dashboard"
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (isDash) JiyueColors.Purple else Color.Transparent)
                            .clickable { onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = "dashboard"))) }
                            .padding(vertical = 9.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            "JY Cast 座舱",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (isDash) Color.White else palette.textSecondary
                        )
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (!isDash) JiyueColors.Purple else Color.Transparent)
                            .clickable { onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = "custom_site"))) }
                            .padding(vertical = 9.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            "自定义 HTML 站点",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (!isDash) Color.White else palette.textSecondary
                        )
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("主屏显示大号时钟", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                        Text("在车机左控制栏展示超大细体时钟", fontSize = 11.sp, color = palette.textSecondary)
                    }
                    Switch(
                        checked = cfg.showClock,
                        colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple),
                        onCheckedChange = { onUpdate(prefs.copy(portalConfig = cfg.copy(showClock = it))) }
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = onImportCustomSite, shape = RoundedCornerShape(999.dp)) { Text("导入 HTML / ZIP 站点") }
                    if (prefs.customSiteConfigured) {
                        OutlinedButton(onClick = onClearCustomSite, shape = RoundedCornerShape(999.dp)) {
                            Text("清除站点", color = JiyueColors.Danger)
                        }
                    }
                }
            }
        }
    }

    val wallpaperCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("车机自定义壁纸与息屏相框（支持视频 / 动态壁纸）", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Text("支持手机相册批量多选照片、MP4 视频壁纸与 GIF 动态壁纸（最多 30 个），车机支持 4 套息屏相框版式与防烧屏护盾", fontSize = 11.5.sp, color = palette.textSecondary)

                Text("可叠加交互特效层（独立叠在照片 / 视频 / 光场壁纸之上）", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                val iaPresetsRow1 = listOf(
                    "none" to "关闭叠加",
                    "weather" to "雨雾擦玻璃",
                    "music" to "RGB 音乐灯"
                )
                val iaPresetsRow2 = listOf(
                    "fluid" to "流体丝绸",
                    "car" to "极越 3D 车模",
                    "html" to "HTML 活壁纸"
                )
                listOf(iaPresetsRow1, iaPresetsRow2).forEach { rowItems ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        rowItems.forEach { (id, label) ->
                            val selected = cfg.interactiveOverlay == id
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(if (selected) JiyueColors.Purple else palette.cardSubtle)
                                    .clickable {
                                        onUpdate(prefs.copy(portalConfig = cfg.copy(interactiveOverlay = id)))
                                    }
                                    .padding(vertical = 9.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    label,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (selected) Color.White else palette.textPrimary,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedButton(onClick = onImportInteractiveHtml, shape = RoundedCornerShape(999.dp)) {
                        Text(
                            if (prefs.interactiveHtmlConfigured) "替换 HTML/ZIP" else "导入 HTML/ZIP",
                            fontSize = 12.sp
                        )
                    }
                    OutlinedButton(onClick = onImportCustomCarModel, shape = RoundedCornerShape(999.dp)) {
                        Text(
                            if (prefs.customCarModelConfigured) "替换极越 GLB" else "导入 3D 车模 (.glb)",
                            fontSize = 12.sp
                        )
                    }
                }
                if (prefs.interactiveHtmlConfigured || prefs.customCarModelConfigured) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        if (prefs.interactiveHtmlConfigured) {
                            OutlinedButton(onClick = onClearInteractiveHtml, shape = RoundedCornerShape(999.dp)) {
                                Text("清除 HTML 包", color = JiyueColors.Danger, fontSize = 11.5.sp)
                            }
                        }
                        if (prefs.customCarModelConfigured) {
                            OutlinedButton(onClick = onClearCustomCarModel, shape = RoundedCornerShape(999.dp)) {
                                Text("清除 GLB 车模", color = JiyueColors.Danger, fontSize = 11.5.sp)
                            }
                        }
                    }
                }
                if (prefs.customCarModelConfigured && prefs.customCarModelName.isNotBlank()) {
                    Text(
                        "已托管自定义 3D 车模：${prefs.customCarModelName}（已开启离线 Draco / Meshopt 秒解码）",
                        fontSize = 11.5.sp,
                        color = palette.textSecondary
                    )
                } else {
                    Text(
                        "3D 车展支持离线 Draco / Meshopt 压缩 .glb（20MB 模型压至 2-3MB 秒开）",
                        fontSize = 11.sp,
                        color = palette.textSecondary
                    )
                }

                Text("经典光场壁纸", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                val wpPresetsRow1 = listOf(
                    "none" to "默认光场",
                    "nebula" to "极越星云",
                    "aurora" to "极地极光"
                )
                val wpPresetsRow2 = listOf(
                    "sunset" to "落日熔金",
                    "ocean" to "深海静谧",
                    "ltpo_stars" to "纯黑星点"
                )
                listOf(wpPresetsRow1, wpPresetsRow2).forEach { rowItems ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        rowItems.forEach { (id, label) ->
                            val selected = cfg.wallpaper == id
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(if (selected) JiyueColors.Purple else palette.cardSubtle)
                                    .clickable {
                                        onUpdate(prefs.copy(portalConfig = cfg.copy(wallpaper = id)))
                                    }
                                    .padding(vertical = 9.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    label,
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (selected) Color.White else palette.textPrimary,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }

                if (prefs.wallpaperAlbum.isNotEmpty()) {
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                "我的相册图集（${prefs.wallpaperAlbum.size} / 30）",
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textPrimary
                            )
                            Text(
                                "点击切换 · 右上角删除",
                                fontSize = 11.sp,
                                color = palette.textSecondary
                            )
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            prefs.wallpaperAlbum.forEach { item ->
                                val isSelected = cfg.wallpaper == "custom" && cfg.activeWallpaperId == item.id
                                WallpaperThumbTile(
                                    item = item,
                                    file = wallpaperFileResolver(item.id),
                                    version = cfg.wallpaperVersion,
                                    selected = isSelected,
                                    onSelect = {
                                        onUpdate(
                                            prefs.copy(
                                                portalConfig = cfg.copy(
                                                    wallpaper = "custom",
                                                    activeWallpaperId = item.id
                                                )
                                            )
                                        )
                                    },
                                    onRemove = { onRemoveWallpaper(item.id) }
                                )
                            }
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Button(
                        onClick = onPickWallpaper,
                        colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text(
                            if (prefs.wallpaperAlbum.isNotEmpty()) "添加照片/视频（${prefs.wallpaperAlbum.size}/30）" else "添加照片 / 视频壁纸（多选）",
                            fontSize = 13.sp
                        )
                    }
                    if (prefs.wallpaperAlbum.isNotEmpty() || prefs.wallpaperConfigured) {
                        if (cfg.wallpaper != "custom" && prefs.wallpaperAlbum.isNotEmpty()) {
                            OutlinedButton(
                                onClick = {
                                    val nextId = cfg.activeWallpaperId.ifBlank { prefs.wallpaperAlbum.first().id }
                                    onUpdate(
                                        prefs.copy(
                                            portalConfig = cfg.copy(
                                                wallpaper = "custom",
                                                activeWallpaperId = nextId
                                            )
                                        )
                                    )
                                },
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("启用图集", fontSize = 12.5.sp) }
                        }
                        OutlinedButton(onClick = onClearWallpaper, shape = RoundedCornerShape(999.dp)) {
                            Text("清空图集", color = JiyueColors.Danger, fontSize = 12.5.sp)
                        }
                    }
                }

                Text("背景压暗蒙层（护眼与防烧屏）", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    val dimOptions = listOf(30 to "清透 30%", 45 to "适中 45%", 65 to "深邃 65%")
                    dimOptions.forEach { (dimVal, dimLabel) ->
                        val selected = when (dimVal) {
                            30 -> cfg.wallpaperDim <= 35
                            45 -> cfg.wallpaperDim in 36..57
                            else -> cfg.wallpaperDim >= 58
                        }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (selected) JiyueColors.Purple else Color.Transparent)
                                .clickable {
                                    onUpdate(prefs.copy(portalConfig = cfg.copy(wallpaperDim = dimVal)))
                                }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                dimLabel,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) Color.White else palette.textSecondary,
                                maxLines = 1
                            )
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("LTPO OLED 防烧屏保护", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                        Text("每分钟离散 ±6px 微移 + 峰值亮度柔和压制（保持 1Hz 省电）", fontSize = 11.sp, color = palette.textSecondary)
                    }
                    Switch(
                        checked = cfg.wallpaperBurnInGuard,
                        colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple),
                        onCheckedChange = {
                            onUpdate(prefs.copy(portalConfig = cfg.copy(wallpaperBurnInGuard = it)))
                        }
                    )
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(1.dp)
                        .background(palette.divider)
                )
                Text("车机「息屏相框」一键遥控", fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Text("驻车休息时一键将车机大屏切入电子相框，支持画廊双屏、满屏轮播与 LTPO 极暗省电", fontSize = 11.sp, color = palette.textSecondary)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Button(
                        onClick = { onPhotoFrameCommand("enter") },
                        colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text("开启息屏相框", fontSize = 12.5.sp)
                    }
                    OutlinedButton(
                        onClick = { onPhotoFrameCommand("next") },
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text("下一张", fontSize = 12.5.sp)
                    }
                    OutlinedButton(
                        onClick = { onPhotoFrameCommand("exit") },
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text("退出相框", fontSize = 12.5.sp)
                    }
                }
            }
        }
    }

    val widgetRowCard: @Composable (PortalWidget) -> Unit = { widget ->
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
            Row(
                modifier = Modifier.padding(horizontal = 16.dp, vertical = 12.dp).fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Switch(
                    checked = widget.enabled,
                    colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple),
                    onCheckedChange = { checked ->
                        val next = cfg.widgets.map { if (it.id == widget.id) it.copy(enabled = checked) else it }
                        onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = next)))
                    }
                )
                Column(modifier = Modifier.weight(1f).padding(horizontal = 12.dp)) {
                    Text(widget.title, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                    Text(widget.url ?: widget.subtitle, fontSize = 12.sp, color = palette.textSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                if (widget.type == "link") {
                    OutlinedButton(
                        onClick = {
                            val next = cfg.widgets.filterNot { it.id == widget.id }
                            onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = next)))
                        },
                        shape = RoundedCornerShape(999.dp)
                    ) { Text("移除", color = JiyueColors.Danger, fontSize = 12.sp) }
                }
            }
        }
    }

    val addWidgetCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("添加座舱快捷卡片", fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Text("快捷预设（点击填充后可微调网址）：", fontSize = 11.5.sp, color = palette.textSecondary)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    val presets = listOf(
                        "Apple Music" to "https://music.apple.com/cn/new",
                        "B站" to "https://m.bilibili.com",
                        "喜马拉雅" to "https://m.ximalaya.com",
                        "网易云" to "https://music.163.com",
                        "Jellyfin" to "http://192.168.1.2:8096"
                    )
                    presets.forEach { (presetName, presetUrl) ->
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(palette.cardSubtle)
                                .clickable {
                                    newTitle = presetName
                                    newUrl = presetUrl
                                }
                                .padding(horizontal = 12.dp, vertical = 7.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(presetName, fontSize = 11.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary, maxLines = 1)
                        }
                    }
                }
                OutlinedTextField(value = newTitle, onValueChange = { newTitle = it }, label = { Text("卡片名称") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(value = newUrl, onValueChange = { newUrl = it }, label = { Text("网址（支持自建 Emby / Jellyfin / AList / 移动版站点）") }, modifier = Modifier.fillMaxWidth())
                Button(
                    onClick = {
                        if (newTitle.isNotBlank()) {
                            val nextOrder = (cfg.widgets.maxOfOrNull { it.order } ?: -1) + 1
                            val item = PortalWidget(
                                id = "link_${UUID.randomUUID().toString().take(6)}",
                                type = "link",
                                title = newTitle.trim(),
                                subtitle = newUrl.removePrefix("https://").removePrefix("http://"),
                                url = newUrl.trim(),
                                color = "#6B21D9",
                                enabled = true,
                                order = nextOrder
                            )
                            onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = cfg.widgets + item)))
                            newTitle = ""
                            newUrl = "https://"
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp)
                ) { Text("添加到车机主页") }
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
                    .weight(0.46f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                headerBlock()
                themeAndModeCard()
                wallpaperCard()
                Spacer(Modifier.height(14.dp))
            }
            LazyColumn(
                modifier = Modifier
                    .weight(0.54f)
                    .fillMaxHeight(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item { Spacer(Modifier.height(12.dp)) }
                items(cfg.widgets.sortedBy { it.order }, key = { it.id }) { widget ->
                    widgetRowCard(widget)
                }
                item { addWidgetCard() }
                item { Spacer(Modifier.height(14.dp)) }
            }
        }
    } else {
        LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { headerBlock() }
            item { themeAndModeCard() }
            item { wallpaperCard() }
            items(cfg.widgets.sortedBy { it.order }, key = { it.id }) { widget ->
                widgetRowCard(widget)
            }
            item { addWidgetCard() }
            item { Spacer(Modifier.height(10.dp)) }
        }
    }
}

@Composable
private fun MediaRootsTab(
    modifier: Modifier,
    isExpanded: Boolean,
    roots: List<MediaRootConfig>,
    onAddRoot: () -> Unit,
    onRemoveRoot: (String) -> Unit
) {
    val palette = LocalLuminousPalette.current

    val headerBlock: @Composable () -> Unit = {
        Column(modifier = Modifier.padding(top = 12.dp, bottom = 2.dp)) {
            Text("本地影音库", fontSize = 26.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
            Spacer(Modifier.height(2.dp))
            Text("局域网原画直放，车机 60fps 流畅播放电影与无损音乐", fontSize = 12.sp, color = palette.textSecondary)
        }
    }

    val addTileBlock: @Composable () -> Unit = {
        LuminousControlTile(
            glyph = JiyueGlyph.FOLDER,
            title = "添加本地电影 / 无损音乐目录",
            subtitle = "点击通过系统文件授权添加文件夹",
            active = true,
            tall = false,
            modifier = Modifier.fillMaxWidth(),
            onClick = onAddRoot
        )
    }

    val emptyCardBlock: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Text(
                "尚未添加目录，点击上方按钮即可授权手机本地视频或音乐文件夹。",
                color = palette.textSecondary,
                fontSize = 13.sp,
                modifier = Modifier.padding(18.dp)
            )
        }
    }

    val rootRowCard: @Composable (MediaRootConfig) -> Unit = { root ->
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
            Row(
                modifier = Modifier.padding(16.dp).fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(38.dp)
                        .clip(RoundedCornerShape(12.dp))
                        .background(palette.accentSoft),
                    contentAlignment = Alignment.Center
                ) {
                    JiyueLineIcon(JiyueGlyph.FOLDER, tint = JiyueColors.PurpleLight, size = 20.dp)
                }
                Spacer(Modifier.width(12.dp))
                Text(root.name, modifier = Modifier.weight(1f), fontWeight = FontWeight.Medium, color = palette.textPrimary)
                OutlinedButton(onClick = { onRemoveRoot(root.id) }, shape = RoundedCornerShape(999.dp)) {
                    Text("移除", color = JiyueColors.Danger, fontSize = 12.sp)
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
                    .weight(0.44f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                headerBlock()
                addTileBlock()
                JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text("局域网原画硬解直放", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                        Text(
                            "支持 MP4 / MKV / MOV 高码率电影与 FLAC / WAV / MP3 无损音频，支持 HTTP 206 分段快进，完全不消耗流量。",
                            fontSize = 12.sp,
                            lineHeight = 18.sp,
                            color = palette.textSecondary
                        )
                    }
                }
                Spacer(Modifier.height(14.dp))
            }
            LazyColumn(
                modifier = Modifier
                    .weight(0.56f)
                    .fillMaxHeight(),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                item { Spacer(Modifier.height(12.dp)) }
                if (roots.isEmpty()) {
                    item { emptyCardBlock() }
                } else {
                    items(roots, key = { it.id }) { root -> rootRowCard(root) }
                }
                item { Spacer(Modifier.height(14.dp)) }
            }
        }
    } else {
        LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { headerBlock() }
            item { addTileBlock() }
            if (roots.isEmpty()) {
                item { emptyCardBlock() }
            } else {
                items(roots, key = { it.id }) { root -> rootRowCard(root) }
            }
            item { Spacer(Modifier.height(10.dp)) }
        }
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
    onEnableAdvancedMode: () -> Unit,
    onDisableAdvancedMode: () -> Unit,
    onShizukuAction: () -> Unit,
    onTogglePhysicalScreen: () -> Unit,
    onGrantProjectMedia: () -> Unit,
    onSelectVirtualDpi: (Int) -> Unit,
    onCopyText: (String, String) -> Unit,
    onOpenTutorial: () -> Unit,
    onOpenDoc: (String, String) -> Unit
) {
    val ctx = LocalContext.current
    val palette = LocalLuminousPalette.current
    val baseUrl = "http://${ips.firstOrNull() ?: "192.168.43.1"}:${prefs.port}"
    val pinUrl = "$baseUrl/?pin=${prefs.accessPin}"
    val shizukuReady = prefs.advancedModeEnabled && shizukuStatus == ShizukuStatus.READY

    var versionTapCount by remember { mutableIntStateOf(0) }
    var lastVersionTapMs by remember { mutableStateOf(0L) }

    val shizukuSub = when (shizukuStatus) {
        ShizukuStatus.READY -> "内置 UID 2000 守护已就绪（关闭无线调试与断网仍可用）"
        ShizukuStatus.CONNECTING -> "正在握手激活内置 UID 2000 守护引擎..."
        ShizukuStatus.NOT_RUNNING -> "已配对 · 点此一键无线激活或离线重连"
        ShizukuStatus.NOT_PAIRED -> "免装 Shizuku · 点此通过系统无线调试配对"
    }
    val shizukuPill = when (shizukuStatus) {
        ShizukuStatus.READY -> "已就绪"
        ShizukuStatus.CONNECTING -> "激活中"
        ShizukuStatus.NOT_RUNNING -> "去激活"
        ShizukuStatus.NOT_PAIRED -> "去配对"
    }

    val headerBlock: @Composable () -> Unit = {
        Column(modifier = Modifier.padding(top = 12.dp, bottom = 2.dp)) {
            Text("我的与安全", fontSize = 26.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
            Spacer(Modifier.height(2.dp))
            Text("连接保护 · 权限管理 · 指南协议与版本信息", fontSize = 12.sp, color = palette.textSecondary)
        }
    }

    val securityCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("6 位局域网访问安全码", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                        Text("公共 Wi-Fi 下强烈建议开启，输错 5 次锁定 30 秒", fontSize = 11.5.sp, color = palette.textSecondary)
                    }
                    Switch(
                        checked = prefs.pinEnabled,
                        colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple),
                        onCheckedChange = { enabled ->
                            val pin = prefs.accessPin.ifBlank { SecurityGuard.generatePin(6) }
                            onUpdatePrefs(prefs.copy(pinEnabled = enabled, accessPin = pin))
                        }
                    )
                }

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
                                onClick = { onUpdatePrefs(prefs.copy(accessPin = SecurityGuard.generatePin(6))) },
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("换码", fontSize = 12.sp) }
                            Button(
                                onClick = { onCopyText(pinUrl, "已复制免输直连安全链接") },
                                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("复制直连", fontSize = 12.sp) }
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("允许车机大屏触控手机", fontSize = 14.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                        Text("关闭后车机只能观看画面，无法点击操作手机", fontSize = 11.5.sp, color = palette.textSecondary)
                    }
                    Switch(
                        checked = prefs.allowRemoteControl,
                        colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple),
                        onCheckedChange = { onUpdatePrefs(prefs.copy(allowRemoteControl = it)) }
                    )
                }

                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("投屏与服务在线时保持屏幕常亮", fontSize = 14.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                        Text("仅 App 前台运行且连接活跃时生效，退出或断开自动恢复系统锁屏", fontSize = 11.5.sp, color = palette.textSecondary)
                    }
                    Switch(
                        checked = prefs.keepScreenOn,
                        colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple),
                        onCheckedChange = { onUpdatePrefs(prefs.copy(keepScreenOn = it)) }
                    )
                }
            }
        }
    }

    val diagCard: @Composable () -> Unit = {
        val vpDesc = detectedCarViewport?.let { "已探测车机视口 ${it.first}×${it.second}" } ?: "车机连入投屏页后自动探测真实分辨率"
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("车机连接诊断与脱敏日志", fontSize = 13.sp, fontWeight = FontWeight.Medium, color = palette.textSecondary, modifier = Modifier.padding(start = 6.dp))
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                LuminousListRow(
                    glyph = JiyueGlyph.QUALITY,
                    title = "发送 60fps 合成诊断画面",
                    subtitle = if (syntheticMode) "正在推送自检测试图 · 可在车机校验帧率与触控落点" else "免录屏授权与无线调试，一键验证车机硬解流畅度与零黑边",
                    iconBg = if (syntheticMode) palette.emeraldSoft else palette.cyanSoft,
                    iconTint = if (syntheticMode) JiyueColors.Emerald else JiyueColors.Cyan,
                    statusPill = if (syntheticMode) "停止测试" else "开始测试",
                    statusActive = syntheticMode,
                    showDivider = true,
                    onClick = onToggleSyntheticDiag
                )
                LuminousListRow(
                    glyph = JiyueGlyph.TUNE,
                    title = "查看与导出脱敏诊断日志",
                    subtitle = "$vpDesc · 当前缓冲 ${LogBook.size()} 条（已自动屏蔽安全码）",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    statusPill = "导出日志",
                    showDivider = true,
                    onClick = onShareDiagLog
                )
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "老旧车机兼容模式直达地址",
                    subtitle = "$baseUrl/compat（无 WebRTC / 老旧车机浏览器自动降级入口）",
                    iconBg = palette.cardSubtle,
                    iconTint = palette.iconPrimary,
                    statusPill = "复制地址",
                    onClick = {
                        val compatUrl = if (prefs.pinEnabled && prefs.accessPin.isNotBlank()) "$baseUrl/compat?pin=${prefs.accessPin}" else "$baseUrl/compat"
                        onCopyText(compatUrl, "已复制兼容模式直达地址")
                    }
                )
            }
        }
    }

    val advancedCard: @Composable () -> Unit = {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                "高级实验模式（内置 UID 2000 无线调试引擎）",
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
                        onClick = onShizukuAction
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.MOON,
                        title = "真·物理熄屏防烧屏",
                        subtitle = if (physicalScreenOff) "已关闭物理屏幕供电（按电源键或停止投屏自动唤醒）" else "投屏时关闭手机屏幕供电省电，画面与反控不受影响",
                        iconBg = palette.accentSoft,
                        iconTint = JiyueColors.PurpleLight,
                        statusPill = if (physicalScreenOff) "点击唤醒" else "点击熄屏",
                        statusActive = physicalScreenOff,
                        showDivider = true,
                        onClick = onTogglePhysicalScreen
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.SHIELD,
                        title = "免重复确认录屏授权",
                        subtitle = "开启后主屏镜像不再每次弹出系统录屏确认框",
                        iconBg = palette.cyanSoft,
                        iconTint = JiyueColors.Cyan,
                        statusPill = "一键授权",
                        statusActive = false,
                        showDivider = true,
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
                                        .clickable { onSelectVirtualDpi(dpi) }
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
                            "车机主屏已解锁：一键原生导航、免投屏控手机音乐、车机/HD 应用直达与物理熄屏。",
                            fontSize = 11.5.sp,
                            color = palette.textSecondary
                        )
                        OutlinedButton(
                            onClick = onDisableAdvancedMode,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("关闭高级实验模式并隐藏增强引擎", color = JiyueColors.Danger, fontSize = 12.5.sp)
                        }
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
                    subtitle = "仅用于投屏时向车机传声，绝不录制麦克风通话",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    statusPill = if (audioPermGranted) "已授权" else "去授权",
                    statusActive = audioPermGranted,
                    showDivider = true,
                    onClick = onRequestOrManageAudioPerm
                )
                LuminousListRow(
                    glyph = JiyueGlyph.KEY,
                    title = "无障碍触摸反控权限",
                    subtitle = "仅注入点击与滑动坐标，不读取屏幕文字与密码",
                    iconBg = palette.emeraldSoft,
                    iconTint = JiyueColors.Emerald,
                    statusPill = if (accessibilityReady) "已开启" else "去设置",
                    statusActive = accessibilityReady,
                    showDivider = true,
                    onClick = onOpenAccessibility
                )
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "悬浮窗 / 后台弹出界面权限",
                    subtitle = "免激活增强引擎也能从车机主屏拉起汽水车载版、高德车机版等应用",
                    iconBg = palette.cyanSoft,
                    iconTint = JiyueColors.Cyan,
                    statusPill = if (overlayPermGranted) "已授权" else "去开启",
                    statusActive = overlayPermGranted,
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
                    subtitle = if (prefs.advancedModeEnabled) "7 大章节：连车机、音乐网页、投屏、FAQ 与高级玩法" else "6 大章节：3 步连车机、音乐网页、投屏操控与 FAQ",
                    iconBg = palette.cyanSoft,
                    iconTint = JiyueColors.Cyan,
                    statusPill = "查看教程",
                    showDivider = true,
                    onClick = onOpenTutorial
                )
                LuminousListRow(
                    glyph = JiyueGlyph.SHIELD,
                    title = "隐私政策",
                    subtitle = "100% 本地局域网直连 · 零云端上传 · 版本 ${AppMeta.POLICY_VERSION}",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    showDivider = true,
                    onClick = { onOpenDoc("JY Cast 隐私政策", LegalDocs.PRIVACY_POLICY) }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.TUNE,
                    title = "用户服务协议与行车安全须知",
                    subtitle = "驻车使用规范、网络安全提醒与免责条款",
                    iconBg = palette.emeraldSoft,
                    iconTint = JiyueColors.Emerald,
                    showDivider = true,
                    onClick = { onOpenDoc("用户服务协议与行车安全", LegalDocs.TERMS_OF_SERVICE) }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.FOLDER,
                    title = "第三方开源软件许可",
                    subtitle = if (prefs.advancedModeEnabled) "WebRTC · Ktor · LibADB · Conscrypt · Jetpack Compose" else "WebRTC · Ktor · Jetpack Compose · Vite",
                    iconBg = palette.cardSubtle,
                    iconTint = palette.iconPrimary,
                    onClick = { onOpenDoc("第三方开源软件许可", LegalDocs.OPEN_SOURCE_NOTICES) }
                )
            }
        }
    }

    val versionCard: @Composable () -> Unit = {
        JiyueSurfaceCard(
            modifier = Modifier
                .fillMaxWidth()
                .clickable {
                    if (prefs.advancedModeEnabled) {
                        Toast.makeText(ctx, "高级实验模式已开启，可在上方卡片管理或关闭", Toast.LENGTH_SHORT).show()
                    } else {
                        val now = System.currentTimeMillis()
                        if (now - lastVersionTapMs > 3_000L) versionTapCount = 0
                        lastVersionTapMs = now
                        versionTapCount += 1
                        val remaining = 5 - versionTapCount
                        if (remaining <= 0) {
                            versionTapCount = 0
                            onEnableAdvancedMode()
                        } else if (versionTapCount >= 2) {
                            Toast.makeText(ctx, "再连点 $remaining 次开启高级实验模式", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
        ) {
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
                        "版本 v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE})" +
                            if (prefs.advancedModeEnabled) " · 高级模式" else "",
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
                securityCard()
                diagCard()
                if (prefs.advancedModeEnabled) {
                    advancedCard()
                }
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
                helpAndLegalCard()
                versionCard()
                Spacer(Modifier.height(14.dp))
            }
        }
    } else {
        LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { headerBlock() }
            item { securityCard() }
            item { diagCard() }
            if (prefs.advancedModeEnabled) {
                item { advancedCard() }
            }
            item { permissionsCard() }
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
    val chapters = remember(includeAdvanced) { LegalDocs.tutorialChapters(includeAdvanced) }
    var selectedIdx by remember { mutableIntStateOf(0) }
    val active = chapters[selectedIdx.coerceIn(0, chapters.lastIndex)]
    val bodyScroll = rememberScrollState()

    LaunchedEffect(selectedIdx) {
        bodyScroll.scrollTo(0)
    }

    val chapterContentBlock: @Composable (Modifier) -> Unit = { contentMod ->
        Column(
            modifier = contentMod.verticalScroll(bodyScroll),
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

    AlertDialog(
        modifier = if (isExpanded) Modifier.fillMaxWidth(0.88f).widthIn(max = 720.dp) else Modifier,
        properties = DialogProperties(usePlatformDefaultWidth = !isExpanded),
        onDismissRequest = onDismiss,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "JY Cast 详细使用教程",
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
                                    .clickable { selectedIdx = idx }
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
                                    .clickable { selectedIdx = idx }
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
                    chapterContentBlock(Modifier.weight(1f).fillMaxHeight())
                }
            } else {
                chapterContentBlock(Modifier.fillMaxWidth().height(430.dp))
            }
        },
        dismissButton = {
            Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (selectedIdx > 0) {
                    TextButton(onClick = { selectedIdx -= 1 }) { Text("上一章") }
                }
                if (selectedIdx < chapters.lastIndex) {
                    TextButton(onClick = { selectedIdx += 1 }) { Text("下一章") }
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
private fun WallpaperThumbTile(
    item: WallpaperItem,
    file: File?,
    version: Long,
    selected: Boolean,
    onSelect: () -> Unit,
    onRemove: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptic = LocalHapticFeedback.current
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
                haptic.performHapticFeedback(HapticFeedbackType.TextHandleMove)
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

private fun formatTimeNow(): String = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())

private fun formatDateNow(): String {
    val sdf = SimpleDateFormat("M月d日 · EEEE", Locale.CHINA)
    return sdf.format(Date())
}

private fun queryDisplayName(context: Context, uri: Uri): String? {
    context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) return cursor.getString(0)
    }
    return null
}
