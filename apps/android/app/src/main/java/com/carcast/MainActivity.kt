package com.carcast

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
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
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.documentfile.provider.DocumentFile
import com.carcast.carmode.CarModeActivity
import com.carcast.control.CarCastAccessibilityService
import com.carcast.data.ConfigStore
import com.carcast.model.MediaRootConfig
import com.carcast.model.PortalWidget
import com.carcast.oppo.CarLifeHeadUnitProbe
import com.carcast.oppo.OppoCarLinkInspector
import com.carcast.server.CarCastServerService
import com.carcast.shizuku.DeepOppoComponent
import com.carcast.shizuku.ShizukuManager
import com.carcast.shizuku.ShizukuStatus
import com.carcast.util.NetworkUtils
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.UUID

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        ShizukuManager.init(this)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme()) {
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
    // 0: 1920x960 极越宽屏, 1: 1920x1080 16:9, 2: 1280x720 极速
    var virtualPreset by remember { mutableIntStateOf(0) }
    var virtualDpi by remember { mutableIntStateOf(240) }

    fun saveAndNotify(updated: com.carcast.model.AppPreferences) {
        prefs = updated
        store.save(updated)
        if (running) {
            ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                action = CarCastServerService.ACTION_RELOAD_CONFIG
            })
        }
    }

    var pendingCastAfterPerm by remember { mutableStateOf(false) }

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

    Scaffold(
        bottomBar = {
            NavigationBar {
                NavigationBarItem(selected = tab == 0, onClick = { tab = 0 }, icon = { Text("📡") }, label = { Text("投屏") })
                NavigationBarItem(selected = tab == 1, onClick = { tab = 1 }, icon = { Text("🚗") }, label = { Text("车联桌面") })
                NavigationBarItem(selected = tab == 2, onClick = { tab = 2 }, icon = { Text("🎨") }, label = { Text("自定义页") })
                NavigationBarItem(selected = tab == 3, onClick = { tab = 3 }, icon = { Text("🎬") }, label = { Text("本地影音") })
            }
        }
    ) { innerPadding ->
        val mod = Modifier
            .fillMaxSize()
            .padding(innerPadding)
            .padding(16.dp)

        when (tab) {
            0 -> ServerAndCastTab(
                modifier = mod,
                running = running,
                casting = casting,
                virtualMode = virtualMode,
                virtualDisplayId = virtualDisplayId,
                shizukuStatus = shizukuStatus,
                virtualPreset = virtualPreset,
                virtualDpi = virtualDpi,
                clientCount = clientCount,
                lastError = lastError,
                port = prefs.port,
                ips = ips,
                targetHeight = targetHeight,
                targetFps = targetFps,
                audioEnabled = audioEnabled,
                controlEnabled = controlEnabled,
                accessibilityReady = CarCastAccessibilityService.isEnabled(),
                onRefreshIps = {
                    ips = NetworkUtils.localIPv4Addresses()
                    ShizukuManager.refreshStatus()
                },
                onShizukuAction = {
                    when (shizukuStatus) {
                        ShizukuStatus.NEED_PERMISSION -> ShizukuManager.requestPermission()
                        ShizukuStatus.NOT_RUNNING, ShizukuStatus.NOT_INSTALLED -> {
                            ShizukuManager.refreshStatus()
                            val openIntent = ctx.packageManager.getLaunchIntentForPackage("moe.shizuku.privileged.api")
                            if (openIntent != null) ctx.startActivity(openIntent)
                            else Toast.makeText(ctx, "请先安装并激活 Shizuku App", Toast.LENGTH_LONG).show()
                        }
                        else -> ShizukuManager.refreshStatus()
                    }
                },
                onVirtualPresetChange = { virtualPreset = it },
                onVirtualDpiChange = { virtualDpi = it },
                onToggleVirtualCast = {
                    if (casting && virtualMode) {
                        ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                            action = CarCastServerService.ACTION_STOP_CAST
                        })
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
                },
                onCopyUrl = { url ->
                    val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("CarCast URL", url))
                    Toast.makeText(ctx, "已复制：$url", Toast.LENGTH_SHORT).show()
                },
                onToggleServer = {
                    val reqPerms = mutableListOf(Manifest.permission.RECORD_AUDIO)
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                        reqPerms += Manifest.permission.POST_NOTIFICATIONS
                    }
                    permissionLauncher.launch(reqPerms.toTypedArray())
                    val action = if (running) CarCastServerService.ACTION_STOP_SERVER else CarCastServerService.ACTION_START_SERVER
                    val intent = Intent(ctx, CarCastServerService::class.java).apply { this.action = action }
                    if (running) ctx.startService(intent) else ContextCompat.startForegroundService(ctx, intent)
                },
                onToggleCast = {
                    if (casting) {
                        ctx.startService(Intent(ctx, CarCastServerService::class.java).apply {
                            action = CarCastServerService.ACTION_STOP_CAST
                        })
                    } else {
                        val missingPerms = mutableListOf<String>()
                        if (audioEnabled && ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                            missingPerms += Manifest.permission.RECORD_AUDIO
                        }
                        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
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
                },
                onOpenAccessibility = {
                    ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
                },
                onTargetHeightChange = { targetHeight = it },
                onTargetFpsChange = { targetFps = it },
                onAudioChange = { audioEnabled = it },
                onControlChange = { controlEnabled = it }
            )

            1 -> OppoAndCarModeTab(
                modifier = mod,
                shizukuStatus = shizukuStatus,
                virtualDisplayId = virtualDisplayId,
                onLaunchCarMode = {
                    ctx.startActivity(Intent(ctx, CarModeActivity::class.java))
                },
                onCopyText = { text, tip ->
                    val cm = ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                    cm.setPrimaryClip(ClipData.newPlainText("CarCast Report", text))
                    Toast.makeText(ctx, tip, Toast.LENGTH_SHORT).show()
                }
            )

            2 -> PortalEditorTab(
                modifier = mod,
                prefs = prefs,
                onUpdate = { saveAndNotify(it) },
                onImportCustomSite = { customSiteLauncher.launch(arrayOf("text/html", "application/zip", "*/*")) },
                onClearCustomSite = {
                    store.clearCustomSite()
                    saveAndNotify(store.load())
                }
            )

            3 -> MediaRootsTab(
                modifier = mod,
                roots = prefs.mediaRoots,
                onAddRoot = { mediaDirLauncher.launch(null) },
                onRemoveRoot = { id ->
                    saveAndNotify(prefs.copy(mediaRoots = prefs.mediaRoots.filterNot { it.id == id }))
                }
            )
        }
    }
}

