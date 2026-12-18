package com.carcast

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.OpenableColumns
import android.provider.Settings
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Cast
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.DashboardCustomize
import androidx.compose.material.icons.outlined.DesktopWindows
import androidx.compose.material.icons.outlined.DirectionsCar
import androidx.compose.material.icons.outlined.FolderOpen
import androidx.compose.material.icons.outlined.HighQuality
import androidx.compose.material.icons.outlined.Key
import androidx.compose.material.icons.outlined.Layers
import androidx.compose.material.icons.outlined.Link
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.material.icons.outlined.PowerSettingsNew
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.SettingsRemote
import androidx.compose.material.icons.outlined.Smartphone
import androidx.compose.material.icons.outlined.TouchApp
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.documentfile.provider.DocumentFile
import com.carcast.carmode.CarModeActivity
import com.carcast.control.CarCastAccessibilityService
import com.carcast.data.ConfigStore
import com.carcast.model.AppPreferences
import com.carcast.model.MediaRootConfig
import com.carcast.model.PortalWidget
import com.carcast.oppo.CarLifeHeadUnitProbe
import com.carcast.oppo.OppoCarLinkInspector
import com.carcast.server.CarCastServerService
import com.carcast.shizuku.DeepOppoComponent
import com.carcast.shizuku.ShizukuManager
import com.carcast.shizuku.ShizukuStatus
import com.carcast.ui.JiyueCapsuleTile
import com.carcast.ui.JiyueColors
import com.carcast.ui.JiyueLightColorScheme
import com.carcast.ui.JiyueLogoBadge
import com.carcast.ui.JiyuePowerCircleButton
import com.carcast.ui.JiyueQuickActionButton
import com.carcast.ui.JiyueRadarGridBg
import com.carcast.ui.JiyueSurfaceCard
import com.carcast.util.NetworkUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ShizukuManager.init(this)
        WindowInsetsControllerCompat(window, window.decorView).isAppearanceLightStatusBars = true
        setContent {
            MaterialTheme(colorScheme = JiyueLightColorScheme) {
                CarCastMainScreen()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        ShizukuManager.refreshStatus()
    }
}

