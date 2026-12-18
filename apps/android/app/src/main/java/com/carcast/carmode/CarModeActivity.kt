package com.carcast.carmode

import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.Display
import android.view.KeyEvent
import android.view.WindowManager
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.runtime.rememberCoroutineScope
import com.carcast.shizuku.ShizukuManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.carcast.MainActivity
import com.carcast.data.ConfigStore
import com.carcast.oppo.LaunchableApp
import com.carcast.oppo.OppoCarLinkInspector
import com.carcast.server.CarCastServerService
import kotlinx.coroutines.delay
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class CarModeActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        enterImmersiveMode()

        val hostDisplayId = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            display?.displayId ?: Display.DEFAULT_DISPLAY
        } else {
            @Suppress("DEPRECATION")
            windowManager.defaultDisplay.displayId
        }

        setContent {
            MaterialTheme(colorScheme = darkColorScheme()) {
                CarModeScreen(
                    currentDisplayId = hostDisplayId,
                    onBackToConsole = {
                        if (hostDisplayId == Display.DEFAULT_DISPLAY) {
                            startActivity(Intent(this, MainActivity::class.java).apply {
                                addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
                            })
                            finish()
                        } else {
                            Toast.makeText(this, "当前运行在独立虚拟副屏 #$hostDisplayId，请在手机主屏操作控制台", Toast.LENGTH_SHORT).show()
                        }
                    }
                )
            }
        }
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) enterImmersiveMode()
    }

    private fun enterImmersiveMode() {
        WindowCompat.setDecorFitsSystemWindows(window, false)
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.hide(WindowInsetsCompat.Type.systemBars())
        controller.systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
    }
}

