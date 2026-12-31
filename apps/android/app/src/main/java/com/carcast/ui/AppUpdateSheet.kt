package com.carcast.ui

import android.content.Intent
import android.net.Uri
import android.widget.Toast
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.carcast.security.AppMeta
import com.carcast.update.AppUpdateManifest
import com.carcast.update.AppUpdatePolicy
import com.carcast.update.UpdateUiState
import java.io.File

/**
 * 免应用商店应用内更新抽屉（极简克制 · 人话文案 · 支持进度展示、SHA-256 校验与可选自定义加速源）
 */
@Composable
fun AppUpdateSheet(
    state: UpdateUiState,
    customMirrorUrl: String,
    onCheckNow: () -> Unit,
    onStartDownload: (AppUpdateManifest) -> Unit,
    onCancelDownload: () -> Unit,
    onInstallApk: (File) -> Unit,
    onIgnoreVersion: (Int) -> Unit,
    onSaveCustomMirror: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val ctx = LocalContext.current
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val toaster = LocalLuminousToaster.current
    var showMirrorEditor by remember { mutableStateOf(false) }
    var mirrorDraft by remember(customMirrorUrl) { mutableStateOf(customMirrorUrl) }

    fun openExternalUrl(url: String) {
        runCatching {
            ctx.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }.onFailure {
            toaster.show("无法打开系统浏览器", LuminousToastTone.WARN)
        }
    }

    val activeManifest: AppUpdateManifest? = when (state) {
        is UpdateUiState.Available -> state.manifest
        is UpdateUiState.Downloading -> state.manifest
        is UpdateUiState.Verifying -> state.manifest
        is UpdateUiState.ReadyToInstall -> state.manifest
        is UpdateUiState.Error -> state.manifest
        else -> null
    }

    val sheetSubtitle = when (state) {
        is UpdateUiState.Checking -> "正在检查最新版本..."
        is UpdateUiState.Available -> "发现新版本 v${state.manifest.versionName}（当前 v${AppMeta.VERSION_NAME}）"
        is UpdateUiState.Downloading -> "正在下载 v${state.manifest.versionName} · 通道 ${state.sourceIndex}/${state.sourceCount}"
        is UpdateUiState.Verifying -> "正在校验安装包安全性..."
        is UpdateUiState.ReadyToInstall -> "v${state.manifest.versionName} 已就绪，可直接覆盖升级"
        is UpdateUiState.UpToDate -> "当前 v${AppMeta.VERSION_NAME} 已是最新版本"
        is UpdateUiState.Error -> "检查或下载遇到网络波动"
        UpdateUiState.Idle -> "当前版本 v${AppMeta.VERSION_NAME}（Build ${AppMeta.VERSION_CODE}）"
    }

    JiyueBottomSheet(
        title = "应用更新",
        subtitle = sheetSubtitle,
        onDismiss = onDismiss,
        footer = {
            when (state) {
                is UpdateUiState.Checking, is UpdateUiState.Verifying -> {
                    OutlinedButton(
                        onClick = onDismiss,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Text("后台继续", fontSize = 14.sp)
                    }
                }

                is UpdateUiState.Downloading -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = {
                                haptics.tick()
                                onCancelDownload()
                            },
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.45f).height(46.dp)
                        ) {
                            Text("取消下载", fontSize = 14.sp)
                        }
                        Button(
                            onClick = onDismiss,
                            colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.55f).height(46.dp)
                        ) {
                            Text("切到后台下载", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                }

                is UpdateUiState.ReadyToInstall -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = onDismiss,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.38f).height(46.dp)
                        ) {
                            Text("稍后安装", fontSize = 14.sp)
                        }
                        Button(
                            onClick = {
                                haptics.toggle(true)
                                onInstallApk(state.apkFile)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Emerald),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.62f).height(46.dp)
                        ) {
                            Text("立即安装 v${state.manifest.versionName}", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                }

                is UpdateUiState.Available -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        if (!state.manifest.forceUpdate) {
                            OutlinedButton(
                                onClick = {
                                    haptics.tick()
                                    onIgnoreVersion(state.manifest.versionCode)
                                    onDismiss()
                                },
                                shape = RoundedCornerShape(999.dp),
                                modifier = Modifier.weight(0.4f).height(46.dp)
                            ) {
                                Text("忽略此版", fontSize = 14.sp)
                            }
                        }
                        Button(
                            onClick = {
                                haptics.toggle(true)
                                onStartDownload(state.manifest)
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(if (state.manifest.forceUpdate) 1f else 0.6f).height(46.dp)
                        ) {
                            val sizeLabel = AppUpdatePolicy.formatSizeMb(state.manifest.android?.sizeBytes ?: 0L)
                            Text("立即更新（$sizeLabel）", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                }

                is UpdateUiState.Error -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = {
                                openExternalUrl(state.manifest?.android?.apkUrl ?: AppUpdatePolicy.RELEASES_PAGE_URL)
                            },
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.46f).height(46.dp)
                        ) {
                            Text("浏览器下载", fontSize = 14.sp)
                        }
                        Button(
                            onClick = {
                                haptics.tick()
                                if (state.manifest != null) {
                                    onStartDownload(state.manifest)
                                } else {
                                    onCheckNow()
                                }
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.54f).height(46.dp)
                        ) {
                            Text("重试", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                }

                is UpdateUiState.UpToDate, UpdateUiState.Idle -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        OutlinedButton(
                            onClick = onDismiss,
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.42f).height(46.dp)
                        ) {
                            Text("关闭", fontSize = 14.sp)
                        }
                        Button(
                            onClick = {
                                haptics.tick()
                                onCheckNow()
                            },
                            colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.weight(0.58f).height(46.dp)
                        ) {
                            Text("重新检查", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                }
            }
        }
    ) {
        // 状态卡片
        when (state) {
            is UpdateUiState.Checking -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.cardSubtle)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text("正在拉取最新版本清单...", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(999.dp)),
                        color = JiyueColors.Purple,
                        trackColor = palette.border
                    )
                }
            }

            is UpdateUiState.Downloading -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.cardSubtle)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    val pct = (state.progress * 100f).toInt().coerceIn(0, 100)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            "正在下载 v${state.manifest.versionName}",
                            fontSize = 14.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textPrimary
                        )
                        Text(
                            "$pct%",
                            fontSize = 13.5.sp,
                            fontWeight = FontWeight.Bold,
                            color = JiyueColors.PurpleLight
                        )
                    }
                    LinearProgressIndicator(
                        progress = { state.progress.coerceIn(0f, 1f) },
                        modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(999.dp)),
                        color = JiyueColors.Purple,
                        trackColor = palette.border
                    )
                    val dlStr = AppUpdatePolicy.formatSizeMb(state.downloadedBytes)
                    val totStr = AppUpdatePolicy.formatSizeMb(state.totalBytes)
                    val spStr = AppUpdatePolicy.formatSpeed(state.speedBps)
                    Text(
                        if (spStr.isNotEmpty()) "$dlStr / $totStr · $spStr" else "$dlStr / $totStr",
                        fontSize = 12.sp,
                        color = palette.textSecondary
                    )
                }
            }

            is UpdateUiState.Verifying -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.cardSubtle)
                        .padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text("下载完成，正在核验安装包完整性...", fontSize = 14.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(999.dp)),
                        color = JiyueColors.Emerald,
                        trackColor = palette.border
                    )
                }
            }

            is UpdateUiState.Error -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(Color(0x1AEF4444))
                        .border(1.dp, Color(0x44EF4444), RoundedCornerShape(16.dp))
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Text(state.message, fontSize = 13.5.sp, color = palette.textPrimary)
                    Text(
                        "你也可以点下方「浏览器下载」，或在下方配置自有加速源地址。",
                        fontSize = 12.sp,
                        color = palette.textSecondary
                    )
                }
            }

            is UpdateUiState.UpToDate -> {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.emeraldSoft)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    Text(
                        "当前已是最新版本 v${AppMeta.VERSION_NAME}",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = JiyueColors.Emerald
                    )
                    Text(
                        "支持直接应用内安全下载并覆盖升级，无需应用商店。",
                        fontSize = 12.sp,
                        color = palette.textSecondary
                    )
                }
            }

            else -> Unit
        }

        // 更新说明卡片（有新版本时展示）
        if (activeManifest != null) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(palette.cardSubtle)
                    .padding(14.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        "v${activeManifest.versionName} 更新内容",
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.textPrimary
                    )
                    Text(
                        AppUpdatePolicy.formatSizeMb(activeManifest.android?.sizeBytes ?: 0L),
                        fontSize = 12.sp,
                        color = palette.textSecondary
                    )
                }
                MarkdownReleaseNotesView(
                    markdown = activeManifest.releaseNotes.ifBlank { "包含性能优化与问题修复，建议更新。" },
                    palette = palette
                )
                Text(
                    "下载完成后自动校验数字指纹，保留你的全部座舱与壁纸设置。",
                    fontSize = 11.5.sp,
                    color = palette.textSecondary.copy(alpha = 0.78f)
                )
            }
        }

        // 次级折叠入口：自定义加速源（默认收起，保持主界面清爽）
        Spacer(modifier = Modifier.height(2.dp))
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .clickable { showMirrorEditor = !showMirrorEditor }
                .padding(horizontal = 4.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                if (customMirrorUrl.isBlank()) "国内加速源（自动匹配）" else "已配置自定义加速源",
                fontSize = 12.5.sp,
                color = palette.textSecondary
            )
            Text(
                if (showMirrorEditor) "收起" else "自定义",
                fontSize = 12.5.sp,
                fontWeight = FontWeight.Medium,
                color = JiyueColors.PurpleLight
            )
        }

        if (showMirrorEditor) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = mirrorDraft,
                    onValueChange = { mirrorDraft = it },
                    singleLine = true,
                    label = { Text("可选：自有加速源或 update.json 地址", fontSize = 12.sp) },
                    placeholder = { Text("留空则自动使用内置加速通道", fontSize = 12.sp) },
                    modifier = Modifier.fillMaxWidth()
                )
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.End,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (customMirrorUrl.isNotBlank()) {
                        OutlinedButton(
                            onClick = {
                                mirrorDraft = ""
                                onSaveCustomMirror("")
                                showMirrorEditor = false
                                toaster.show("已恢复默认自动加速通道", LuminousToastTone.INFO)
                            },
                            shape = RoundedCornerShape(999.dp),
                            modifier = Modifier.height(36.dp)
                        ) {
                            Text("恢复默认", fontSize = 12.sp)
                        }
                        Spacer(modifier = Modifier.padding(horizontal = 4.dp))
                    }
                    Button(
                        onClick = {
                            val normalized = AppUpdatePolicy.normalizeCustomMirror(mirrorDraft)
                            if (mirrorDraft.isNotBlank() && normalized.isEmpty()) {
                                toaster.show("请输入以 https:// 开头的有效地址", LuminousToastTone.WARN)
                                return@Button
                            }
                            onSaveCustomMirror(normalized)
                            showMirrorEditor = false
                            toaster.show(
                                if (normalized.isEmpty()) "已恢复默认更新源" else "已保存自定义更新源",
                                LuminousToastTone.SUCCESS
                            )
                        },
                        colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.height(36.dp)
                    ) {
                        Text("保存地址", fontSize = 12.sp, color = Color.White)
                    }
                }
            }
        }
    }
}