@Composable
private fun CarCastMainScreen() {
    val ctx = LocalContext.current
    val store = remember { ConfigStore(ctx) }
    var prefs by remember { mutableStateOf(store.load()) }
    var ips by remember { mutableStateOf(NetworkUtils.localIPv4Addresses()) }
    var tab by remember { mutableIntStateOf(0) }

    val running by CarCastServerService.running.collectAsState()
    val casting by CarCastServerService.casting.collectAsState()
    val virtualMode by CarCastServerService.virtualMode.collectAsState()
    val virtualDisplayId by CarCastServerService.virtualDisplayId.collectAsState()
    val clientCount by CarCastServerService.clientCount.collectAsState()
    val lastError by CarCastServerService.lastError.collectAsState()
    val shizukuStatus by ShizukuManager.status.collectAsState()

    var targetHeight by remember { mutableIntStateOf(1080) }
    var targetFps by remember { mutableIntStateOf(30) }
    var audioEnabled by remember { mutableStateOf(true) }
    var controlEnabled by remember { mutableStateOf(true) }
    var virtualPreset by remember { mutableIntStateOf(0) }
    var virtualDpi by remember { mutableIntStateOf(240) }
    var pendingCastAfterPerm by remember { mutableStateOf(false) }

    fun saveAndNotify(updated: AppPreferences) {
        prefs = updated
        store.save(updated)
        if (running) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_RELOAD_CONFIG
            })
        }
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

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        if (pendingCastAfterPerm) {
            pendingCastAfterPerm = false
            runCatching {
                val mp = ctx.getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
                projectionLauncher.launch(mp.createScreenCaptureIntent())
            }.onFailure {
                Toast.makeText(ctx, "请求录屏失败：${it.message}", Toast.LENGTH_LONG).show()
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
                    prefs = store.load()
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

    fun copyToClipboard(text: String, tip: String) {
        val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText("CarCast", text))
        Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
    }

    fun toggleServer() {
        val reqPerms = mutableListOf(Manifest.permission.RECORD_AUDIO)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            reqPerms += Manifest.permission.POST_NOTIFICATIONS
        }
        permissionLauncher.launch(reqPerms.toTypedArray())
        val action = if (running) CarCastServerService.ACTION_STOP_SERVER else CarCastServerService.ACTION_START_SERVER
        val intent = Intent(ctx, CarCastServerService::class.java).apply { this.action = action }
        if (running) ctx.startService(intent) else ContextCompat.startForegroundService(ctx, intent)
    }

    fun toggleVirtualCast() {
        if (casting && virtualMode) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_STOP_CAST
            })
        } else if (shizukuStatus != ShizukuStatus.READY) {
            if (shizukuStatus == ShizukuStatus.NEED_PERMISSION) {
                ShizukuManager.requestPermission()
            } else {
                val openIntent = ctx.packageManager.getLaunchIntentForPackage("moe.shizuku.privileged.api")
                if (openIntent != null) ctx.startActivity(openIntent)
                else Toast.makeText(ctx, "请先安装并无线调试激活 Shizuku", Toast.LENGTH_LONG).show()
            }
        } else {
            val (vw, vh) = when (virtualPreset) {
                0 -> 1920 to 960
                1 -> 1920 to 1080
                else -> 1280 to 720
            }
            val intent = Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_START_VIRTUAL_CAST
                putExtra(CarCastServerService.EXTRA_WIDTH, vw)
                putExtra(CarCastServerService.EXTRA_HEIGHT, vh)
                putExtra(CarCastServerService.EXTRA_DPI, virtualDpi)
                putExtra(CarCastServerService.EXTRA_FPS, targetFps)
                putExtra(CarCastServerService.EXTRA_CONTROL, controlEnabled)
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

    Scaffold(
        containerColor = JiyueColors.Bg,
        bottomBar = {
            JiyueBottomBar(currentTab = tab, onSelect = { tab = it })
        }
    ) { innerPadding ->
        val mod = Modifier
            .fillMaxSize()
            .padding(innerPadding)

        when (tab) {
            0 -> JiyueHomeDashboard(
                modifier = mod,
                running = running,
                casting = casting,
                virtualMode = virtualMode,
                virtualDisplayId = virtualDisplayId,
                shizukuStatus = shizukuStatus,
                virtualPreset = virtualPreset,
                virtualDpi = virtualDpi,
                targetHeight = targetHeight,
                targetFps = targetFps,
                audioEnabled = audioEnabled,
                controlEnabled = controlEnabled,
                accessibilityReady = CarCastAccessibilityService.isEnabled(),
                clientCount = clientCount,
                port = prefs.port,
                ips = ips,
                lastError = lastError,
                onRefresh = {
                    ips = NetworkUtils.localIPv4Addresses()
                    ShizukuManager.refreshStatus()
                    Toast.makeText(ctx, "已刷新网络与 Shizuku 状态", Toast.LENGTH_SHORT).show()
                },
                onToggleServer = { toggleServer() },
                onToggleVirtualCast = { toggleVirtualCast() },
                onToggleMirrorCast = { toggleMirrorCast() },
                onLaunchCarMode = { ctx.startActivity(Intent(ctx, CarModeActivity::class.java)) },
                onCopyUrl = { url -> copyToClipboard(url, "已复制车机访问地址：$url") },
                onShizukuAction = {
                    when (shizukuStatus) {
                        ShizukuStatus.NEED_PERMISSION -> ShizukuManager.requestPermission()
                        else -> {
                            ShizukuManager.refreshStatus()
                            val openIntent = ctx.packageManager.getLaunchIntentForPackage("moe.shizuku.privileged.api")
                            if (openIntent != null) ctx.startActivity(openIntent)
                            else Toast.makeText(ctx, "请先安装 Shizuku App", Toast.LENGTH_SHORT).show()
                        }
                    }
                },
                onCycleQuality = {
                    virtualPreset = (virtualPreset + 1) % 3
                    targetHeight = if (virtualPreset == 2) 720 else 1080
                    val label = when (virtualPreset) {
                        0 -> "1920×960 极越宽屏"
                        1 -> "1920×1080 16:9"
                        else -> "1280×720 极速"
                    }
                    Toast.makeText(ctx, "画质已切换为：$label", Toast.LENGTH_SHORT).show()
                },
                onToggleAudioAndControl = {
                    audioEnabled = !audioEnabled
                    Toast.makeText(ctx, if (audioEnabled) "已开启系统声音内录" else "已关闭系统声音", Toast.LENGTH_SHORT).show()
                },
                onOpenAccessibility = { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) },
                onJumpTab = { tab = it }
            )

            1 -> OppoAndCarModeTab(
                modifier = mod.padding(horizontal = 16.dp),
                shizukuStatus = shizukuStatus,
                virtualDisplayId = virtualDisplayId,
                onLaunchCarMode = { ctx.startActivity(Intent(ctx, CarModeActivity::class.java)) },
                onCopyText = { text, tip -> copyToClipboard(text, tip) }
            )

            2 -> PortalEditorTab(
                modifier = mod.padding(horizontal = 16.dp),
                prefs = prefs,
                onUpdate = { saveAndNotify(it) },
                onImportCustomSite = { customSiteLauncher.launch(arrayOf("text/html", "application/zip", "*/*")) },
                onClearCustomSite = {
                    store.clearCustomSite()
                    saveAndNotify(store.load())
                }
            )

            3 -> MediaRootsTab(
                modifier = mod.padding(horizontal = 16.dp),
                roots = prefs.mediaRoots,
                onAddRoot = { mediaDirLauncher.launch(null) },
                onRemoveRoot = { id ->
                    saveAndNotify(prefs.copy(mediaRoots = prefs.mediaRoots.filterNot { it.id == id }))
                }
            )
        }
    }
}

