package com.carcast

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.StatusBarManager
import android.bluetooth.BluetoothManager
import android.content.ClipData
import android.content.ClipboardManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.BitmapFactory
import android.graphics.drawable.Icon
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
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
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
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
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
import com.carcast.server.CarBluetoothReceiver
import com.carcast.server.CarCastServerService
import com.carcast.server.JyCastTileService
import com.carcast.security.AppMeta
import com.carcast.security.HelpQuickAction
import com.carcast.security.LegalDocs
import com.carcast.security.SecurityGuard
import com.carcast.shell.BuiltInAdbEngine
import com.carcast.shell.BuiltInWirelessEngineDialog
import com.carcast.shizuku.ShizukuManager
import com.carcast.shizuku.ShizukuStatus
import com.carcast.ui.HelpCenterSheet
import com.carcast.ui.JiyueBottomSheet
import com.carcast.ui.LuminousCircleIconButton
import com.carcast.ui.LuminousConnectionHubCard
import com.carcast.ui.LuminousControlTile
import com.carcast.ui.LuminousFloatingNavBar
import com.carcast.ui.LuminousFluidBanner
import com.carcast.ui.MiniCockpitPreviewCard
import com.carcast.ui.LuminousFoldableNavRail
import com.carcast.ui.LuminousLightFieldCanvas
import com.carcast.ui.LuminousListRow
import com.carcast.ui.LuminousSwitchRow
import com.carcast.ui.JiduSansFontFamily
import com.carcast.ui.AppUpdateSheet
import com.carcast.ui.BlackoutShieldActivity
import com.carcast.ui.CarLinkSettingsDialog
import com.carcast.ui.LocalLuminousToaster
import com.carcast.ui.LuminousToastOverlay
import com.carcast.ui.LuminousToastTone
import com.carcast.ui.SeamlessConnectSheet
import com.carcast.ui.rememberLuminousToastController
import com.carcast.update.AppUpdateManager
import com.carcast.update.AppUpdatePolicy
import com.carcast.update.InstallLaunchResult
import com.carcast.update.UpdateUiState
import com.carcast.ui.NetworkAddressDialog
import com.carcast.ui.JiyueColors
import com.carcast.ui.JiyueGlyph
import com.carcast.ui.JiyueLineIcon
import com.carcast.ui.JiyueLogoBadge
import com.carcast.ui.JiyuePillButton
import com.carcast.ui.JiyuePillStyle
import com.carcast.ui.JiyueSurfaceCard
import com.carcast.ui.JiyueTipBox
import com.carcast.ui.JyOnboardingOverlay
import com.carcast.ui.LocalLuminousPalette
import com.carcast.ui.Pixel3DPopOutIcon
import com.carcast.ui.buildLuminousMaterialScheme
import com.carcast.ui.buildLuminousTypography
import com.carcast.ui.glyphToPixel3DAsset
import com.carcast.ui.pixelTileShadow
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
        val btWakeTick = MutableStateFlow(0)
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        ShizukuManager.init(this)
        consumeWakeIntent(intent)
        setContent {
            CarCastAppRoot()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        consumeWakeIntent(intent)
    }

    private fun consumeWakeIntent(intent: Intent?) {
        if (intent?.getBooleanExtra("autoStartFromBt", false) == true) {
            intent.removeExtra("autoStartFromBt")
            btWakeTick.value += 1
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
    val isPixel3d = prefs.appTheme == "pixel3d"
    val isAmoled = prefs.appTheme == "amoled"
    val isDark = when (prefs.appTheme) {
        "light" -> false
        "pixel3d" -> systemDark
        "system" -> systemDark
        else -> true // "dark" | "amoled" | "frost"
    }
    val palette = rememberAnimatedLuminousPalette(isDark = isDark, isAmoled = isAmoled, isPixel3d = isPixel3d)
    val toaster = rememberLuminousToastController()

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

    CompositionLocalProvider(
        LocalLuminousPalette provides palette,
        LocalLuminousToaster provides toaster
    ) {
        MaterialTheme(
            colorScheme = buildLuminousMaterialScheme(palette),
            typography = buildLuminousTypography()
        ) {
            Box(modifier = Modifier.fillMaxSize()) {
                // 与车机 Web 座舱 1:1 对应的光场弥散背景画布
                LuminousLightFieldCanvas(palette = palette)
                CarCastMainScreen(
                    prefs = prefs,
                    isDark = isDark,
                    store = store,
                    onPrefsChanged = { prefs = it }
                )
                LuminousToastOverlay(
                    controller = toaster,
                    modifier = Modifier.align(Alignment.TopCenter)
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
    val toaster = LocalLuminousToaster.current
    fun showTip(text: String, tone: LuminousToastTone = LuminousToastTone.INFO) {
        toaster.show(text, tone)
    }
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
    val blackoutActive by BlackoutShieldActivity.active.collectAsState()
    val effectiveScreenOff = physicalScreenOff || blackoutActive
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
            showTip("请在系统应用设置中将耗电管理设为「不受限制」", LuminousToastTone.WARN)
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
    var showNetworkBillboard by remember { mutableStateOf(false) }
    var showSeamlessSheet by remember { mutableStateOf(false) }
    var pendingEnableBtAuto by remember { mutableStateOf(false) }
    var bondedBtDevices by remember { mutableStateOf<List<Pair<String, String>>>(emptyList()) }
    var autoStartConsumed by remember { mutableStateOf(false) }
    val btWakeTick by MainActivity.btWakeTick.collectAsState()
    val hasBtPermission = remember(resumeTick, permRefreshKey) {
        CarBluetoothReceiver.hasBluetoothConnectPermission(ctx)
    }
    var showUpdateSheet by remember { mutableStateOf(false) }
    val updateState by AppUpdateManager.state.collectAsState()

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

    @SuppressLint("MissingPermission")
    fun refreshBondedBluetoothDevices() {
        if (!CarBluetoothReceiver.hasBluetoothConnectPermission(ctx)) {
            bondedBtDevices = emptyList()
            return
        }
        val list = runCatching {
            val bm = ctx.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
            bm?.adapter?.bondedDevices
                ?.mapNotNull { dev ->
                    val addr = dev.address?.takeIf { it.isNotBlank() } ?: return@mapNotNull null
                    val name = dev.name?.takeIf { it.isNotBlank() } ?: addr
                    addr to name
                }
                ?.distinctBy { it.first.uppercase() }
                .orEmpty()
        }.getOrDefault(emptyList())
        bondedBtDevices = list
    }

    val btPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        permRefreshKey += 1
        if (granted) {
            refreshBondedBluetoothDevices()
            if (pendingEnableBtAuto) {
                pendingEnableBtAuto = false
                saveAndNotify(prefs.copy(autoStartOnCarBluetooth = true))
            }
            showTip("已开启蓝牙感应权限，可选择爱车蓝牙", LuminousToastTone.SUCCESS)
        } else {
            pendingEnableBtAuto = false
            showTip("未授予附近设备权限，无法自动感应爱车蓝牙", LuminousToastTone.WARN)
        }
    }

    fun requestBluetoothConnectPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            refreshBondedBluetoothDevices()
            if (pendingEnableBtAuto) {
                pendingEnableBtAuto = false
                saveAndNotify(prefs.copy(autoStartOnCarBluetooth = true))
            }
            return
        }
        if (CarBluetoothReceiver.hasBluetoothConnectPermission(ctx)) {
            refreshBondedBluetoothDevices()
            if (pendingEnableBtAuto) {
                pendingEnableBtAuto = false
                saveAndNotify(prefs.copy(autoStartOnCarBluetooth = true))
            }
        } else {
            btPermLauncher.launch(Manifest.permission.BLUETOOTH_CONNECT)
        }
    }

    fun requestAddQuickTile() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val sbm = ctx.getSystemService(StatusBarManager::class.java)
            if (sbm != null) {
                runCatching {
                    sbm.requestAddTileService(
                        ComponentName(ctx, JyCastTileService::class.java),
                        "JY Cast",
                        Icon.createWithResource(ctx, R.drawable.ic_qs_jycast),
                        ctx.mainExecutor
                    ) { resultCode ->
                        val msg = when (resultCode) {
                            StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ADDED -> "已添加「JY Cast」到状态栏快捷开关"
                            StatusBarManager.TILE_ADD_REQUEST_RESULT_TILE_ALREADY_ADDED -> "状态栏快捷开关里已经有「JY Cast」了"
                            else -> "已取消添加，也可以在状态栏编辑里手动拖入"
                        }
                        showTip(msg, LuminousToastTone.INFO)
                    }
                    return
                }
            }
        }
        showTip("下拉手机状态栏点编辑，将「JY Cast」拖入常用开关即可", LuminousToastTone.INFO)
    }

    fun openNetworkSettings(preferHotspot: Boolean) {
        val candidates = if (preferHotspot) {
            listOf(
                Intent().setClassName("com.android.settings", "com.android.settings.TetherSettings"),
                Intent("android.settings.TETHER_SETTINGS"),
                Intent(Settings.ACTION_WIRELESS_SETTINGS)
            )
        } else {
            listOf(
                Intent(Settings.ACTION_WIFI_SETTINGS),
                Intent(Settings.ACTION_WIRELESS_SETTINGS)
            )
        }
        for (intent in candidates) {
            val ok = runCatching {
                ctx.startActivity(intent)
                true
            }.getOrDefault(false)
            if (ok) return
        }
        showTip("请前往系统设置开启手机热点或连接车机 Wi-Fi", LuminousToastTone.WARN)
    }

    // 进应用即就绪 + 蓝牙通知一键唤醒：已同意协议且尚未启动时自动拉起本地服务（本次手动关闭后不再重复弹起）
    LaunchedEffect(needsPrivacyConsent, btWakeTick) {
        if (needsPrivacyConsent) return@LaunchedEffect
        val shouldStart = btWakeTick > 0 || (!autoStartConsumed && prefs.autoStartOnAppOpen)
        if (shouldStart) {
            autoStartConsumed = true
            if (!running) {
                runCatching {
                    ContextCompat.startForegroundService(
                        ctx,
                        Intent(ctx, CarCastServerService::class.java).apply {
                            action = CarCastServerService.ACTION_START_SERVER
                        }
                    )
                }
            }
        }
    }

    val seamlessSummary = remember(
        prefs.autoStartOnAppOpen,
        prefs.autoStartOnCarBluetooth,
        prefs.carBluetoothName,
        prefs.carAutoArrivalMode
    ) {
        val parts = mutableListOf<String>()
        if (prefs.autoStartOnCarBluetooth) {
            parts += if (prefs.carBluetoothName.isNotBlank()) "蓝牙(${prefs.carBluetoothName})" else "蓝牙自启"
        } else if (prefs.autoStartOnAppOpen) {
            parts += "开应用自启"
        }
        when (prefs.carAutoArrivalMode) {
            "carlink" -> parts += "直达手车互联"
            "virtual_cast" -> parts += "直达独立副屏"
            else -> if (parts.isEmpty()) parts += "上车自动开启与直达"
        }
        parts.joinToString(" · ")
    }

    fun triggerApkInstall(apkFile: java.io.File) {
        when (val res = AppUpdateManager.installApk(ctx, apkFile)) {
            InstallLaunchResult.Launched -> {
                showUpdateSheet = false
            }
            InstallLaunchResult.NeedsUnknownSourcesPermission -> {
                showTip("请开启「允许来自此来源的应用」，返回后将自动继续安装", LuminousToastTone.WARN)
                runCatching {
                    ctx.startActivity(AppUpdateManager.buildUnknownSourcesIntent(ctx))
                }.onFailure {
                    showTip("无法打开安装授权页，请在系统设置中允许 JY Cast 安装应用", LuminousToastTone.WARN)
                }
            }
            is InstallLaunchResult.Failed -> {
                showTip(res.reason, LuminousToastTone.WARN)
            }
        }
    }

    // 启动时清理历史残留更新包，并在距上次检查满 12 小时后静默检测新版本（仅亮设置页徽章，绝不打扰驾驶）
    LaunchedEffect(needsPrivacyConsent) {
        if (!needsPrivacyConsent) {
            AppUpdateManager.cleanupStaleApks(ctx)
            val now = System.currentTimeMillis()
            if (AppUpdatePolicy.shouldAutoCheck(prefs.lastUpdateCheckMs, now)) {
                AppUpdateManager.checkForUpdate(
                    context = ctx,
                    manual = false,
                    ignoredVersionCode = prefs.ignoredUpdateVersionCode,
                    customMirror = prefs.customUpdateMirrorUrl,
                    onCheckedTimestamp = { ts ->
                        val cur = store.load()
                        if (cur.lastUpdateCheckMs != ts) {
                            val updated = cur.copy(lastUpdateCheckMs = ts)
                            store.save(updated)
                            onPrefsChanged(updated)
                        }
                    }
                )
            }
        }
    }

    // 从系统「允许安装未知应用」页面返回后，自动恢复拉起安装器
    LaunchedEffect(resumeTick) {
        if (resumeTick > 0) {
            when (val res = AppUpdateManager.consumePendingInstallAfterPermission(ctx)) {
                InstallLaunchResult.Launched -> showUpdateSheet = false
                is InstallLaunchResult.Failed -> showTip(res.reason, LuminousToastTone.WARN)
                else -> Unit
            }
        }
    }

    val systemDarkInScreen = isSystemInDarkTheme()
    fun cycleAppTheme() {
        val next = when (prefs.appTheme) {
            "frost" -> "light"
            "light" -> "dark"
            "dark" -> "amoled"
            "amoled" -> "pixel3d"
            "pixel3d" -> "system"
            else -> "frost"
        }
        val tip = when (next) {
            "frost" -> "已切换：雾影琉璃"
            "light" -> "已切换：冰透凝霜"
            "dark" -> "已切换：曜夜光场"
            "amoled" -> "已切换：纯黑省电"
            "pixel3d" -> "已切换：奇境像素 3D"
            else -> "已切换：跟随系统"
        }
        val nextPortalTheme = when (next) {
            "frost" -> "frost"
            "light" -> "light"
            "amoled" -> "amoled"
            "dark" -> "dark"
            "pixel3d" -> "pixel3d"
            else -> if (systemDarkInScreen) "dark" else "light"
        }
        saveAndNotify(
            prefs.copy(
                appTheme = next,
                portalConfig = prefs.portalConfig.copy(theme = nextPortalTheme)
            )
        )
        showTip(tip, LuminousToastTone.INFO)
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
            showTip(tip, LuminousToastTone.INFO)
        }.onFailure {
            showTip("无法打开系统应用设置：${it.message}", LuminousToastTone.WARN)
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
                showTip("请求录屏失败：${it.message}", LuminousToastTone.WARN)
            }
        } else if (results.containsKey(Manifest.permission.RECORD_AUDIO)) {
            if (results[Manifest.permission.RECORD_AUDIO] == true) {
                showTip("已授予系统音频内录权限", LuminousToastTone.SUCCESS)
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
            showTip("已添加影音目录：$name", LuminousToastTone.SUCCESS)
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
                    showTip("已安装扩展插件：$pluginTitle", LuminousToastTone.SUCCESS)
                }
                .onFailure {
                    showTip("导入插件失败：${it.message}", LuminousToastTone.WARN)
                }
        }
    }

    val ioScope = rememberCoroutineScope()

    fun importWallpapersAsync(uris: List<Uri>) {
        if (uris.isEmpty()) return
        val msg = if (uris.size == 1) "正在处理并同步照片/视频壁纸..." else "正在处理并同步 ${uris.size} 个壁纸素材..."
        showTip(msg, LuminousToastTone.INFO)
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
                showTip("已添加 $count 个壁纸素材到图集并同步车机", LuminousToastTone.SUCCESS)
            }.onFailure { err ->
                showTip("导入壁纸失败：${err.message ?: err.javaClass.simpleName}", LuminousToastTone.WARN)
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
                    showTip("已导入可交互 HTML 壁纸：$fileName", LuminousToastTone.SUCCESS)
                }.onFailure { err ->
                    showTip("导入交互壁纸失败：${err.message}", LuminousToastTone.WARN)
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
                    showTip("已导入自定义 3D 车模：$fileName", LuminousToastTone.SUCCESS)
                }.onFailure { err ->
                    showTip("导入 3D 车模失败：${err.message}", LuminousToastTone.WARN)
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
            showTip("请先在「连接」页启动车机服务", LuminousToastTone.WARN)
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
            showTip(tip, LuminousToastTone.SUCCESS)
        }
    }

    fun togglePhysicalScreenPower() {
        if (effectiveScreenOff) {
            if (physicalScreenOff) {
                ShizukuManager.setPhysicalScreenPower(true)
            }
            if (blackoutActive) {
                BlackoutShieldActivity.dismiss()
            }
            if (running) {
                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                    action = CarCastServerService.ACTION_RELOAD_CONFIG
                })
            }
            showTip("已恢复手机屏幕显示", LuminousToastTone.SUCCESS)
            return
        }
        val canUseHardware = effectiveShizukuReady &&
            (!virtualMode || ShizukuManager.virtualDisplayLockIsolated.value)
        if (canUseHardware && ShizukuManager.setPhysicalScreenPower(false)) {
            if (running) {
                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                    action = CarCastServerService.ACTION_RELOAD_CONFIG
                })
            }
            showTip("已物理熄屏，按电源键可唤醒", LuminousToastTone.SUCCESS)
            return
        }
        // 全机型通用 OLED 纯黑防烧屏护盾（兼容 OPPO ColorOS 等 ROM，避免物理锁屏黑车机）
        val launched = BlackoutShieldActivity.launch(ctx)
        if (launched) {
            if (running) {
                ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                    action = CarCastServerService.ACTION_RELOAD_CONFIG
                })
            }
            showTip("已开启防烧屏纯黑护盾，双击屏幕退出", LuminousToastTone.SUCCESS)
        } else {
            showTip("开启黑屏护盾失败", LuminousToastTone.WARN)
        }
    }

    fun handoffForegroundToVirtual() {
        if (!effectiveShizukuReady) {
            showWirelessEngineDialog = true
            showTip("请先开启独立副屏引擎", LuminousToastTone.WARN)
            return
        }
        ContextCompat.startForegroundService(
            ctx,
            Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_HANDOFF_TO_VIRTUAL
            }
        )
        showTip("正在无损流转到车机副屏...", LuminousToastTone.SUCCESS)
    }

    fun copyToClipboard(text: String, tip: String) {
        val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("JYCast", text))
        showTip(tip, LuminousToastTone.SUCCESS)
    }

    fun toggleServer() {
        if (running) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_STOP_SERVER
            })
            showTip("已停止车机互联服务", LuminousToastTone.INFO)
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
            showTip("已断开原厂手车互联", LuminousToastTone.INFO)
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
            showTip("请先开启独立副屏引擎", LuminousToastTone.WARN)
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

    fun toggleAudioRouteAction() {
        val nextRoute = if (audioEnabled) "phone" else "car"
        saveAndNotify(prefs.copy(castAudioRoute = nextRoute))
        if (running) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_SET_AUDIO_ROUTE
                putExtra(CarCastServerService.EXTRA_AUDIO_ROUTE, nextRoute)
            })
        }
        val tip = if (nextRoute == "car") {
            "已切换为车机出声"
        } else {
            "已切换为手机 / 蓝牙出声"
        }
        showTip(tip, LuminousToastTone.SUCCESS)
    }

    fun toggleSyntheticDiagAction() {
        if (casting && syntheticMode) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_STOP_CAST
            })
            showTip("已停止测试画面", LuminousToastTone.INFO)
        } else {
            ContextCompat.startForegroundService(
                ctx,
                Intent(ctx, CarCastServerService::class.java).apply {
                    action = CarCastServerService.ACTION_START_SYNTHETIC_CAST
                }
            )
            showTip("已发送 60fps 测试画面，请在车机投屏页查看", LuminousToastTone.SUCCESS)
        }
    }

    fun shareDiagLogAction() {
        val header = "JY Cast v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE}) | ${Build.MANUFACTURER} ${Build.MODEL} | Android ${Build.VERSION.RELEASE} | CarVP=${detectedCarViewport?.let { "${it.first}x${it.second}" } ?: "未上报"}"
        val report = LogBook.snapshotText(header)
        runCatching {
            val sendIntent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, "JY Cast 问题日志")
                putExtra(Intent.EXTRA_TEXT, report)
            }
            ctx.startActivity(Intent.createChooser(sendIntent, "导出脱敏问题日志"))
        }.onFailure {
            copyToClipboard(report, "已复制问题日志")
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
                    showTip("请求录屏失败：${it.message}", LuminousToastTone.WARN)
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
                        physicalScreenOff = effectiveScreenOff,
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
                            showTip("已刷新局域网与副屏引擎状态", LuminousToastTone.SUCCESS)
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
                            showNetworkBillboard = false
                            showNetworkPicker = true
                        },
                        onOpenBillboard = {
                            ips = NetworkUtils.localIPv4Addresses()
                            showNetworkBillboard = true
                            showNetworkPicker = true
                        },
                        onCopyUrl = { url ->
                            val effective = if (prefs.pinEnabled && prefs.accessPin.isNotBlank()) "$url/?pin=${prefs.accessPin}" else url
                            copyToClipboard(effective, if (prefs.pinEnabled) "已复制含安全码直连地址" else "已复制车机访问地址：$url")
                        },
                        onShizukuAction = { handleShizukuAction() },
                        onTogglePhysicalScreen = { togglePhysicalScreenPower() },
                        onHandoffToVirtual = { handoffForegroundToVirtual() },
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
                            showTip("画质已切换为：$label", LuminousToastTone.INFO)
                        },
                        onToggleAudioAndControl = { toggleAudioRouteAction() },
                        seamlessSummary = seamlessSummary,
                        seamlessActive = prefs.autoStartOnCarBluetooth || prefs.carAutoArrivalMode != "portal",
                        onOpenSeamlessSheet = {
                            if (CarBluetoothReceiver.hasBluetoothConnectPermission(ctx)) {
                                refreshBondedBluetoothDevices()
                            }
                            showSeamlessSheet = true
                        },
                        onOpenHotspotSettings = { openNetworkSettings(preferHotspot = true) },
                        onOpenWifiSettings = { openNetworkSettings(preferHotspot = false) },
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
                            showTip("已从相册图集移除该壁纸", LuminousToastTone.INFO)
                        },
                        onClearWallpaper = {
                            store.clearWallpaper()
                            saveAndNotify(store.load())
                            showTip("已清空自定义壁纸图集", LuminousToastTone.INFO)
                        },
                        onImportInteractiveHtml = {
                            interactiveHtmlLauncher.launch(arrayOf("text/html", "application/zip", "*/*"))
                        },
                        onClearInteractiveHtml = {
                            store.clearInteractiveWallpaper()
                            saveAndNotify(store.load())
                            showTip("已清除自定义 HTML 交互壁纸", LuminousToastTone.INFO)
                        },
                        onImportCustomCarModel = {
                            customCarModelLauncher.launch(arrayOf("model/gltf-binary", "application/octet-stream", "*/*"))
                        },
                        onClearCustomCarModel = {
                            store.clearCustomCarModel()
                            saveAndNotify(store.load())
                            showTip("已清除自定义 3D 模型", LuminousToastTone.INFO)
                        },
                        onPhotoFrameCommand = { frameAct -> sendPhotoFrameCommand(frameAct) }
                    )

                    else -> SecurityAndAboutTab(
                        modifier = mod.padding(horizontal = hPad),
                        isExpanded = isExpanded,
                        prefs = prefs,
                        ips = ips,
                        shizukuStatus = shizukuStatus,
                        physicalScreenOff = effectiveScreenOff,
                        syntheticMode = syntheticMode,
                        detectedCarViewport = detectedCarViewport,
                        virtualDpi = virtualDpi,
                        accessibilityReady = accessibilityReady,
                        audioPermGranted = audioPermGranted,
                        overlayPermGranted = overlayPermGranted,
                        batteryOptIgnored = batteryOptIgnored,
                        onRequestBatteryOpt = { openBatteryOptimizationExemption() },
                        onToggleSyntheticDiag = { toggleSyntheticDiagAction() },
                        onShareDiagLog = { shareDiagLogAction() },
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
                                showTip("无法打开无障碍设置：${it.message}", LuminousToastTone.WARN)
                            }
                        },
                        onOpenOverlayPerm = { openOverlayPermissionSettings() },
                        onUpdatePrefs = { saveAndNotify(it) },
                        onShizukuAction = { handleShizukuAction() },
                        onTogglePhysicalScreen = { togglePhysicalScreenPower() },
                        onGrantProjectMedia = {
                            if (!effectiveShizukuReady) {
                                showWirelessEngineDialog = true
                                showTip("请先开启独立副屏引擎", LuminousToastTone.WARN)
                            } else {
                                val ok = ShizukuManager.grantProjectMediaOp(ctx.packageName)
                                showTip(
                                    if (ok) "已授予免弹窗录屏权限（下次主屏镜像生效）" else "授权未生效，请检查内置引擎状态",
                                    if (ok) LuminousToastTone.SUCCESS else LuminousToastTone.WARN
                                )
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
                            showTip("独立副屏 DPI 已设为 $dpi", LuminousToastTone.SUCCESS)
                        },
                        onCopyText = { text, tip -> copyToClipboard(text, tip) },
                        onOpenTutorial = { showTutorial = true },
                        onReplayOnboarding = { showOnboardingReplay = true },
                        seamlessSummary = seamlessSummary,
                        seamlessActive = prefs.autoStartOnCarBluetooth || prefs.carAutoArrivalMode != "portal",
                        onOpenSeamlessSheet = {
                            if (CarBluetoothReceiver.hasBluetoothConnectPermission(ctx)) {
                                refreshBondedBluetoothDevices()
                            }
                            showSeamlessSheet = true
                        },
                        onOpenDoc = { title, content -> activeLegalDoc = title to content },
                        updateState = updateState,
                        onOpenUpdateSheet = {
                            showUpdateSheet = true
                            val st = AppUpdateManager.state.value
                            if (st is UpdateUiState.Idle || st is UpdateUiState.UpToDate || st is UpdateUiState.Error) {
                                AppUpdateManager.checkForUpdate(
                                    context = ctx,
                                    manual = true,
                                    ignoredVersionCode = prefs.ignoredUpdateVersionCode,
                                    customMirror = prefs.customUpdateMirrorUrl,
                                    onCheckedTimestamp = { ts ->
                                        val cur = store.load()
                                        val updated = cur.copy(lastUpdateCheckMs = ts)
                                        store.save(updated)
                                        onPrefsChanged(updated)
                                    }
                                )
                            }
                        }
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
            batteryOptIgnored = batteryOptIgnored,
            onSelectAddressMode = { nextMode ->
                saveAndNotify(prefs.copy(preferredAddressMode = nextMode))
            },
            onSelectTheme = { appThemeKey, portalThemeKey ->
                saveAndNotify(
                    prefs.copy(
                        appTheme = appThemeKey,
                        portalConfig = prefs.portalConfig.copy(theme = portalThemeKey)
                    )
                )
            },
            onCopyUrl = { url ->
                copyToClipboard(url, "已复制车机网址：$url")
            },
            onRequestBatteryOpt = { openBatteryOptimizationExemption() },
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

    // 无感连车设置抽屉（开应用自启 / 蓝牙上车自动唤醒 / 上车默认直达 / 状态栏快捷开关）
    if (showSeamlessSheet) {
        SeamlessConnectSheet(
            prefs = prefs,
            hasBluetoothPermission = hasBtPermission,
            bondedDevices = bondedBtDevices,
            onRequestBluetoothPermission = {
                pendingEnableBtAuto = true
                requestBluetoothConnectPermission()
            },
            onRefreshBondedDevices = { refreshBondedBluetoothDevices() },
            onUpdatePrefs = { saveAndNotify(it) },
            onRequestAddQuickTile = { requestAddQuickTile() },
            onDismiss = { showSeamlessSheet = false }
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
                showTip("已更新原厂手车互联设置", LuminousToastTone.SUCCESS)
            }
        )
    }

    // 应用内更新弹层（支持免商店一键更新、SHA-256 校验与自定义加速源）
    if (showUpdateSheet) {
        AppUpdateSheet(
            state = updateState,
            customMirrorUrl = prefs.customUpdateMirrorUrl,
            onCheckNow = {
                AppUpdateManager.checkForUpdate(
                    context = ctx,
                    manual = true,
                    ignoredVersionCode = prefs.ignoredUpdateVersionCode,
                    customMirror = prefs.customUpdateMirrorUrl,
                    onCheckedTimestamp = { ts ->
                        val cur = store.load()
                        val updated = cur.copy(lastUpdateCheckMs = ts)
                        store.save(updated)
                        onPrefsChanged(updated)
                    }
                )
            },
            onStartDownload = { manifest ->
                AppUpdateManager.startDownload(ctx, manifest, prefs.customUpdateMirrorUrl)
            },
            onCancelDownload = { AppUpdateManager.cancelDownload() },
            onInstallApk = { apkFile -> triggerApkInstall(apkFile) },
            onIgnoreVersion = { verCode ->
                saveAndNotify(prefs.copy(ignoredUpdateVersionCode = verCode))
                AppUpdateManager.dismissUpdateToIdle()
                showTip("已忽略该版本提醒", LuminousToastTone.INFO)
            },
            onSaveCustomMirror = { mirror ->
                saveAndNotify(prefs.copy(customUpdateMirrorUrl = mirror))
            },
            onDismiss = { showUpdateSheet = false }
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
            onDismiss = {
                showNetworkPicker = false
                showNetworkBillboard = false
            },
            onApply = { nextMode, nextPort ->
                val portChanged = nextPort != prefs.port
                saveAndNotify(prefs.copy(preferredAddressMode = nextMode, port = nextPort))
                showNetworkPicker = false
                showNetworkBillboard = false
                showTip(
                    if (portChanged) "已切换服务端口为 $nextPort 并更新地址" else "已更新连车首选地址",
                    LuminousToastTone.SUCCESS
                )
            },
            initialBillboard = showNetworkBillboard
        )
    }

    // 全新场景化交互式帮助中心（支持实时搜索 + 症状一键自救）
    if (showTutorial) {
        HelpCenterSheet(
            onQuickAction = { action ->
                when (action) {
                    HelpQuickAction.OPEN_NETWORK_PICKER -> {
                        ips = NetworkUtils.localIPv4Addresses()
                        showNetworkPicker = true
                    }
                    HelpQuickAction.COPY_FALLBACK_URL -> {
                        val fallbackIp = ips.firstOrNull() ?: "192.168.43.1"
                        copyToClipboard("http://$fallbackIp:${prefs.port}", "已复制直连地址")
                    }
                    HelpQuickAction.TOGGLE_AUDIO_ROUTE -> toggleAudioRouteAction()
                    HelpQuickAction.OPEN_BATTERY_OPT -> openBatteryOptimizationExemption()
                    HelpQuickAction.OPEN_VIRTUAL_ENGINE -> handleShizukuAction()
                    HelpQuickAction.TOGGLE_TEST_STREAM -> toggleSyntheticDiagAction()
                    HelpQuickAction.COPY_COMPAT_URL -> {
                        val base = "http://${ips.firstOrNull() ?: "192.168.43.1"}:${prefs.port}"
                        val url = if (prefs.pinEnabled && prefs.accessPin.isNotBlank()) "$base/compat?pin=${prefs.accessPin}" else "$base/compat"
                        copyToClipboard(url, "已复制兼容模式地址")
                    }
                    HelpQuickAction.SHARE_DIAG_LOG -> shareDiagLogAction()
                    HelpQuickAction.NONE -> Unit
                }
            },
            onReplayOnboarding = { showOnboardingReplay = true },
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

    // 内置合规文档与帮助阅读器抽屉（与全 App 液态玻璃底部抽屉统一）
    activeLegalDoc?.let { (docTitle, docBody) ->
        JiyueBottomSheet(
            title = docTitle,
            onDismiss = { activeLegalDoc = null },
            footer = {
                JiyuePillButton(
                    text = "我知道了",
                    onClick = { activeLegalDoc = null },
                    style = JiyuePillStyle.PRIMARY,
                    height = 46.dp,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        ) {
            Text(
                text = docBody,
                fontSize = 13.sp,
                lineHeight = 20.sp,
                color = LocalLuminousPalette.current.textSecondary
            )
        }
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
    onOpenBillboard: () -> Unit,
    onCopyUrl: (String) -> Unit,
    onShizukuAction: () -> Unit,
    onTogglePhysicalScreen: () -> Unit,
    onHandoffToVirtual: () -> Unit,
    onTriggerPhotoFrame: () -> Unit,
    onCycleQuality: () -> Unit,
    onToggleAudioAndControl: () -> Unit,
    seamlessSummary: String,
    seamlessActive: Boolean,
    onOpenSeamlessSheet: () -> Unit,
    onOpenHotspotSettings: () -> Unit,
    onOpenWifiSettings: () -> Unit,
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
        casting && virtualMode -> "独立副屏中 · 已连 $clientCount 台"
        casting -> "投屏中 · 已连 $clientCount 台"
        running && clientCount > 0 -> "已连 $clientCount 台车机"
        running -> "等待车机连接 · 点网址复制"
        else -> "点右侧电源开启车机座舱"
    }
    val networkChipLabel = when (preferredAddressMode) {
        "hotspot" -> "热点直连"
        "wifi" -> "Wi-Fi 直连"
        else -> "固定域名"
    }
    val enginePillText = when (shizukuStatus) {
        ShizukuStatus.READY -> "副屏已就绪"
        ShizukuStatus.CONNECTING -> "副屏启动中"
        ShizukuStatus.NOT_RUNNING -> "恢复副屏"
        ShizukuStatus.NOT_PAIRED -> "开启副屏"
    }

    val headerBlock: @Composable () -> Unit = {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(top = 10.dp, bottom = 2.dp),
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
        LuminousConnectionHubCard(
            running = running,
            casting = casting,
            primaryUrl = primaryUrl,
            statusShort = fluidStatus,
            networkChipLabel = networkChipLabel,
            engineChipLabel = enginePillText,
            engineReady = shizukuReady,
            pinEnabled = pinEnabled,
            onCopyPrimaryUrl = { onCopyUrl(primaryUrl) },
            onToggleServer = onToggleServer,
            onOpenNetworkPicker = onOpenNetworkPicker,
            onEngineAction = onShizukuAction,
            onOpenBillboard = onOpenBillboard
        )
    }

    val heroCastBlock: @Composable () -> Unit = {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            LuminousControlTile(
                glyph = JiyueGlyph.VIRTUAL_SCREEN,
                title = "独立副屏",
                subtitle = when {
                    casting && virtualMode -> "运行中 · 点此停止"
                    shizukuReady -> "手机息屏不受影响"
                    else -> "点此开启副屏能力"
                },
                active = casting && virtualMode,
                badge = if (casting && virtualMode) "副屏中" else "",
                activeGradient = listOf(JiyueColors.PurpleLight, JiyueColors.Purple),
                tall = true,
                tip = "在车机独立打开横屏应用，手机照常使用或熄屏锁屏都不影响车机画面。",
                modifier = Modifier.weight(1f),
                onClick = onToggleVirtualCast
            )
            LuminousControlTile(
                glyph = JiyueGlyph.MIRROR_CAST,
                title = "手机投屏",
                subtitle = if (casting && !virtualMode) "投屏中 · 点此停止" else "实时同步当前屏幕",
                active = casting && !virtualMode,
                badge = if (casting && !virtualMode) "投屏中" else "",
                activeGradient = listOf(JiyueColors.Purple, JiyueColors.Indigo),
                tall = true,
                tip = "将手机当前屏幕同步到车机大屏，开启触控权限后可在大屏直接操作手机。",
                modifier = Modifier.weight(1f),
                onClick = onToggleMirrorCast
            )
        }
    }

    // 无外盒轻盈 4 格悬浮快捷工具条（直接呼吸于光场底布之上，告别“卡片里再套灰框”）
    val quickActionStrip: @Composable () -> Unit = {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            val lockIsolated by ShizukuManager.virtualDisplayLockIsolated.collectAsState()
            val screenOffLabel = when {
                physicalScreenOff -> "已熄屏"
                casting && virtualMode && !lockIsolated -> "替代锁屏"
                else -> "防烧屏"
            }
            val quickItems = listOf(
                Quadruple(JiyueGlyph.QUALITY, "画质", presetShort, false),
                Quadruple(JiyueGlyph.SPEAKER, "声音", if (audioEnabled) "车机声" else "手机蓝牙", audioEnabled),
                Quadruple(JiyueGlyph.MOON, "熄屏", screenOffLabel, physicalScreenOff),
                Quadruple(JiyueGlyph.PORTAL, "相框", "一键切", false)
            )
            val quickTips = listOf(
                "循环切换投屏清晰度与帧率档位，投屏中立即生效。",
                "切换车机网页出声或手机/车载蓝牙出声，双端实时同步。",
                "投屏期间关闭手机屏幕供电以省电降温，车机画面与触控不受影响。",
                "一键让车机座舱进入息屏相框模式。"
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
                val quickCorner = 20.dp
                val quick3dAsset = if (palette.isPixel3d) glyphToPixel3DAsset(glyph) else null
                JiyueTipBox(
                    title = title,
                    tip = quickTips[idx],
                    onClick = { quickClicks[idx]() },
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(quickCorner))
                        .background(
                            when {
                                isActive -> palette.accentSoft
                                palette.isPixel3d -> palette.card
                                else -> palette.card.copy(alpha = if (palette.isDark) 0.76f else 0.88f)
                            }
                        )
                        .pixelTileShadow(palette.isPixel3d, palette.isDark)
                        .border(
                            width = 0.75.dp,
                            color = if (isActive) JiyueColors.PurpleLight.copy(alpha = 0.45f) else palette.border,
                            shape = RoundedCornerShape(quickCorner)
                        )
                        .padding(vertical = 11.dp, horizontal = 4.dp)
                ) {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(5.dp)
                    ) {
                        if (quick3dAsset != null) {
                            Pixel3DPopOutIcon(
                                assetFile = quick3dAsset,
                                size = 34.dp
                            )
                        } else {
                            JiyueLineIcon(
                                glyph = glyph,
                                tint = if (isActive) JiyueColors.PurpleLight else palette.iconPrimary,
                                size = 20.dp
                            )
                        }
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

    val virtualProBar: @Composable () -> Unit = {
        AnimatedVisibility(
            visible = casting && virtualMode,
            enter = fadeIn() + expandVertically(),
            exit = fadeOut() + shrinkVertically()
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(18.dp))
                    .background(palette.accentSoft)
                    .padding(horizontal = 14.dp, vertical = 10.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    text = "副屏运行中",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary,
                    modifier = Modifier.weight(1f)
                )
                Text(
                    text = "甩上副屏",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple,
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .clickable {
                            haptics.tick()
                            onHandoffToVirtual()
                        }
                        .padding(horizontal = 11.dp, vertical = 5.dp)
                )
                Text(
                    text = if (physicalScreenOff) "点亮屏幕" else "防烧屏黑屏",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary,
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .clickable {
                            haptics.toggle(!physicalScreenOff)
                            onTogglePhysicalScreen()
                        }
                        .padding(horizontal = 11.dp, vertical = 5.dp)
                )
            }
        }
    }

    // 第三阶：将「原厂手车互联」与「无感连车」收口至单张呼吸分组卡，压缩首页卡片堆叠感
    val groupedConnectCard: @Composable () -> Unit = {
        val active = carLinkState.active
        val sub = when {
            active && carLinkState.browserConnected -> "车机画面同步中 · 点此断开"
            active -> carLinkState.statusText
            detectedCarLinkAvailable -> "已识别 $detectedCarLinkLabel · 一键互联"
            else -> "Car+ / CarWith / CarLife+ / Android Auto"
        }
        JiyueSurfaceCard(
            modifier = Modifier.fillMaxWidth(),
            cornerRadius = 24.dp,
            borderColor = if (active) JiyueColors.PurpleLight.copy(alpha = 0.65f) else palette.border
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clickable {
                        haptics.toggle(!active)
                        onToggleCarLink()
                    }
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                JiyueLineIcon(
                    glyph = JiyueGlyph.CAR,
                    tint = if (active) JiyueColors.Emerald else JiyueColors.PurpleLight,
                    size = 22.dp
                )
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "原厂手车互联",
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Medium,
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
                                    fontSize = 10.sp,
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
                Text(
                    text = "设置",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = palette.textSecondary,
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .clickable {
                            haptics.tick()
                            onOpenCarLinkSettings()
                        }
                        .padding(horizontal = 12.dp, vertical = 6.dp)
                )
            }
            androidx.compose.material3.HorizontalDivider(
                modifier = Modifier.padding(start = 52.dp, end = 16.dp),
                thickness = 0.5.dp,
                color = palette.divider
            )
            LuminousListRow(
                glyph = JiyueGlyph.TUNE,
                title = "无感连车",
                subtitle = seamlessSummary,
                iconBg = if (seamlessActive) palette.emeraldSoft else palette.accentSoft,
                iconTint = if (seamlessActive) JiyueColors.Emerald else palette.iconPrimary,
                statusPill = if (seamlessActive) "已配置" else "设置",
                statusActive = seamlessActive,
                showDivider = false,
                tip = "配置上车连爱车蓝牙自动开启服务、下车自动停服、上车直达画面与下拉快捷开关。",
                onClick = onOpenSeamlessSheet
            )
        }
    }

    // 至多显示 1 条高优先级智能轻提醒，绝不堆叠横幅轰炸
    val contextTipBlock: @Composable () -> Unit = {
        when {
            !lastError.isNullOrBlank() -> {
                JiyueSurfaceCard(
                    modifier = Modifier.fillMaxWidth(),
                    cornerRadius = 18.dp,
                    borderColor = JiyueColors.Danger.copy(alpha = 0.45f)
                ) {
                    Text(lastError, color = JiyueColors.Danger, fontSize = 12.5.sp, modifier = Modifier.padding(14.dp))
                }
            }
            ips.isEmpty() -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.accentSoft)
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Text(
                        text = "未在同一网络，先开热点或连车机 Wi-Fi",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "开热点",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(palette.cardSubtle)
                            .clickable {
                                haptics.tick()
                                onOpenHotspotSettings()
                            }
                            .padding(horizontal = 9.dp, vertical = 5.dp)
                    )
                    Text(
                        text = "Wi-Fi",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.textPrimary,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(palette.cardSubtle)
                            .clickable {
                                haptics.tick()
                                onOpenWifiSettings()
                            }
                            .padding(horizontal = 9.dp, vertical = 5.dp)
                    )
                }
            }
            showBatteryHint -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.accentSoft)
                        .padding(horizontal = 14.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    JiyueLineIcon(glyph = JiyueGlyph.SHIELD, tint = JiyueColors.PurpleLight, size = 16.dp)
                    Text(
                        text = "允许后台运行，切应用不断连",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    Text(
                        text = "去开启",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(palette.cardSubtle)
                            .clickable {
                                haptics.tick()
                                onRequestBatteryOpt()
                            }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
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
            !shizukuReady && (!accessibilityReady || !overlayPermGranted) -> {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.cardSubtle)
                        .clickable { onJumpSettings() }
                        .padding(horizontal = 14.dp, vertical = 11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = "开启车机触控或副屏，体验更顺手",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textSecondary,
                        modifier = Modifier.weight(1f)
                    )
                    Text("去设置 →", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.PurpleLight)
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
                virtualProBar()
                quickActionStrip()
                groupedConnectCard()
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
            if (casting && virtualMode) {
                item { virtualProBar() }
            }
            item { quickActionStrip() }
            item { groupedConnectCard() }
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
        Column(modifier = Modifier.padding(top = 10.dp, bottom = 2.dp)) {
            Text(
                "座舱",
                fontSize = 26.sp,
                fontFamily = JiduSansFontFamily,
                fontWeight = FontWeight.Bold,
                color = palette.textPrimary
            )
        }
    }

    val previewBlock: @Composable () -> Unit = {
        MiniCockpitPreviewCard(
            themeKey = prefs.appTheme,
            wallpaperLabel = baseWpName,
            overlayLabel = overlayName,
            showClock = cfg.showClock
        )
    }

    val themeCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                val systemDarkNow = isSystemInDarkTheme()
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("外观主题", fontSize = 15.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                    val isSystemMode = prefs.appTheme == "system"
                    Text(
                        text = if (isSystemMode) "跟随系统 ✓" else "跟随系统",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (isSystemMode) JiyueColors.PurpleLight else palette.textSecondary,
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (isSystemMode) palette.accentSoft else palette.cardSubtle)
                            .clickable {
                                haptics.tick()
                                onUpdate(
                                    prefs.copy(
                                        appTheme = "system",
                                        portalConfig = cfg.copy(theme = if (systemDarkNow) "dark" else "light")
                                    )
                                )
                            }
                            .padding(horizontal = 10.dp, vertical = 5.dp)
                    )
                }

                val themeSwatches = listOf(
                    Triple("frost", "雾影琉璃", Color(0xFF281E52)),
                    Triple("light", "冰透凝霜", Color(0xFFECEFF8)),
                    Triple("dark", "曜夜光场", Color(0xFF131526)),
                    Triple("amoled", "纯黑省电", Color(0xFF000000)),
                    Triple("pixel3d", "奇境像素", Color(0xFF3B78D8))
                )
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    themeSwatches.chunked(3).forEach { rowItems ->
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            rowItems.forEach { (key, label, swatch) ->
                                val selected = prefs.appTheme == key
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(16.dp))
                                        .background(if (selected) palette.accentSoft else palette.cardSubtle)
                                        .border(
                                            width = if (selected) 1.4.dp else 0.dp,
                                            color = if (selected) JiyueColors.PurpleLight else Color.Transparent,
                                            shape = RoundedCornerShape(16.dp)
                                        )
                                        .clickable {
                                            if (!selected) haptics.tick()
                                            onUpdate(
                                                prefs.copy(
                                                    appTheme = key,
                                                    portalConfig = cfg.copy(theme = key)
                                                )
                                            )
                                        }
                                        .padding(vertical = 10.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(20.dp)
                                            .clip(CircleShape)
                                            .background(swatch)
                                            .border(0.8.dp, palette.border, CircleShape)
                                    )
                                    Text(
                                        label,
                                        fontSize = 11.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (selected) (if (palette.isDark) Color.White else JiyueColors.Purple) else palette.textSecondary,
                                        maxLines = 1
                                    )
                                }
                            }
                            if (rowItems.size < 3) {
                                repeat(3 - rowItems.size) { Spacer(Modifier.weight(1f)) }
                            }
                        }
                    }
                }

                LuminousSwitchRow(
                    title = "首页展示大号时钟",
                    subtitle = if (cfg.portalMode == "dashboard") "JY Cast 座舱" else "自定义 HTML 站点",
                    checked = cfg.showClock,
                    onCheckedChange = { onUpdate(prefs.copy(portalConfig = cfg.copy(showClock = it))) },
                    tip = "控制车机座舱主页是否显示大号时钟，右侧可切换自定义站点。",
                    trailingExtra = {
                        TextButton(
                            onClick = {
                                haptics.toggle(cfg.portalMode == "dashboard")
                                val nextMode = if (cfg.portalMode == "dashboard") "custom_site" else "dashboard"
                                onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = nextMode)))
                            }
                        ) {
                            Text(if (cfg.portalMode == "dashboard") "切站点" else "切座舱", fontSize = 12.sp)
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
                    JiyuePillButton(
                        text = "管理",
                        onClick = { showWallpaperSheet = true },
                        style = JiyuePillStyle.SECONDARY,
                        height = 36.dp
                    )
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    JiyuePillButton(
                        text = "开启息屏相框",
                        onClick = { onPhotoFrameCommand("enter") },
                        style = JiyuePillStyle.PRIMARY,
                        height = 40.dp,
                        modifier = Modifier.weight(1.25f)
                    )
                    JiyuePillButton(
                        text = "下一张",
                        onClick = { onPhotoFrameCommand("next") },
                        style = JiyuePillStyle.SECONDARY,
                        height = 40.dp,
                        modifier = Modifier.weight(0.88f)
                    )
                    JiyuePillButton(
                        text = "退出",
                        onClick = { onPhotoFrameCommand("exit") },
                        style = JiyuePillStyle.SECONDARY,
                        height = 40.dp,
                        modifier = Modifier.weight(0.87f)
                    )
                }
            }
        }
    }

    val installedPluginCount = cfg.widgets.count {
        it.enabled && (it.type == "link" || it.type == "plugin" || (it.type == "custom" && prefs.customSiteConfigured))
    }
    val mediaAndExtCard: @Composable () -> Unit = {
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
            Column {
                LuminousListRow(
                    glyph = JiyueGlyph.MEDIA,
                    title = "本地影音库",
                    subtitle = if (roots.isEmpty()) "添加手机电影或音乐文件夹" else "已添加 ${roots.size} 个目录",
                    iconBg = palette.emeraldSoft,
                    iconTint = JiyueColors.Emerald,
                    statusPill = if (roots.isEmpty()) "添加" else "${roots.size} 个",
                    statusActive = roots.isNotEmpty(),
                    showDivider = true,
                    tip = "授权本地文件夹后，车机可直接原画播放电影与无损音乐。",
                    onClick = { showMediaSheet = true }
                )
                LuminousListRow(
                    glyph = JiyueGlyph.PORTAL,
                    title = "扩展与插件",
                    subtitle = if (installedPluginCount > 0) "已安装 $installedPluginCount 项扩展" else "添加常用网页或导入离线插件",
                    iconBg = palette.accentSoft,
                    iconTint = JiyueColors.PurpleLight,
                    statusPill = if (installedPluginCount > 0) "$installedPluginCount 项" else "添加",
                    statusActive = installedPluginCount > 0,
                    tip = "按需安装第三方网页或导入离线插件包，保持座舱纯净。",
                    onClick = { showSitesSheet = true }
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
                    .weight(0.5f)
                    .fillMaxHeight()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                headerBlock()
                previewBlock()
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
                mediaAndExtCard()
                Spacer(Modifier.height(14.dp))
            }
        }
    } else {
        LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(14.dp)) {
            item { headerBlock() }
            item { previewBlock() }
            item { themeCard() }
            item { wallpaperOverviewCard() }
            item { mediaAndExtCard() }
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
    seamlessSummary: String,
    seamlessActive: Boolean,
    onOpenSeamlessSheet: () -> Unit,
    onOpenDoc: (String, String) -> Unit,
    updateState: UpdateUiState,
    onOpenUpdateSheet: () -> Unit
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
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth().animateContentSize()) {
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

                AnimatedVisibility(
                    visible = prefs.pinEnabled,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically()
                ) {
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
                            JiyuePillButton(
                                text = "换码",
                                onClick = {
                                    onUpdatePrefs(prefs.copy(accessPin = SecurityGuard.generatePin(6)))
                                },
                                style = JiyuePillStyle.SECONDARY,
                                height = 36.dp
                            )
                            JiyuePillButton(
                                text = "复制链接",
                                onClick = {
                                    onCopyText(pinUrl, "已复制带安全码直连链接")
                                },
                                style = JiyuePillStyle.PRIMARY,
                                height = 36.dp
                            )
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
                    glyph = JiyueGlyph.CAR,
                    title = "无感连车与快捷开关",
                    subtitle = seamlessSummary,
                    iconBg = if (seamlessActive) palette.emeraldSoft else palette.accentSoft,
                    iconTint = if (seamlessActive) JiyueColors.Emerald else JiyueColors.PurpleLight,
                    statusPill = if (seamlessActive) "已配置" else "去设置",
                    statusActive = seamlessActive,
                    showDivider = true,
                    tip = "设置打开应用自动启动、连接爱车蓝牙自动开启/断开自动停服、上车直达画面以及下拉状态栏快捷开关。",
                    onClick = onOpenSeamlessSheet
                )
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
                    showDivider = true,
                    tip = "JY Cast v${AppMeta.VERSION_NAME} (Build ${AppMeta.VERSION_CODE}) · 全程本地直连，不上传任何数据。",
                    onClick = { onOpenDoc("JY Cast 隐私政策", LegalDocs.PRIVACY_POLICY) }
                )
                val (updateSub, updatePill, updateActive) = when (updateState) {
                    is UpdateUiState.Available -> Triple("发现新版本 v${updateState.manifest.versionName}", "去更新", true)
                    is UpdateUiState.ReadyToInstall -> Triple("v${updateState.manifest.versionName} 已下载完成", "去安装", true)
                    is UpdateUiState.Downloading -> Triple("正在下载新版本 ${(updateState.progress * 100f).toInt()}%", "查看", true)
                    is UpdateUiState.Verifying -> Triple("正在校验安装包完整性...", "校验中", true)
                    is UpdateUiState.Checking -> Triple("正在检查最新版本...", "检查中", false)
                    is UpdateUiState.UpToDate -> Triple("当前 v${AppMeta.VERSION_NAME} 已是最新", "检查", false)
                    is UpdateUiState.Error -> Triple("上次检查未成功 · 点击重试", "重试", false)
                    UpdateUiState.Idle -> Triple("当前 v${AppMeta.VERSION_NAME} · 免商店安全直装", "检查", false)
                }
                LuminousListRow(
                    glyph = JiyueGlyph.REFRESH,
                    title = "检查更新",
                    subtitle = updateSub,
                    iconBg = if (updateActive) palette.accentSoft else palette.cyanSoft,
                    iconTint = if (updateActive) JiyueColors.PurpleLight else JiyueColors.Cyan,
                    statusPill = updatePill,
                    statusActive = updateActive,
                    showDivider = false,
                    tip = "无需应用商店，直接从官方源安全校验并一键覆盖升级，保留全部座舱配置。",
                    onClick = onOpenUpdateSheet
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

    // 二级底部抽屉 1：权限与副屏能力
    if (showPermissionsSheet) {
        JiyueBottomSheet(
            title = "权限与副屏能力",
            subtitle = "已开启 $permReadyCount / 5 项，按需授权即可",
            onDismiss = { showPermissionsSheet = false },
            footer = {
                Button(
                    onClick = { showPermissionsSheet = false },
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("完成", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White) }
            }
        ) {
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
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
                        tip = "开启后可在车机独立运行横屏应用、手机锁屏不影响车机与直接熄屏省电。",
                        onClick = {
                            showPermissionsSheet = false
                            onShizukuAction()
                        }
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.MOON,
                        title = "投屏时黑屏省电",
                        subtitle = if (physicalScreenOff) "已开启 · 双击或按电源键恢复" else "自动优先硬件熄屏，全机型通用防烧屏护盾",
                        iconBg = palette.accentSoft,
                        iconTint = JiyueColors.PurpleLight,
                        statusPill = if (physicalScreenOff) "恢复" else "开启",
                        statusActive = physicalScreenOff,
                        showDivider = true,
                        tip = "硬件支持时直接断电熄屏；在 OPPO ColorOS 等耦合电源组机型上自动启用 OLED 纯黑护盾，避免锁屏导致车机黑屏。",
                        onClick = onTogglePhysicalScreen
                    )
                    Column(modifier = Modifier.padding(horizontal = 16.dp, vertical = 6.dp)) {
                        LuminousSwitchRow(
                            title = "进副屏自动黑屏省电",
                            subtitle = "进入独立副屏自动熄屏或启纯黑护盾",
                            checked = prefs.autoBlackoutOnVirtualCast,
                            onCheckedChange = { onUpdatePrefs(prefs.copy(autoBlackoutOnVirtualCast = it)) }
                        )
                    }
                    LuminousListRow(
                        glyph = JiyueGlyph.SHIELD,
                        title = "免重复确认投屏",
                        subtitle = "跳过每次系统录屏提示",
                        iconBg = palette.cyanSoft,
                        iconTint = JiyueColors.Cyan,
                        statusPill = "开启",
                        showDivider = true,
                        tip = "授权后发起手机投屏不再重复弹出系统确认框。",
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
                        tip = "允许不受系统省电限制，切换导航或微信时保持在线。",
                        onClick = onRequestBatteryOpt
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.SPEAKER,
                        title = "投屏声音权限",
                        subtitle = "仅传媒体声 · 不录通话",
                        iconBg = palette.accentSoft,
                        iconTint = JiyueColors.PurpleLight,
                        statusPill = if (audioPermGranted) "已授权" else "去授权",
                        statusActive = audioPermGranted,
                        showDivider = true,
                        tip = "用于把手机音乐与导航声音传到车机音响。",
                        onClick = onRequestOrManageAudioPerm
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.KEY,
                        title = "车机触控权限",
                        subtitle = "在车机大屏操作手机",
                        iconBg = palette.emeraldSoft,
                        iconTint = JiyueColors.Emerald,
                        statusPill = if (accessibilityReady) "已开启" else "去设置",
                        statusActive = accessibilityReady,
                        showDivider = true,
                        tip = "仅同步车机点击与滑动坐标，不读取文字或密码。",
                        onClick = onOpenAccessibility
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.PORTAL,
                        title = "后台打开应用权限",
                        subtitle = "从车机直接拉起导航音乐",
                        iconBg = palette.cyanSoft,
                        iconTint = JiyueColors.Cyan,
                        statusPill = if (overlayPermGranted) "已授权" else "去开启",
                        statusActive = overlayPermGranted,
                        tip = "开启后可直接从车机主页拉起手机应用。",
                        onClick = onOpenOverlayPerm
                    )
                }
            }

            Text("副屏画面大小", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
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
    }

    // 二级底部抽屉 2：高级与问题排查
    if (showAdvancedSheet) {
        val vpShort = detectedCarViewport?.let { "${it.first}×${it.second}" } ?: "未连接车机"
        JiyueBottomSheet(
            title = "高级与问题排查",
            subtitle = "车机画面 $vpShort · ${LogBook.size()} 条记录",
            onDismiss = { showAdvancedSheet = false },
            footer = {
                Button(
                    onClick = { showAdvancedSheet = false },
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("关闭", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White) }
            }
        ) {
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
                Column {
                    LuminousListRow(
                        glyph = JiyueGlyph.PORTAL,
                        title = "兼容模式地址",
                        subtitle = "老款车机黑屏时使用",
                        iconBg = palette.cardSubtle,
                        iconTint = palette.iconPrimary,
                        statusPill = "复制",
                        showDivider = true,
                        tip = "完整地址：$compatUrl",
                        onClick = { onCopyText(compatUrl, "已复制兼容模式地址") }
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.QUALITY,
                        title = "测试投屏画面",
                        subtitle = if (syntheticMode) "测试画面发送中" else "一键检查车机画面流畅度",
                        iconBg = if (syntheticMode) palette.emeraldSoft else palette.cyanSoft,
                        iconTint = if (syntheticMode) JiyueColors.Emerald else JiyueColors.Cyan,
                        statusPill = if (syntheticMode) "停止" else "测试",
                        statusActive = syntheticMode,
                        showDivider = true,
                        tip = "无需录屏授权，直接向车机发送 60fps 测试画面。",
                        onClick = onToggleSyntheticDiag
                    )
                    LuminousListRow(
                        glyph = JiyueGlyph.TUNE,
                        title = "导出问题日志",
                        subtitle = "已自动隐藏隐私信息",
                        iconBg = palette.accentSoft,
                        iconTint = JiyueColors.PurpleLight,
                        statusPill = "导出",
                        tip = "一键分享脱敏诊断日志用于定位连接或声音问题。",
                        onClick = onShareDiagLog
                    )
                }
            }
        }
    }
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