/**
 * 轻量级原生 Markdown 更新日志渲染器：
 * - `### / ##` 渲染为带极越紫竖条的分组小标题
 * - `- / *` 渲染为带彩色圆点与悬挂缩进的清晰条目
 * - `**加粗**` 与 `` `行内代码` `` 转为富文本样式，彻底消除裸露 Markdown 符号
 */
@Composable
private fun MarkdownReleaseNotesView(
    markdown: String,
    palette: LuminousPalette
) {
    val lines = remember(markdown) {
        markdown.replace("\r\n", "\n")
            .split("\n")
            .map { it.trim() }
            .filter { it.isNotEmpty() }
    }
    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(7.dp)
    ) {
        lines.forEachIndexed { idx, line ->
            when {
                line.startsWith("### ") || line.startsWith("## ") || line.startsWith("# ") -> {
                    val heading = line.trimStart('#').trim()
                    if (idx > 0) Spacer(modifier = Modifier.height(3.dp))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .width(3.dp)
                                .height(13.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(JiyueColors.PurpleLight)
                        )
                        Text(
                            text = parseInlineMarkdown(heading, palette),
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textPrimary
                        )
                    }
                }
                line.startsWith("- ") || line.startsWith("* ") || line.startsWith("• ") -> {
                    val body = line.drop(2).trim()
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.Top,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .padding(top = 7.dp)
                                .size(5.dp)
                                .clip(CircleShape)
                                .background(
                                    if (palette.isDark) JiyueColors.PurpleLight.copy(alpha = 0.85f)
                                    else JiyueColors.Purple.copy(alpha = 0.72f)
                                )
                        )
                        Text(
                            text = parseInlineMarkdown(body, palette),
                            fontSize = 12.5.sp,
                            lineHeight = 19.sp,
                            color = palette.textSecondary,
                            modifier = Modifier.weight(1f)
                        )
                    }
                }
                else -> {
                    Text(
                        text = parseInlineMarkdown(line, palette),
                        fontSize = 12.5.sp,
                        lineHeight = 19.sp,
                        color = palette.textSecondary
                    )
                }
            }
        }
    }
}