/**
 * 1:1 高保真复刻极越 App「全部功能 / 爱车」界面
 */
@Composable
private fun JiyueHomeDashboard(
    modifier: Modifier,
    running: Boolean,
    casting: Boolean,
    virtualMode: Boolean,
    virtualDisplayId: Int,
    shizukuStatus: ShizukuStatus,
    virtualPreset: Int,
    virtualDpi: Int,
    targetHeight: Int,
    targetFps: Int,
    audioEnabled: Boolean,
    controlEnabled: Boolean,
    accessibilityReady: Boolean,
    clientCount: Int,
    port: Int,
    ips: List<String>,
    lastError: String?,
    onRefresh: () -> Unit,
    onToggleServer: () -> Unit,
    onToggleVirtualCast: () -> Unit,
    onToggleMirrorCast: () -> Unit,
    onLaunchCarMode: () -> Unit,
    onCopyUrl: (String) -> Unit,
    onShizukuAction: () -> Unit,
    onCycleQuality: () -> Unit,
    onToggleAudioAndControl: () -> Unit,
    onOpenAccessibility: () -> Unit,
    onJumpTab: (Int) -> Unit
) {
    val primaryUrl = "http://${ips.firstOrNull() ?: "192.168.43.1"}:$port"
    val shizukuSub = when (shizukuStatus) {
        ShizukuStatus.READY -> "已就绪 · UID 2000"
        ShizukuStatus.NEED_PERMISSION -> "点击授权"
        ShizukuStatus.CONNECTING -> "连接中..."
        ShizukuStatus.NOT_RUNNING -> "未启动"
        ShizukuStatus.NOT_INSTALLED -> "未安装"
    }
    val presetText = when (virtualPreset) {
        0 -> "1920×960 · ${targetFps}fps"
        1 -> "1920×1080 · ${targetFps}fps"
        else -> "1280×720 · ${targetFps}fps"
    }

    LazyColumn(
        modifier = modifier.padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // ===== 顶部极越极简标题栏 =====
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 12.dp, bottom = 2.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                JiyueLogoBadge(size = 30.dp)
                Text(
                    text = "全部功能",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Medium,
                    color = JiyueColors.TextPrimary
                )
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    modifier = Modifier
                        .clip(RoundedCornerShape(10.dp))
                        .clickable(onClick = onRefresh)
                        .padding(horizontal = 6.dp, vertical = 4.dp)
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Refresh,
                        contentDescription = "刷新",
                        tint = JiyueColors.IconDark,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(4.dp))
                    Text("刷新", fontSize = 14.sp, color = JiyueColors.TextPrimary)
                }
            }
        }

        // ===== 二级横向分类锚点（仿：快捷功能 / 车控车设 / 用车服务） =====
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(24.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("快捷功能", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.TextPrimary)
                Text(
                    "车联桌面",
                    fontSize = 15.sp,
                    color = JiyueColors.TextSecondary,
                    modifier = Modifier.clickable { onJumpTab(1) }
                )
                Text(
                    "页面定制",
                    fontSize = 15.sp,
                    color = JiyueColors.TextSecondary,
                    modifier = Modifier.clickable { onJumpTab(2) }
                )
            }
        }

        // ===== 5 格无框细线快捷图标横排 =====
        item {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 2.dp),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                JiyueQuickActionButton(Icons.Outlined.PowerSettingsNew, "本地服务", running, onToggleServer)
                JiyueQuickActionButton(Icons.Outlined.DesktopWindows, "独立副屏", casting && virtualMode, onToggleVirtualCast)
                JiyueQuickActionButton(Icons.Outlined.Cast, "主屏镜像", casting && !virtualMode, onToggleMirrorCast)
                JiyueQuickActionButton(Icons.Outlined.DirectionsCar, "车载桌面", false, onLaunchCarMode)
                JiyueQuickActionButton(Icons.Outlined.ContentCopy, "复制地址", false) { onCopyUrl(primaryUrl) }
            }
        }

        // ===== 核心不对称双列 Bento 区（1:1 复刻极越 App 截图） =====
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // 左侧 2 张大卡
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    // 大卡 1：仿「29°C 车内温度」大卡（本地服务与实时投屏总控）
                    JiyueSurfaceCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(174.dp),
                        borderColor = if (running) JiyueColors.Purple.copy(alpha = 0.28f) else JiyueColors.Border,
                        onClick = { onCopyUrl(primaryUrl) }
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(16.dp),
                            verticalArrangement = Arrangement.SpaceBetween
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.Top
                            ) {
                                Column {
                                    Row(verticalAlignment = Alignment.Top) {
                                        Text(
                                            text = if (casting) "LIVE" else "$port",
                                            fontSize = if (casting) 30.sp else 34.sp,
                                            fontWeight = FontWeight.Light,
                                            color = if (casting) JiyueColors.Purple else JiyueColors.TextPrimary
                                        )
                                        if (!casting) {
                                            Text(
                                                text = "端口",
                                                fontSize = 11.sp,
                                                color = JiyueColors.TextSecondary,
                                                modifier = Modifier.padding(top = 6.dp, start = 2.dp)
                                            )
                                        }
                                    }
                                    Spacer(Modifier.height(2.dp))
                                    Text(
                                        text = if (running) "局域网服务在线" else "点击右上启动服务",
                                        fontSize = 13.sp,
                                        color = JiyueColors.TextPrimary
                                    )
                                }
                                JiyuePowerCircleButton(active = running, onClick = onToggleServer)
                            }

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = ips.firstOrNull() ?: "192.168.43.1",
                                    fontSize = 11.sp,
                                    color = JiyueColors.TextSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                    Box(
                                        Modifier
                                            .size(6.dp)
                                            .clip(CircleShape)
                                            .background(if (running) JiyueColors.Purple else Color(0xFFD9DCE6))
                                    )
                                    Box(
                                        Modifier
                                            .size(6.dp)
                                            .clip(CircleShape)
                                            .background(if (casting) JiyueColors.PurpleLight else Color(0xFFE4E6EE))
                                    )
                                }
                            }
                        }
                    }

                    // 大卡 2：仿「C-10... 车辆位置 + 淡网格地图」大卡（车机连接与虚拟副屏状态）
                    JiyueSurfaceCard(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(174.dp),
                        onClick = onLaunchCarMode
                    ) {
                        Box(modifier = Modifier.fillMaxSize()) {
                            JiyueRadarGridBg(active = clientCount > 0 || casting)
                            Column(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(16.dp),
                                verticalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.Top
                                ) {
                                    Column {
                                        Text(
                                            text = if (virtualMode && virtualDisplayId > 0) "副屏#$virtualDisplayId" else "已连 $clientCount 台",
                                            fontSize = 24.sp,
                                            fontWeight = FontWeight.Light,
                                            color = JiyueColors.TextPrimary,
                                            maxLines = 1
                                        )
                                        Spacer(Modifier.height(4.dp))
                                        Text("车机互联状态", fontSize = 13.sp, color = JiyueColors.TextPrimary)
                                    }
                                    JiyuePowerCircleButton(
                                        active = casting && virtualMode,
                                        icon = Icons.Outlined.DirectionsCar,
                                        onClick = onLaunchCarMode
                                    )
                                }
                                Column {
                                    Text(
                                        text = if (casting) (if (virtualMode) "独立副屏推流中" else "主屏镜像推流中") else "待机中",
                                        fontSize = 11.sp,
                                        color = if (casting) JiyueColors.Purple else JiyueColors.TextSecondary
                                    )
                                    Text(
                                        text = "${Build.MANUFACTURER} · DPI $virtualDpi",
                                        fontSize = 11.sp,
                                        color = JiyueColors.TextSecondary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }
                }

                // 右侧 4 张胶囊式功能横卡
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.Key,
                        title = "Shizuku 权限",
                        subtitle = shizukuSub,
                        active = shizukuStatus == ShizukuStatus.READY,
                        modifier = Modifier.height(81.dp),
                        onClick = onShizukuAction
                    )
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.DesktopWindows,
                        title = "独立虚拟副屏",
                        subtitle = if (casting && virtualMode) "运行中 · 点此停止" else "一机双屏 · 免弹窗",
                        active = casting && virtualMode,
                        modifier = Modifier.height(81.dp),
                        onClick = onToggleVirtualCast
                    )
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.HighQuality,
                        title = "画质与帧率",
                        subtitle = presetText,
                        active = false,
                        modifier = Modifier.height(81.dp),
                        onClick = onCycleQuality
                    )
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.TouchApp,
                        title = "反控与声音",
                        subtitle = (if (shizukuStatus == ShizukuStatus.READY) "硬件反控" else if (accessibilityReady) "无障碍反控" else "待授权") +
                            if (audioEnabled) " · 音频开" else " · 静音",
                        active = audioEnabled && (shizukuStatus == ShizukuStatus.READY || accessibilityReady),
                        modifier = Modifier.height(81.dp),
                        onClick = onToggleAudioAndControl
                    )
                }
            }
        }

        if (!lastError.isNullOrBlank()) {
            item {
                JiyueSurfaceCard(
                    modifier = Modifier.fillMaxWidth(),
                    cornerRadius = 18.dp,
                    borderColor = JiyueColors.Danger.copy(alpha = 0.4f)
                ) {
                    Text(
                        text = "⚠️ $lastError",
                        color = JiyueColors.Danger,
                        fontSize = 12.sp,
                        modifier = Modifier.padding(14.dp)
                    )
                }
            }
        }

        // ===== 下方「车控与扩展」2 列双格纯白卡片（仿截图「车控车设」） =====
        item {
            Text(
                text = "车控与互联扩展",
                fontSize = 13.sp,
                color = JiyueColors.TextSecondary,
                modifier = Modifier.padding(start = 4.dp, top = 4.dp)
            )
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.Cast,
                        title = if (casting && !virtualMode) "停止主屏镜像" else "主屏镜像投屏",
                        subtitle = if (casting && !virtualMode) "正在推送 ${targetHeight}P" else "免 Shizuku 可用",
                        active = casting && !virtualMode,
                        modifier = Modifier.weight(1f),
                        onClick = onToggleMirrorCast
                    )
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.SettingsRemote,
                        title = "OPPO 车联探测",
                        subtitle = "穿透强拉 Car+",
                        modifier = Modifier.weight(1f),
                        onClick = { onJumpTab(1) }
                    )
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.DashboardCustomize,
                        title = "自定义车机页",
                        subtitle = "卡片与 HTML 站点",
                        modifier = Modifier.weight(1f),
                        onClick = { onJumpTab(2) }
                    )
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.Movie,
                        title = "本地影音库",
                        subtitle = "60fps 硬件直解",
                        modifier = Modifier.weight(1f),
                        onClick = { onJumpTab(3) }
                    )
                }
                if (shizukuStatus != ShizukuStatus.READY && !accessibilityReady) {
                    JiyueCapsuleTile(
                        icon = Icons.Outlined.Tune,
                        title = "开启无障碍触摸反控（无 Shizuku 备选）",
                        subtitle = "前往系统无障碍设置开启 CarCast 触摸反控",
                        onClick = onOpenAccessibility
                    )
                }
            }
        }

        item { Spacer(Modifier.height(14.dp)) }
    }
}