@Composable
private fun ServerAndCastTab(
    modifier: Modifier,
    running: Boolean,
    casting: Boolean,
    virtualMode: Boolean,
    virtualDisplayId: Int,
    shizukuStatus: ShizukuStatus,
    virtualPreset: Int,
    virtualDpi: Int,
    clientCount: Int,
    lastError: String?,
    port: Int,
    ips: List<String>,
    targetHeight: Int,
    targetFps: Int,
    audioEnabled: Boolean,
    controlEnabled: Boolean,
    accessibilityReady: Boolean,
    onRefreshIps: () -> Unit,
    onShizukuAction: () -> Unit,
    onVirtualPresetChange: (Int) -> Unit,
    onVirtualDpiChange: (Int) -> Unit,
    onToggleVirtualCast: () -> Unit,
    onCopyUrl: (String) -> Unit,
    onToggleServer: () -> Unit,
    onToggleCast: () -> Unit,
    onOpenAccessibility: () -> Unit,
    onTargetHeightChange: (Int) -> Unit,
    onTargetFpsChange: (Int) -> Unit,
    onAudioChange: (Boolean) -> Unit,
    onControlChange: (Boolean) -> Unit
) {
    val shizukuText = when (shizukuStatus) {
        ShizukuStatus.NOT_INSTALLED -> "未安装 Shizuku（请先安装并无线调试激活）"
        ShizukuStatus.NOT_RUNNING -> "Shizuku 未运行（请打开 Shizuku 激活）"
        ShizukuStatus.NEED_PERMISSION -> "Shizuku 已运行，点击授权给 CarCast"
        ShizukuStatus.CONNECTING -> "正在连接 Shizuku 服务..."
        ShizukuStatus.READY -> "✅ Shizuku 已就绪 (UID 2000 · 免无障碍反控)"
    }
    val presetLabel = when (virtualPreset) {
        0 -> "1920×960 (极越宽屏)"
        1 -> "1920×1080 (16:9)"
        else -> "1280×720 (极速)"
    }

    LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("CarCast 车机智投服务器", style = MaterialTheme.typography.titleLarge, fontWeight = FontWeight.Bold)
                    Text("状态：${if (running) "在线 · 已连车机 $clientCount 台" else "已停止"}")
                    val primary = "http://${ips.firstOrNull() ?: "192.168.43.1"}:$port"
                    Text("车机浏览器访问：$primary", fontWeight = FontWeight.Bold, color = Color(0xFF38BDF8))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = onToggleServer) {
                            Text(if (running) "停止服务" else "启动本地服务")
                        }
                        OutlinedButton(onClick = { onCopyUrl(primary) }) { Text("复制地址") }
                        OutlinedButton(onClick = onRefreshIps) { Text("刷新") }
                    }
                    if (ips.size > 1) {
                        Text("全部可用地址：${ips.joinToString(" , ") { "http://$it:$port" }}", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("🚀 Shizuku 独立虚拟车载副屏（一机双屏）", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text(
                        shizukuText,
                        color = if (shizukuStatus == ShizukuStatus.READY) Color(0xFF4ADE80) else Color(0xFFFBBF24),
                        style = MaterialTheme.typography.bodySmall
                    )
                    if (shizukuStatus != ShizukuStatus.READY) {
                        OutlinedButton(onClick = onShizukuAction) {
                            Text(if (shizukuStatus == ShizukuStatus.NEED_PERMISSION) "点击授权 Shizuku" else "打开/刷新 Shizuku")
                        }
                    } else {
                        Text("手机主屏锁屏或刷微信，车机独立跑横屏车载桌面与导航，免录屏弹窗、免无障碍反控。", style = MaterialTheme.typography.bodySmall)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { onVirtualPresetChange((virtualPreset + 1) % 3) }) {
                                Text("尺寸: $presetLabel")
                            }
                            OutlinedButton(onClick = { onVirtualDpiChange(if (virtualDpi == 240) 280 else 240) }) {
                                Text("DPI: $virtualDpi")
                            }
                        }
                        if (virtualMode && virtualDisplayId > 0) {
                            Text("🟢 当前独立虚拟副屏运行中：Display #$virtualDisplayId", color = Color(0xFF38BDF8), fontWeight = FontWeight.Bold)
                        }
                        Button(
                            onClick = onToggleVirtualCast,
                            colors = ButtonDefaults.buttonColors(containerColor = if (casting && virtualMode) Color(0xFFDC2626) else Color(0xFF0284C7)),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(if (casting && virtualMode) "⏹ 停止独立虚拟副屏" else "🚀 启动独立虚拟副屏投屏")
                        }
                    }
                    if (!lastError.isNullOrBlank()) {
                        Text("⚠️ $lastError", color = Color(0xFFF87171), style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        }

        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("📱 普通主屏镜像投屏（无需 Shizuku）", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { onTargetHeightChange(if (targetHeight == 1080) 720 else 1080) }) {
                            Text("清晰度: ${targetHeight}P")
                        }
                        OutlinedButton(onClick = { onTargetFpsChange(if (targetFps == 30) 60 else 30) }) {
                            Text("帧率: ${targetFps}fps")
                        }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                        Text("同步系统声音（AudioPlaybackCapture）", modifier = Modifier.weight(1f))
                        Switch(checked = audioEnabled, onCheckedChange = onAudioChange)
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                        Text("允许车机触摸反控", modifier = Modifier.weight(1f))
                        Switch(checked = controlEnabled, onCheckedChange = onControlChange)
                    }
                    if (shizukuStatus != ShizukuStatus.READY && !accessibilityReady) {
                        OutlinedButton(onClick = onOpenAccessibility) {
                            Text("无 Shizuku 时开启无障碍反控权限")
                        }
                    } else {
                        Text(
                            if (shizukuStatus == ShizukuStatus.READY) "✅ 将优先使用 Shizuku 硬件级精准反控" else "✅ 无障碍触摸反控权限已就绪",
                            color = Color(0xFF4ADE80)
                        )
                    }
                    Button(
                        onClick = onToggleCast,
                        colors = ButtonDefaults.buttonColors(containerColor = if (casting && !virtualMode) Color(0xFFDC2626) else Color(0xFF16A34A)),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(if (casting && !virtualMode) "⏹ 停止主屏投屏" else "▶ 开始主屏镜像投屏")
                    }
                }
            }
        }
    }
}

