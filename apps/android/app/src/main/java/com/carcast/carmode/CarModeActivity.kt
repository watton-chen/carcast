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
import androidx.compose.foundation.BorderStroke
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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.DirectionsCar
import androidx.compose.material.icons.outlined.Explore
import androidx.compose.material.icons.outlined.Mic
import androidx.compose.material.icons.outlined.MusicNote
import androidx.compose.material.icons.outlined.Pause
import androidx.compose.material.icons.outlined.SkipNext
import androidx.compose.material.icons.outlined.SkipPrevious
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.Icon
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
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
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
import com.carcast.shizuku.ShizukuManager
import com.carcast.ui.JiyueColors
import com.carcast.ui.JiyueLogoBadge
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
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
            MaterialTheme(colorScheme = darkColorScheme(primary = JiyueColors.PurpleLight)) {
                Ios27CarModeScreen(
                    currentDisplayId = hostDisplayId,
                    onBackToConsole = {
                        if (hostDisplayId == Display.DEFAULT_DISPLAY) {
                            startActivity(Intent(this, MainActivity::class.java).apply {
                                addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)
                            })
                            finish()
                        } else {
                            Toast.makeText(this, "运行在独立虚拟副屏 #$hostDisplayId，请在手机主屏操作控制台", Toast.LENGTH_SHORT).show()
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

/**
 * iOS 27 Liquid Glass 极越紫车载桌面（适配极越 1920×960 宽屏虚拟副屏与常规横屏）
 */
@Composable
private fun Ios27CarModeScreen(currentDisplayId: Int, onBackToConsole: () -> Unit) {
    val ctx = LocalContext.current
    val scope = rememberCoroutineScope()
    val store = remember { ConfigStore(ctx) }
    val allApps = remember { OppoCarLinkInspector.loadLaunchableApps(ctx) }
    val navApp = remember(allApps) { allApps.firstOrNull { it.category == "nav" } }
    val mediaApp = remember(allApps) { allApps.firstOrNull { it.category == "media" } }
    val voiceApp = remember(allApps) { allApps.firstOrNull { it.category == "voice" } }

    var savedPackages by remember {
        val saved = store.load().carModePackages
        mutableStateOf(if (saved.isNotEmpty()) saved else allApps.take(6).map { it.packageName })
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

    val glassBorder = BorderStroke(1.dp, Color.White.copy(alpha = 0.22f))
    val glassBg = Color.White.copy(alpha = 0.10f)
    val glassPurpleBg = JiyueColors.Purple.copy(alpha = 0.30f)

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.linearGradient(
                    colors = listOf(Color(0xFF1A0838), Color(0xFF0A0518), Color(0xFF220A48))
                )
            )
            .padding(16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxSize(),
            horizontalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            // ===== 左侧 iOS 27 悬浮液态玻璃胶囊 Dock =====
            Surface(
                color = glassBg,
                shape = RoundedCornerShape(32.dp),
                border = glassBorder,
                modifier = Modifier
                    .width(92.dp)
                    .fillMaxHeight()
            ) {
                Column(
                    modifier = Modifier.padding(vertical = 16.dp, horizontal = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        Text(timeText, fontSize = 23.sp, fontWeight = FontWeight.Light, color = Color.White)
                        Spacer(Modifier.height(4.dp))
                        Box(
                            modifier = Modifier
                                .size(9.dp)
                                .clip(CircleShape)
                                .background(if (casting) Color(0xFFA855F7) else Color(0xFF34D399))
                        )
                    }

                    Column(
                        verticalArrangement = Arrangement.spacedBy(12.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        IosDockTile(Icons.Outlined.Explore, "导航", true) {
                            if (navApp != null) launchPkg(navApp.packageName, navApp.label)
                            else Toast.makeText(ctx, "未检测到地图应用", Toast.LENGTH_SHORT).show()
                        }
                        IosDockTile(Icons.Outlined.MusicNote, "音乐", false) {
                            if (mediaApp != null) launchPkg(mediaApp.packageName, mediaApp.label)
                            else Toast.makeText(ctx, "未检测到音乐应用", Toast.LENGTH_SHORT).show()
                        }
                        IosDockTile(Icons.Outlined.Mic, "语音", false) {
                            if (voiceApp != null) launchPkg(voiceApp.packageName, voiceApp.label)
                            else Toast.makeText(ctx, "未检测到语音助手", Toast.LENGTH_SHORT).show()
                        }
                        IosDockTile(Icons.Outlined.Tune, "控制台", false, onBackToConsole)
                    }

                    JiyueLogoBadge(size = 34.dp)
                }
            }

            // ===== 右侧 iOS 27 Spatial Bento 主区 =====
            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxHeight(),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                // 顶部 Dynamic Pill 灵动状态岛
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Surface(
                        color = Color(0xCC130A26),
                        shape = RoundedCornerShape(999.dp),
                        border = glassBorder
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            JiyueLogoBadge(size = 20.dp)
                            Text(
                                text = if (currentDisplayId > 0) "CarCast 独立虚拟副屏 #$currentDisplayId · 已连 $clientCount 台" else "CarCast 智联座舱",
                                fontSize = 12.sp,
                                color = Color.White.copy(alpha = 0.92f)
                            )
                        }
                    }
                    Text(dateText, fontSize = 13.sp, color = Color.White.copy(alpha = 0.65f))
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .weight(1f),
                    horizontalArrangement = Arrangement.spacedBy(14.dp)
                ) {
                    // 左卡区：导航主视觉大卡 + OPPO Car+ 玻璃直达卡
                    Column(
                        modifier = Modifier
                            .weight(0.42f)
                            .fillMaxHeight(),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Surface(
                            color = glassPurpleBg,
                            shape = RoundedCornerShape(28.dp),
                            border = BorderStroke(1.dp, JiyueColors.PurpleLight.copy(alpha = 0.55f)),
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                                .clickable { if (navApp != null) launchPkg(navApp.packageName, navApp.label) }
                        ) {
                            Column(
                                modifier = Modifier.padding(22.dp),
                                verticalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column {
                                    Text("智能导航", color = Color(0xFFD8C2FF), fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                                    Spacer(Modifier.height(6.dp))
                                    Text(navApp?.label ?: "导航出行", color = Color.White, fontSize = 28.sp, fontWeight = FontWeight.SemiBold)
                                    Spacer(Modifier.height(4.dp))
                                    Text("轻点在当前车机屏打开全屏横屏导航", color = Color.White.copy(alpha = 0.7f), fontSize = 13.sp)
                                }
                                Surface(
                                    color = JiyueColors.Purple,
                                    shape = RoundedCornerShape(999.dp)
                                ) {
                                    Text(
                                        text = if (casting) "● LIVE 极越紫智联中" else "准备就绪",
                                        color = Color.White,
                                        fontSize = 12.sp,
                                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 5.dp)
                                    )
                                }
                            }
                        }

                        Surface(
                            color = glassBg,
                            shape = RoundedCornerShape(26.dp),
                            border = glassBorder,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(98.dp)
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
                                    Text("OPPO Car+ 车联", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                                    Text("一键拉起系统车联入口", color = Color.White.copy(alpha = 0.65f), fontSize = 12.sp)
                                }
                                Icon(Icons.Outlined.DirectionsCar, contentDescription = null, tint = Color(0xFFD8C2FF), modifier = Modifier.size(30.dp))
                            }
                        }
                    }

                    // 右卡区：iOS 27 液态影音控制胶囊 + Squircle 应用墙
                    Column(
                        modifier = Modifier
                            .weight(0.58f)
                            .fillMaxHeight(),
                        verticalArrangement = Arrangement.spacedBy(14.dp)
                    ) {
                        Surface(
                            color = glassBg,
                            shape = RoundedCornerShape(26.dp),
                            border = glassBorder,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(102.dp)
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxSize()
                                    .padding(horizontal = 20.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("媒体播控中心", color = Color.White, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                                    Text("QQ 音乐 · 网易云 · 小宇宙 · B站", color = Color.White.copy(alpha = 0.62f), fontSize = 12.sp)
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    GlassMediaBtn(Icons.Outlined.SkipPrevious, false) { sendMediaKey(ctx, KeyEvent.KEYCODE_MEDIA_PREVIOUS) }
                                    GlassMediaBtn(Icons.Outlined.Pause, true) { sendMediaKey(ctx, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE) }
                                    GlassMediaBtn(Icons.Outlined.SkipNext, false) { sendMediaKey(ctx, KeyEvent.KEYCODE_MEDIA_NEXT) }
                                }
                            }
                        }

                        Surface(
                            color = glassBg,
                            shape = RoundedCornerShape(28.dp),
                            border = glassBorder,
                            modifier = Modifier
                                .fillMaxWidth()
                                .weight(1f)
                        ) {
                            Column(modifier = Modifier.padding(16.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text("座舱应用", color = Color.White, fontSize = 17.sp, fontWeight = FontWeight.SemiBold)
                                    OutlinedButton(
                                        onClick = { showPicker = true },
                                        shape = RoundedCornerShape(999.dp),
                                        border = glassBorder
                                    ) { Text("+ 自定义", fontSize = 12.sp, color = Color.White) }
                                }
                                Spacer(Modifier.height(10.dp))
                                LazyVerticalGrid(
                                    columns = GridCells.Adaptive(minSize = 130.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp),
                                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                                    modifier = Modifier.fillMaxSize()
                                ) {
                                    items(pinnedApps, key = { it.packageName }) { app ->
                                        IosAppGlassTile(app = app) { launchPkg(app.packageName, app.label) }
                                    }
                                }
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
                store.save(store.load().copy(carModePackages = nextList))
                showPicker = false
            }
        )
    }
}

@Composable
private fun IosDockTile(icon: ImageVector, label: String, primary: Boolean, onClick: () -> Unit) {
    Surface(
        color = if (primary) JiyueColors.Purple else Color.White.copy(alpha = 0.10f),
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(1.dp, Color.White.copy(alpha = if (primary) 0.45f else 0.16f)),
        modifier = Modifier
            .size(60.dp)
            .clickable(onClick = onClick)
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Icon(icon, contentDescription = label, tint = Color.White, modifier = Modifier.size(22.dp))
            Spacer(Modifier.height(2.dp))
            Text(label, fontSize = 10.sp, color = Color.White.copy(alpha = 0.9f), maxLines = 1)
        }
    }
}

@Composable
private fun GlassMediaBtn(icon: ImageVector, primary: Boolean, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .size(46.dp)
            .clip(CircleShape)
            .background(if (primary) JiyueColors.Purple else Color.White.copy(alpha = 0.14f))
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        Icon(icon, contentDescription = null, tint = Color.White, modifier = Modifier.size(22.dp))
    }
}

@Composable
private fun IosAppGlassTile(app: LaunchableApp, onClick: () -> Unit) {
    val tag = when (app.category) {
        "nav" -> "导航"
        "media" -> "影音"
        "voice" -> "语音"
        else -> "应用"
    }
    Surface(
        color = Color.White.copy(alpha = 0.09f),
        shape = RoundedCornerShape(20.dp),
        border = BorderStroke(1.dp, Color.White.copy(alpha = 0.18f)),
        modifier = Modifier
            .height(74.dp)
            .clickable(onClick = onClick)
    ) {
        Column(
            modifier = Modifier.padding(14.dp),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            Text(tag, fontSize = 11.sp, color = Color(0xFFD8C2FF), fontWeight = FontWeight.SemiBold)
            Text(app.label, fontSize = 15.sp, color = Color.White, fontWeight = FontWeight.Medium, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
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
        title = { Text("自定义座舱应用") },
        text = {
            LazyColumn(modifier = Modifier.height(260.dp)) {
                items(allApps, key = { it.packageName }) { app ->
                    val checked = app.packageName in current
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { current = if (checked) current - app.packageName else current + app.packageName }
                            .padding(vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Checkbox(
                            checked = checked,
                            onCheckedChange = { current = if (it) current + app.packageName else current - app.packageName }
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
            Button(
                onClick = { onSave(current.toList()) },
                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple)
            ) { Text("保存") }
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