private fun parseInlineMarkdown(text: String, palette: LuminousPalette): AnnotatedString {
    val boldStyle = SpanStyle(
        fontWeight = FontWeight.SemiBold,
        color = palette.textPrimary
    )
    val codeStyle = SpanStyle(
        fontFamily = FontFamily.Monospace,
        fontSize = 11.5.sp,
        fontWeight = FontWeight.Medium,
        color = if (palette.isDark) Color(0xFFD8B4FE) else JiyueColors.PurpleDeep,
        background = palette.accentSoft
    )
    return buildAnnotatedString {
        var i = 0
        val n = text.length
        while (i < n) {
            if (i + 1 < n && text[i] == '*' && text[i + 1] == '*') {
                val end = text.indexOf("**", startIndex = i + 2)
                if (end > i + 2) {
                    val startPos = length
                    append(text.substring(i + 2, end))
                    addStyle(boldStyle, startPos, length)
                    i = end + 2
                    continue
                }
            }
            if (text[i] == '`') {
                val end = text.indexOf('`', startIndex = i + 1)
                if (end > i + 1) {
                    val startPos = length
                    append(" ${text.substring(i + 1, end)} ")
                    addStyle(codeStyle, startPos, length)
                    i = end + 1
                    continue
                }
            }
            append(text[i])
            i += 1
        }
    }
}
