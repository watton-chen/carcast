package com.carcast.shell

import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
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
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.DialogProperties
import com.carcast.shizuku.ShizukuManager
import com.carcast.shizuku.ShizukuStatus
import com.carcast.ui.JiyueColors
import com.carcast.ui.LocalLuminousPalette

/**
 * JY Cast 原生内置无线调试与 UID 2000 守护引擎控制台弹窗。
 * 彻底取代外部 Shizuku App：支持通知栏内联输入配对码、mDNS 自动发现、手动端口配对、一键激活与停止。
 */
@Composable
fun BuiltInWirelessEngineDialog(
    isExpanded: Boolean,
    shizukuStatus: ShizukuStatus,
    onRequestNotificationPermission: () -> Unit,
    onCopyText: (String, String) -> Unit,
    onDismiss: () -> Unit
) {
    val ctx = LocalContext.current
    val palette = LocalLuminousPalette.current
    val adbState by BuiltInAdbEngine.state.collectAsState()
    val daemonPid by ShizukuManager.daemonPid.collectAsState()

    var showManualPairing by remember { mutableStateOf(shizukuStatus == ShizukuStatus.NOT_PAIRED) }
    var pairingPortText by remember { mutableStateOf("") }
    var pairingCodeText by remember { mutableStateOf("") }
    var connectPortText by remember { mutableStateOf("") }
    var keepMdnsForNotif by remember { mutableStateOf(false) }

    // 自动同步 mDNS 探测到的无线调试配对端口与连接端口
    LaunchedEffect(adbState.discoveredPairingPort) {
        if (adbState.discoveredPairingPort > 0) {
            pairingPortText = adbState.discoveredPairingPort.toString()
        }
    }
    LaunchedEffect(adbState.discoveredConnectPort) {
        if (adbState.discoveredConnectPort > 0 && connectPortText.isBlank()) {
            connectPortText = adbState.discoveredConnectPort.toString()
        }
    }

    // 打开弹窗且未就绪时自动静默开启 mDNS 发现，关闭弹窗时若未开启通知配对则停止
    DisposableEffect(shizukuStatus == ShizukuStatus.READY) {
        if (shizukuStatus != ShizukuStatus.READY) {
            BuiltInAdbEngine.startDiscoveryAndPairingNotification(ctx, showNotification = false)
        }
        onDispose {
            if (!keepMdnsForNotif) {
                BuiltInAdbEngine.stopDiscovery()
            }
        }
    }

    fun openDeveloperOptions() {
        val devIntent = Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { ctx.startActivity(devIntent) }.onFailure {
            runCatching {
                ctx.startActivity(Intent(Settings.ACTION_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                })
            }
        }
    }

    val isReady = shizukuStatus == ShizukuStatus.READY
    val statusTitle = when (shizukuStatus) {
        ShizukuStatus.READY -> "UID 2000 原生守护已就绪"
        ShizukuStatus.CONNECTING -> "正在握手激活守护引擎..."
        ShizukuStatus.NOT_RUNNING -> "已完成配对 · 等待无线激活"
        ShizukuStatus.NOT_PAIRED -> "首次使用需完成本机无线调试配对"
    }
    val statusBadgeColor = when (shizukuStatus) {
        ShizukuStatus.READY -> JiyueColors.Emerald
        ShizukuStatus.CONNECTING -> JiyueColors.Cyan
        else -> JiyueColors.PurpleLight
    }

    AlertDialog(
        modifier = if (isExpanded) Modifier.fillMaxWidth(0.84f).widthIn(max = 620.dp) else Modifier,
        properties = DialogProperties(usePlatformDefaultWidth = !isExpanded),
        onDismissRequest = onDismiss,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    "内置无线调试引擎",
                    fontSize = 18.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary
                )
                Text(
                    "彻底告别第三方管理器 · 原生 UID 2000 守护",
                    fontSize = 12.sp,
                    color = palette.textSecondary
                )
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // 实时状态卡片
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.cardSubtle)
                        .padding(14.dp)
                ) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(
                                text = statusTitle,
                                fontSize = 14.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = statusBadgeColor
                            )
                            if (adbState.busy) {
                                CircularProgressIndicator(
                                    modifier = Modifier.size(18.dp),
                                    strokeWidth = 2.dp,
                                    color = JiyueColors.PurpleLight
                                )
                            } else if (isReady && daemonPid > 0) {
                                Text(
                                    text = "PID $daemonPid",
                                    fontSize = 11.sp,
                                    color = palette.textSecondary
                                )
                            }
                        }

                        val detailLine = when {
                            adbState.lastMessage.isNotBlank() -> adbState.lastMessage
                            isReady -> "已支持独立虚拟副屏、Display 级触控注入、物理熄屏；关闭无线调试与断网后同开机周期可离线秒连。"
                            adbState.discoveredConnectPort > 0 -> "已自动探测到无线调试端口 :${adbState.discoveredConnectPort}，点击下方一键激活。"
                            else -> "仅需连 Wi-Fi 打开「开发者选项 → 无线调试」完成一次配对，后续重启一键激活，日常使用完全离线。"
                        }
                        Text(
                            text = detailLine,
                            fontSize = 12.sp,
                            lineHeight = 18.sp,
                            color = palette.textSecondary
                        )
                    }
                }

                // 主操作区
                if (!isReady) {
                    Button(
                        onClick = {
                            val manualPort = connectPortText.trim().toIntOrNull() ?: 0
                            BuiltInAdbEngine.activateDaemonAsync(ctx, manualPort) { ok, msg ->
                                Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()
                                if (ok) onDismiss()
                            }
                        },
                        enabled = !adbState.busy,
                        colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            if (adbState.busy) "正在激活中..." else "一键无线激活 / 离线重连",
                            fontWeight = FontWeight.SemiBold
                        )
                    }

                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                        OutlinedButton(
                            onClick = {
                                onRequestNotificationPermission()
                                keepMdnsForNotif = true
                                BuiltInAdbEngine.startDiscoveryAndPairingNotification(ctx, showNotification = true)
                                Toast.makeText(
                                    ctx,
                                    "已开启通知栏配对监听：请在无线调试点「使用配对码配对设备」后下拉通知输入 6 位码",
                                    Toast.LENGTH_LONG
                                ).show()
                                openDeveloperOptions()
                            },
                            enabled = !adbState.busy,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text("通知栏快捷配对（前往开发者选项）", fontSize = 13.sp)
                        }
                    }

                    // 折叠/展开手动配对与端口表单（分屏或手动场景）
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "手动配对码 / 指定端口",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textPrimary
                        )
                        TextButton(onClick = { showManualPairing = !showManualPairing }) {
                            Text(if (showManualPairing) "收起" else "展开", fontSize = 12.sp)
                        }
                    }

                    if (showManualPairing) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(palette.cardSubtle)
                                .padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Text(
                                "首次配对（系统「使用配对码配对设备」弹窗显示）：",
                                fontSize = 11.5.sp,
                                color = palette.textSecondary
                            )
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                OutlinedTextField(
                                    value = pairingPortText,
                                    onValueChange = { pairingPortText = it.filter(Char::isDigit).take(5) },
                                    label = { Text("配对端口", fontSize = 11.sp) },
                                    placeholder = { Text("自动探测", fontSize = 11.sp) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = pairingCodeText,
                                    onValueChange = { pairingCodeText = it.filter(Char::isDigit).take(6) },
                                    label = { Text("6 位配对码", fontSize = 11.sp) },
                                    placeholder = { Text("123456", fontSize = 11.sp) },
                                    singleLine = true,
                                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            Button(
                                onClick = {
                                    val port = pairingPortText.trim().toIntOrNull() ?: 0
                                    BuiltInAdbEngine.pairAndActivateAsync(ctx, port, pairingCodeText) { ok, msg ->
                                        Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()
                                        if (ok) onDismiss()
                                    }
                                },
                                enabled = !adbState.busy && pairingCodeText.length == 6,
                                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Indigo),
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("立即配对并自动激活", fontSize = 12.5.sp)
                            }

                            Spacer(Modifier.height(2.dp))
                            OutlinedTextField(
                                value = connectPortText,
                                onValueChange = { connectPortText = it.filter(Char::isDigit).take(5) },
                                label = { Text("无线调试连接端口（可选，留空自动 mDNS 搜索）", fontSize = 11.sp) },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }

                    // 电脑 USB ADB 备用入口（适配 Android 10 或无 Wi-Fi 环境）
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "无 Wi-Fi / Android 10 备用方案",
                            fontSize = 11.5.sp,
                            color = palette.textSecondary
                        )
                        TextButton(
                            onClick = {
                                onCopyText(
                                    BuiltInAdbEngine.buildPcUsbAdbCommand(ctx),
                                    "已复制电脑 USB ADB 激活命令，在终端执行即可"
                                )
                            }
                        ) {
                            Text("复制 ADB 命令", fontSize = 12.sp)
                        }
                    }
                } else {
                    // 已就绪：提供停止守护进程入口
                    OutlinedButton(
                        onClick = {
                            val ok = ShizukuManager.stopNativeDaemon(ctx)
                            Toast.makeText(
                                ctx,
                                if (ok) "已停止后台 UID 2000 守护进程" else "守护进程已断开",
                                Toast.LENGTH_SHORT
                            ).show()
                        },
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("停止后台 UID 2000 守护进程", color = JiyueColors.Danger, fontSize = 13.sp)
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text("关闭")
            }
        }
    )
}