/**
 * 仿极越 App 极简纯白底栏（4 格细线图标 + 极越紫选中态）
 */
@Composable
private fun JiyueBottomBar(
    currentTab: Int,
    onSelect: (Int) -> Unit
) {
    val items = listOf(
        Triple(0, "智联", Icons.Outlined.DirectionsCar),
        Triple(1, "车联", Icons.Outlined.Layers),
        Triple(2, "页面", Icons.Outlined.DashboardCustomize),
        Triple(3, "影音", Icons.Outlined.Movie)
    )
    Surface(color = JiyueColors.Card, shadowElevation = 8.dp) {
        Column {
            HorizontalDivider(thickness = 0.5.dp, color = JiyueColors.Border)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                items.forEach { (idx, label, icon) ->
                    val selected = idx == currentTab
                    val tint = if (selected) JiyueColors.Purple else JiyueColors.TextSecondary
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        modifier = Modifier
                            .clip(RoundedCornerShape(12.dp))
                            .clickable { onSelect(idx) }
                            .padding(horizontal = 18.dp, vertical = 4.dp)
                    ) {
                        Icon(icon, contentDescription = label, tint = tint, modifier = Modifier.size(23.dp))
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = label,
                            fontSize = 11.sp,
                            color = tint,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun OppoAndCarModeTab(
    modifier: Modifier,
    shizukuStatus: ShizukuStatus,
    virtualDisplayId: Int,
    onLaunchCarMode: () -> Unit,
    onCopyText: (String, String) -> Unit
) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    var scanned by remember { mutableStateOf(OppoCarLinkInspector.scanOppoCarPackages(ctx)) }
    var deepList by remember { mutableStateOf<List<DeepOppoComponent>>(emptyList()) }
    var deepTip by remember { mutableStateOf("") }
    val probeRunning by CarLifeHeadUnitProbe.running.collectAsState()
    val probeLogs by CarLifeHeadUnitProbe.logs.collectAsState()

    LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text(
                "车联与桌面",
                fontSize = 20.sp,
                fontWeight = FontWeight.SemiBold,
                color = JiyueColors.TextPrimary,
                modifier = Modifier.padding(top = 14.dp, bottom = 2.dp)
            )
        }

        item {
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("iOS 27 极越紫横屏车载桌面", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.TextPrimary)
                    Text("Shizuku 独立副屏模式下会自动在虚拟屏启动；也可手动在主屏或指定虚拟副屏打开。", fontSize = 12.sp, color = JiyueColors.TextSecondary)
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = onLaunchCarMode,
                            colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                            shape = RoundedCornerShape(999.dp)
                        ) { Text("主屏打开桌面") }
                        if (shizukuStatus == ShizukuStatus.READY && virtualDisplayId > 0) {
                            OutlinedButton(
                                onClick = {
                                    scope.launch(Dispatchers.IO) {
                                        val out = ShizukuManager.launchComponent(ctx.packageName, CarModeActivity::class.java.name, virtualDisplayId)
                                        withContext(Dispatchers.Main) {
                                            Toast.makeText(ctx, if (out.isBlank()) "已拉起至虚拟屏 #$virtualDisplayId" else out.take(80), Toast.LENGTH_SHORT).show()
                                        }
                                    }
                                },
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("拉到虚拟副屏 #$virtualDisplayId") }
                        }
                    }
                }
            }
        }

        item {
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Shizuku 穿透扫描 & 强拉 OPPO Car+", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.TextPrimary)
                    if (shizukuStatus != ShizukuStatus.READY) {
                        Text("需先在「智联」页激活并授权 Shizuku，即可穿透扫描含 exported=false 的全部隐藏 Activity。", fontSize = 12.sp, color = JiyueColors.Purple)
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    deepTip = "正在穿透 dumpsys 扫描..."
                                    scope.launch(Dispatchers.IO) {
                                        val found = ShizukuManager.dumpDeepOppoActivities()
                                        withContext(Dispatchers.Main) {
                                            deepList = found
                                            deepTip = "共扫出 ${found.size} 个 OPPO/CarLife 组件"
                                        }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                                shape = RoundedCornerShape(999.dp)
                            ) { Text("穿透扫描全部组件") }
                            if (deepList.isNotEmpty()) {
                                OutlinedButton(
                                    onClick = {
                                        val report = deepList.joinToString("\n") { "${it.packageName}/${it.className}" }
                                        onCopyText(report, "已复制 ${deepList.size} 个组件列表")
                                    },
                                    shape = RoundedCornerShape(999.dp)
                                ) { Text("复制全部") }
                            }
                        }
                        if (deepTip.isNotBlank()) {
                            Text(deepTip, fontSize = 12.sp, color = JiyueColors.Purple)
                        }
                    }
                }
            }
        }

        items(deepList.take(30), key = { "${it.packageName}/${it.className}" }) { comp ->
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 18.dp) {
                Row(
                    modifier = Modifier.padding(12.dp).fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(comp.shortName, fontWeight = FontWeight.Medium, fontSize = 14.sp, color = JiyueColors.TextPrimary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(comp.packageName, fontSize = 11.sp, color = JiyueColors.TextSecondary)
                    }
                    OutlinedButton(onClick = {
                        scope.launch(Dispatchers.IO) {
                            val out = ShizukuManager.launchComponent(comp.packageName, comp.className, -1)
                            withContext(Dispatchers.Main) {
                                Toast.makeText(ctx, out.trim().ifEmpty { "已强拉到主屏" }.take(90), Toast.LENGTH_SHORT).show()
                            }
                        }
                    }, shape = RoundedCornerShape(999.dp)) { Text("主屏", fontSize = 12.sp) }
                    if (virtualDisplayId > 0) {
                        Button(
                            onClick = {
                                scope.launch(Dispatchers.IO) {
                                    val out = ShizukuManager.launchComponent(comp.packageName, comp.className, virtualDisplayId)
                                    withContext(Dispatchers.Main) {
                                        Toast.makeText(ctx, out.trim().ifEmpty { "已强拉到副屏 #$virtualDisplayId" }.take(90), Toast.LENGTH_SHORT).show()
                                    }
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                            shape = RoundedCornerShape(999.dp)
                        ) { Text("副屏", fontSize = 12.sp) }
                    }
                }
            }
        }

        item {
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("公开入口与 CarLife 协议实验", fontSize = 16.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.TextPrimary)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = {
                            OppoCarLinkInspector.launchBestOppoCarEntry(ctx)
                                .onSuccess { Toast.makeText(ctx, "已调起：$it", Toast.LENGTH_SHORT).show() }
                                .onFailure { Toast.makeText(ctx, "调起失败：${it.message}", Toast.LENGTH_LONG).show() }
                        }, shape = RoundedCornerShape(999.dp)) { Text("默认 Car+") }
                        OutlinedButton(onClick = {
                            scanned = OppoCarLinkInspector.scanOppoCarPackages(ctx)
                            onCopyText(OppoCarLinkInspector.exportReport(scanned), "已复制公开扫描报告")
                        }, shape = RoundedCornerShape(999.dp)) { Text("复制报告") }
                        Button(
                            onClick = { if (probeRunning) CarLifeHeadUnitProbe.stop() else CarLifeHeadUnitProbe.start() },
                            colors = ButtonDefaults.buttonColors(containerColor = if (probeRunning) JiyueColors.Danger else JiyueColors.Purple),
                            shape = RoundedCornerShape(999.dp)
                        ) { Text(if (probeRunning) "停 CarLife" else "启 CarLife") }
                    }
                    if (probeLogs.isNotEmpty()) {
                        Text(probeLogs.take(8).joinToString("\n"), fontSize = 11.sp, color = JiyueColors.Purple)
                    }
                }
            }
        }

        item { Spacer(Modifier.height(12.dp)) }
    }
}