@Composable
private fun CarModeScreen(currentDisplayId: Int, onBackToConsole: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val store = remember { ConfigStore(ctx) }
    val allApps = remember { OppoCarLinkInspector.loadLaunchableApps(ctx) }
    val navApp = remember(allApps) { allApps.firstOrNull { it.category == "nav" } }
    val mediaApp = remember(allApps) { allApps.firstOrNull { it.category == "media" } }
    val voiceApp = remember(allApps) { allApps.firstOrNull { it.category == "voice" } }

    var savedPackages by remember {
        val saved = store.load().carModePackages
        mutableStateOf(
            if (saved.isNotEmpty()) saved
            else allApps.take(6).map { it.packageName }
        )
    }
    var showPicker by remember { mutableStateOf(false) }
    var timeText by remember { mutableStateOf(nowHHmm()) }
    var dateText by remember { mutableStateOf(nowDate()) }

    val casting by CarCastServerService.casting.collectAsState()
    val clientCount by CarCastServerService.clientCount.collectAsState()

    LaunchedEffect(Unit) {
        while (true) {
            timeText = nowHHmm()
            dateText = nowDate()
            delay(5000)
        }
    }

    val pinnedApps = remember(allApps, savedPackages) {
        val byPkg = allApps.associateBy { it.packageName }
        savedPackages.mapNotNull { byPkg[it] }
    }

    fun launchPkg(pkg: String, label: String) {
        if (currentDisplayId != Display.DEFAULT_DISPLAY && ShizukuManager.isReady()) {
            scope.launch(Dispatchers.IO) {
                val out = ShizukuManager.launchComponent(pkg, null, currentDisplayId)
                if (out.startsWith("ERR:") || out.contains("Error", ignoreCase = true)) {
                    withContext(Dispatchers.Main) {
                        Toast.makeText(ctx, "虚拟屏启动 $label：$out", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            return
        }
        OppoCarLinkInspector.launchPackageDefault(ctx, pkg).onFailure {
            Toast.makeText(ctx, "无法打开 $label：${it.message}", Toast.LENGTH_SHORT).show()
        }
    }

    Row(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF060A13))
            .padding(14.dp),
        horizontalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // ===== 左侧仿 Car+ / CarPlay 固定 Dock =====
        Column(
            modifier = Modifier
                .width(92.dp)
                .fillMaxHeight()
                .clip(RoundedCornerShape(20.dp))
                .background(Color(0xFF101829))
                .padding(vertical = 14.dp, horizontal = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(timeText, fontSize = 22.sp, fontWeight = FontWeight.Bold, color = Color.White)
                Spacer(Modifier.height(4.dp))
                Box(
                    modifier = Modifier
                        .size(10.dp)
                        .clip(CircleShape)
                        .background(if (casting) Color(0xFF22C55E) else Color(0xFFF59E0B))
                )
            }

            Column(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                DockButton(emoji = "🧭", label = "导航", color = Color(0xFF0284C7)) {
                    if (navApp != null) launchPkg(navApp.packageName, navApp.label)
                    else Toast.makeText(ctx, "未检测到地图应用", Toast.LENGTH_SHORT).show()
                }
                DockButton(emoji = "🎵", label = "音乐", color = Color(0xFF16A34A)) {
                    if (mediaApp != null) launchPkg(mediaApp.packageName, mediaApp.label)
                    else Toast.makeText(ctx, "未检测到音乐应用", Toast.LENGTH_SHORT).show()
                }
                DockButton(emoji = "🎙️", label = "语音", color = Color(0xFF7C3AED)) {
                    if (voiceApp != null) launchPkg(voiceApp.packageName, voiceApp.label)
                    else Toast.makeText(ctx, "未检测到小布语音", Toast.LENGTH_SHORT).show()
                }
            }

            DockButton(emoji = "⚙️", label = "控制台", color = Color(0xFF334155)) {
                onBackToConsole()
            }
        }

        // ===== 中左主卡区：导航 + OPPO 车联直达 =====
        Column(
            modifier = Modifier
                .weight(0.42f)
                .fillMaxHeight(),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Surface(
                color = Color(0xFF111C33),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .clickable {
                        if (navApp != null) launchPkg(navApp.packageName, navApp.label)
                    }
            ) {
                Column(
                    modifier = Modifier.padding(20.dp),
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text(dateText, color = Color(0xFF94A3B8), fontSize = 14.sp)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            navApp?.label ?: "导航出行",
                            color = Color.White,
                            fontSize = 26.sp,
                            fontWeight = FontWeight.Bold
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            if (navApp != null) "点击进入导航（车机触控可随时点底栏回桌面）" else "未安装高德/百度地图",
                            color = Color(0xFF7DD3FC),
                            fontSize = 13.sp
                        )
                    }
                    Text(
                        if (casting) "LIVE 投屏在线 · 已连车机 $clientCount 台" else "当前未投屏（可在控制台启动）",
                        color = if (casting) Color(0xFF4ADE80) else Color(0xFFFBBF24),
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium
                    )
                }
            }

            Surface(
                color = Color(0xFF151E34),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(104.dp)
                    .clickable {
                        OppoCarLinkInspector.launchBestOppoCarEntry(ctx)
                            .onSuccess { Toast.makeText(ctx, "已调起：$it", Toast.LENGTH_SHORT).show() }
                            .onFailure { Toast.makeText(ctx, "调起失败：${it.message}", Toast.LENGTH_SHORT).show() }
                    }
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 20.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column {
                        Text("OPPO Car+ 车联入口", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(4.dp))
                        Text("一键拉起系统车联 / 连接设置", color = Color(0xFF94A3B8), fontSize = 13.sp)
                    }
                    Text("🚗", fontSize = 30.sp)
                }
            }
        }

        // ===== 右半区：全局媒体控制 + 自定义车载应用墙 =====
        Column(
            modifier = Modifier
                .weight(0.58f)
                .fillMaxHeight(),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Surface(
                color = Color(0xFF111C33),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(112.dp)
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 20.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("全局影音控制", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.Bold)
                        Text("控制 QQ音乐 / 网易云 / 小宇宙 / B站", color = Color(0xFF94A3B8), fontSize = 12.sp)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { sendMediaKey(ctx, KeyEvent.KEYCODE_MEDIA_PREVIOUS) },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B))
                        ) { Text("⏮", fontSize = 20.sp) }
                        Button(
                            onClick = { sendMediaKey(ctx, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF0284C7))
                        ) { Text("⏯", fontSize = 20.sp) }
                        Button(
                            onClick = { sendMediaKey(ctx, KeyEvent.KEYCODE_MEDIA_NEXT) },
                            colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF1E293B))
                        ) { Text("⏭", fontSize = 20.sp) }
                    }
                }
            }

            Surface(
                color = Color(0xFF101829),
                shape = RoundedCornerShape(20.dp),
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
            ) {
                Column(modifier = Modifier.padding(14.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("我的车载应用", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                        OutlinedButton(onClick = { showPicker = true }) {
                            Text("+ 编辑应用", fontSize = 13.sp)
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    LazyVerticalGrid(
                        columns = GridCells.Adaptive(minSize = 132.dp),
                        verticalArrangement = Arrangement.spacedBy(10.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.fillMaxSize()
                    ) {
                        items(pinnedApps, key = { it.packageName }) { app ->
                            AppTile(app = app) {
                                launchPkg(app.packageName, app.label)
                            }
                        }
                    }
                }
            }
        }
    }

    if (showPicker) {
        AppPickerDialog(
            allApps = allApps,
            selected = savedPackages.toSet(),
            onDismiss = { showPicker = false },
            onSave = { nextList ->
                savedPackages = nextList
                val prefs = store.load()
                store.save(prefs.copy(carModePackages = nextList))
                showPicker = false
            }
        )
    }
}

@Composable
private fun DockButton(emoji: String, label: String, color: Color, onClick: () -> Unit) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .background(color.copy(alpha = 0.22f))
            .clickable(onClick = onClick)
            .padding(vertical = 8.dp, horizontal = 10.dp)
            .width(64.dp)
    ) {
        Text(emoji, fontSize = 22.sp)
        Text(label, fontSize = 11.sp, color = Color(0xFFE2E8F0), maxLines = 1)
    }
}