@Composable
private fun PortalEditorTab(
    modifier: Modifier,
    prefs: com.carcast.model.AppPreferences,
    onUpdate: (com.carcast.model.AppPreferences) -> Unit,
    onImportCustomSite: () -> Unit,
    onClearCustomSite: () -> Unit
) {
    var newTitle by remember { mutableStateOf("") }
    var newUrl by remember { mutableStateOf("https://") }
    val cfg = prefs.portalConfig

    LazyColumn(modifier = modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("自定义首页模式", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = { onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = "dashboard"))) },
                            enabled = cfg.portalMode != "dashboard"
                        ) { Text("可视化仪表盘") }
                        Button(
                            onClick = { onUpdate(prefs.copy(portalConfig = cfg.copy(portalMode = "custom_site"))) },
                            enabled = cfg.portalMode != "custom_site"
                        ) { Text("自定义 HTML 站点") }
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                        Text("大号时钟", modifier = Modifier.weight(1f))
                        Switch(
                            checked = cfg.showClock,
                            onCheckedChange = { onUpdate(prefs.copy(portalConfig = cfg.copy(showClock = it))) }
                        )
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = onImportCustomSite) { Text("导入 HTML / ZIP 站点") }
                        if (prefs.customSiteConfigured) {
                            OutlinedButton(onClick = onClearCustomSite) { Text("清除自定义站点") }
                        }
                    }
                }
            }
        }

        items(cfg.widgets.sortedBy { it.order }, key = { it.id }) { widget ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.padding(12.dp).fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Switch(
                        checked = widget.enabled,
                        onCheckedChange = { checked ->
                            val next = cfg.widgets.map { if (it.id == widget.id) it.copy(enabled = checked) else it }
                            onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = next)))
                        }
                    )
                    Column(modifier = Modifier.weight(1f).padding(horizontal = 10.dp)) {
                        Text(widget.title, fontWeight = FontWeight.Bold)
                        Text(widget.url ?: widget.subtitle, style = MaterialTheme.typography.bodySmall)
                    }
                    if (widget.type == "link") {
                        OutlinedButton(onClick = {
                            val next = cfg.widgets.filterNot { it.id == widget.id }
                            onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = next)))
                        }) { Text("删") }
                    }
                }
            }
        }

        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("添加快捷网址卡片", fontWeight = FontWeight.Bold)
                    OutlinedTextField(value = newTitle, onValueChange = { newTitle = it }, label = { Text("卡片名称") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(value = newUrl, onValueChange = { newUrl = it }, label = { Text("网址（推荐 m. 移动版）") }, modifier = Modifier.fillMaxWidth())
                    Button(onClick = {
                        if (newTitle.isNotBlank()) {
                            val nextOrder = (cfg.widgets.maxOfOrNull { it.order } ?: -1) + 1
                            val item = PortalWidget(
                                id = "link_${UUID.randomUUID().toString().take(6)}",
                                type = "link",
                                title = newTitle.trim(),
                                subtitle = newUrl.removePrefix("https://").removePrefix("http://"),
                                url = newUrl.trim(),
                                enabled = true,
                                order = nextOrder
                            )
                            onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = cfg.widgets + item)))
                            newTitle = ""
                            newUrl = "https://"
                        }
                    }) { Text("添加到车机主页") }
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
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("仿 OPPO Car+ 横屏车载桌面", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Text("在 Shizuku 独立副屏模式下会自动在虚拟屏中打开；也可在此手动打开到当前屏幕或虚拟屏。", style = MaterialTheme.typography.bodySmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(
                            onClick = onLaunchCarMode,
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0284C7))
                        ) { Text("主屏打开桌面") }
                        if (shizukuStatus == ShizukuStatus.READY && virtualDisplayId > 0) {
                            Button(
                                onClick = {
                                    scope.launch(Dispatchers.IO) {
                                        val out = ShizukuManager.launchComponent(ctx.packageName, CarModeActivity::class.java.name, virtualDisplayId)
                                        withContext(Dispatchers.Main) {
                                            Toast.makeText(ctx, if (out.isBlank()) "已拉起至虚拟屏 #$virtualDisplayId" else out.take(80), Toast.LENGTH_SHORT).show()
                                        }
                                    }
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF16A34A))
                            ) { Text("拉到虚拟副屏 #$virtualDisplayId") }
                        }
                    }
                }
            }
        }

        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("🔓 Shizuku 穿透扫描 & 强拉 OPPO Car+ 隐藏组件", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    if (shizukuStatus != ShizukuStatus.READY) {
                        Text("需先在「投屏」页激活并授权 Shizuku，即可穿透扫描含 exported=false 的全部隐藏 Activity 并强拉。", style = MaterialTheme.typography.bodySmall, color = Color(0xFFFBBF24))
                    } else {
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(onClick = {
                                deepTip = "正在穿透 dumpsys 扫描..."
                                scope.launch(Dispatchers.IO) {
                                    val found = ShizukuManager.dumpDeepOppoActivities()
                                    withContext(Dispatchers.Main) {
                                        deepList = found
                                        deepTip = "共扫出 ${found.size} 个 OPPO/CarLife 隐藏与公开 Activity"
                                    }
                                }
                            }) { Text("穿透扫描全部组件") }
                            if (deepList.isNotEmpty()) {
                                OutlinedButton(onClick = {
                                    val report = deepList.joinToString("\n") { "${it.packageName}/${it.className}" }
                                    onCopyText(report, "已复制 ${deepList.size} 个隐藏组件列表")
                                }) { Text("复制全部") }
                            }
                        }
                        if (deepTip.isNotBlank()) {
                            Text(deepTip, style = MaterialTheme.typography.bodySmall, color = Color(0xFF38BDF8))
                        }
                    }
                }
            }
        }

        items(deepList.take(30), key = { "${it.packageName}/${it.className}" }) { comp ->
            Card(modifier = Modifier.fillMaxWidth()) {
                Row(
                    modifier = Modifier.padding(12.dp).fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(comp.shortName, fontWeight = FontWeight.Bold, style = MaterialTheme.typography.bodyMedium)
                        Text(comp.packageName, style = MaterialTheme.typography.bodySmall, color = Color(0xFF94A3B8))
                    }
                    OutlinedButton(onClick = {
                        scope.launch(Dispatchers.IO) {
                            val out = ShizukuManager.launchComponent(comp.packageName, comp.className, -1)
                            withContext(Dispatchers.Main) {
                                Toast.makeText(ctx, out.trim().ifEmpty { "已强拉到主屏" }.take(90), Toast.LENGTH_SHORT).show()
                            }
                        }
                    }) { Text("主屏") }
                    if (virtualDisplayId > 0) {
                        Button(onClick = {
                            scope.launch(Dispatchers.IO) {
                                val out = ShizukuManager.launchComponent(comp.packageName, comp.className, virtualDisplayId)
                                withContext(Dispatchers.Main) {
                                    Toast.makeText(ctx, out.trim().ifEmpty { "已强拉到虚拟屏 #$virtualDisplayId" }.take(90), Toast.LENGTH_SHORT).show()
                                }
                            }
                        }) { Text("副屏") }
                    }
                }
            }
        }

        item {
            Card(modifier = Modifier.fillMaxWidth()) {
                Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("OPPO Car+ 公开入口与本机 CarLife 实验", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = {
                            OppoCarLinkInspector.launchBestOppoCarEntry(ctx)
                                .onSuccess { Toast.makeText(ctx, "已调起：$it", Toast.LENGTH_SHORT).show() }
                                .onFailure { Toast.makeText(ctx, "调起失败：${it.message}", Toast.LENGTH_LONG).show() }
                        }) { Text("默认调起 Car+") }
                        OutlinedButton(onClick = {
                            scanned = OppoCarLinkInspector.scanOppoCarPackages(ctx)
                            onCopyText(OppoCarLinkInspector.exportReport(scanned), "已复制公开扫描报告")
                        }) { Text("复制公开报告") }
                        Button(
                            onClick = {
                                if (probeRunning) CarLifeHeadUnitProbe.stop() else CarLifeHeadUnitProbe.start()
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = if (probeRunning) Color(0xFFDC2626) else Color(0xFF16A34A))
                        ) { Text(if (probeRunning) "停 CarLife" else "启 CarLife") }
                    }
                    if (probeLogs.isNotEmpty()) {
                        Text(probeLogs.take(8).joinToString("\n"), style = MaterialTheme.typography.bodySmall, color = Color(0xFF7DD3FC))
                    }
                }
            }
        }
    }
}

@Composable
private fun MediaRootsTab(
    modifier: Modifier,
    roots: List<MediaRootConfig>,
    onAddRoot: () -> Unit,
    onRemoveRoot: (String) -> Unit
) {
    Column(modifier = modifier, verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Button(onClick = onAddRoot, modifier = Modifier.fillMaxWidth()) {
            Text("+ 添加手机本地电影 / 音乐目录（SAF 授权）")
        }
        if (roots.isEmpty()) {
            Spacer(Modifier.height(24.dp))
            Text("尚未添加目录。添加后车机浏览器打开 /media 即可 60fps 硬解直播。")
        } else {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(roots, key = { it.id }) { root ->
                    Card(modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.padding(14.dp).fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text("📁 ${root.name}", modifier = Modifier.weight(1f), fontWeight = FontWeight.Bold)
                            OutlinedButton(onClick = { onRemoveRoot(root.id) }) { Text("移除") }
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