@Composable
private fun PortalEditorTab(
    modifier: Modifier,
    prefs: AppPreferences,
    onUpdate: (AppPreferences) -> Unit,
    onImportCustomSite: () -> Unit,
    onClearCustomSite: () -> Unit
) {
    var newTitle by remember { mutableStateOf("") }
    var newUrl by remember { mutableStateOf("https://") }
    val cfg = prefs.portalConfig

    LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text(
                "自定义车机页面",
                fontSize = 20.sp,
                fontWeight = FontWeight.SemiBold,
                color = JiyueColors.TextPrimary,
                modifier = Modifier.padding(top = 14.dp, bottom = 2.dp)
            )
        }

        item {
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("首页展示模式（修改后车机端实时热更新）", fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = "dashboard"))) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (cfg.portalMode == "dashboard") JiyueColors.Purple else JiyueColors.CardSubtle,
                                contentColor = if (cfg.portalMode == "dashboard") Color.White else JiyueColors.TextPrimary
                            ),
                            shape = RoundedCornerShape(999.dp)
                        ) { Text("iOS 27 仪表盘") }
                        Button(
                            onClick = { onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = "custom_site"))) },
                            colors = ButtonDefaults.buttonColors(
                                containerColor = if (cfg.portalMode == "custom_site") JiyueColors.Purple else JiyueColors.CardSubtle,
                                contentColor = if (cfg.portalMode == "custom_site") Color.White else JiyueColors.TextPrimary
                            ),
                            shape = RoundedCornerShape(999.dp)
                        ) { Text("自定义 HTML 站点") }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                        Text("显示悬浮时钟", modifier = Modifier.weight(1f), color = JiyueColors.TextPrimary)
                        Switch(
                            checked = cfg.showClock,
                            colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple),
                            onCheckedChange = { onUpdate(prefs.copy(portalConfig = cfg.copy(showClock = it))) }
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = onImportCustomSite, shape = RoundedCornerShape(999.dp)) {
                            Text("导入 HTML / ZIP 站点")
                        }
                        if (prefs.customSiteConfigured) {
                            OutlinedButton(onClick = onClearCustomSite, shape = RoundedCornerShape(999.dp)) {
                                Text("清除站点", color = JiyueColors.Danger)
                            }
                        }
                    }
                }
            }
        }

        items(cfg.widgets.sortedBy { it.order }, key = { it.id }) { widget ->
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 18.dp) {
                Row(
                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp).fillMaxWidth(),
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
                        Text(widget.title, fontWeight = FontWeight.Medium, color = JiyueColors.TextPrimary)
                        Text(widget.url ?: widget.subtitle, fontSize = 12.sp, color = JiyueColors.TextSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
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

        item {
            JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("添加快捷网址卡片", fontWeight = FontWeight.SemiBold, color = JiyueColors.TextPrimary)
                    OutlinedTextField(value = newTitle, onValueChange = { newTitle = it }, label = { Text("卡片名称") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = newUrl, onValueChange = { newUrl = it }, label = { Text("网址（推荐 m. 极速移动版）") }, modifier = Modifier.fillMaxWidth())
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

        item { Spacer(Modifier.height(12.dp)) }
    }
}

@Composable
private fun MediaRootsTab(
    modifier: Modifier,
    roots: List<MediaRootConfig>,
    onAddRoot: () -> Unit,
    onRemoveRoot: (String) -> Unit
) {
    LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Text(
                "本地影音库",
                fontSize = 20.sp,
                fontWeight = FontWeight.SemiBold,
                color = JiyueColors.TextPrimary,
                modifier = Modifier.padding(top = 14.dp, bottom = 2.dp)
            )
        }
        item {
            JiyueCapsuleTile(
                icon = Icons.Outlined.FolderOpen,
                title = "添加手机本地电影 / 音乐目录",
                subtitle = "支持 HTTP 206 范围流，车机 60fps 硬件直解",
                active = true,
                onClick = onAddRoot
            )
        }
        if (roots.isEmpty()) {
            item {
                JiyueSurfaceCard(modifier = Modifier.fillMaxWidth()) {
                    Text(
                        "尚未添加目录，点击上方按钮通过系统文件授权添加。",
                        color = JiyueColors.TextSecondary,
                        fontSize = 13.sp,
                        modifier = Modifier.padding(18.dp)
                    )
                }
            }
        } else {
            items(roots, key = { it.id }) { root ->
                JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 18.dp) {
                    Row(
                        modifier = Modifier.padding(14.dp).fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Outlined.FolderOpen, contentDescription = null, tint = JiyueColors.Purple, modifier = Modifier.size(22.dp))
                        Spacer(Modifier.width(12.dp))
                        Text(root.name, modifier = Modifier.weight(1f), fontWeight = FontWeight.Medium, color = JiyueColors.TextPrimary)
                        OutlinedButton(onClick = { onRemoveRoot(root.id) }, shape = RoundedCornerShape(999.dp)) {
                            Text("移除", color = JiyueColors.Danger, fontSize = 12.sp)
                        }
                    }
                }
            }
        }
    }
}

private fun queryDisplayName(context: Context, uri: Uri): String? {
    context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) return cursor.getString(0)
    }
    return null
}