@Composable
private fun AppTile(app: LaunchableApp, onClick: () -> Unit) {
    val accent = when (app.category) {
        "nav" -> Color(0xFF0284C7)
        "media" -> Color(0xFF16A34A)
        "voice" -> Color(0xFF7C3AED)
        else -> Color(0xFF475569)
    }
    val badge = when (app.category) {
        "nav" -> "导航"
        "media" -> "影音"
        "voice" -> "语音"
        else -> "应用"
    }
    Column(
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .background(Color(0xFF18243D))
            .clickable(onClick = onClick)
            .padding(14.dp)
            .height(74.dp),
        verticalArrangement = Arrangement.SpaceBetween
    ) {
        Text(badge, fontSize = 11.sp, color = accent, fontWeight = FontWeight.Bold)
        Text(app.label, fontSize = 16.sp, color = Color.White, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun AppPickerDialog(
    allApps: List<LaunchableApp>,
    selected: Set<String>,
    onDismiss: () -> Unit,
    onSave: (List<String>) -> Unit
) {
    var current by remember { mutableStateOf(selected) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("勾选要放到车载桌面的 App") },
        text = {
            LazyColumn(modifier = Modifier.height(260.dp)) {
                items(allApps, key = { it.packageName }) { app ->
                    val checked = app.packageName in current
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable {
                                current = if (checked) current - app.packageName else current + app.packageName
                            }
                            .padding(vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = checked,
                            onCheckedChange = {
                                current = if (it) current + app.packageName else current - app.packageName
                            }
                        )
                        Spacer(Modifier.width(8.dp))
                        Column {
                            Text(app.label, fontWeight = FontWeight.Medium)
                            Text(app.packageName, fontSize = 11.sp, color = Color(0xFF94A3B8))
                        }
                    }
                }
            }
        },
        confirmButton = {
            Button(onClick = { onSave(current.toList()) }) { Text("保存") }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) { Text("取消") }
        }
    )
}

private fun sendMediaKey(context: Context, keyCode: Int) {
    val am = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    val now = SystemClock.uptimeMillis()
    am.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0))
    am.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0))
}

private fun nowHHmm(): String = SimpleDateFormat("HH:mm", Locale.CHINA).format(Date())
private fun nowDate(): String = SimpleDateFormat("M月d日 EEEE", Locale.CHINA).format(Date())
