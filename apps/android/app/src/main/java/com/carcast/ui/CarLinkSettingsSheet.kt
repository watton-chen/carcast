package com.carcast.ui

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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.carcast.carlink.CarLinkSourceProfile
import com.carcast.carlink.OemBootstraps
import com.carcast.model.AppPreferences

/**
 * 原厂手车互联二级设置弹层（渐进式展示，全人话文案，不暴露底层协议术语）。
 */
@Composable
fun CarLinkSettingsDialog(
    prefs: AppPreferences,
    onDismiss: () -> Unit,
    onSave: (AppPreferences) -> Unit,
) {
    val ctx = LocalContext.current
    val palette = LocalLuminousPalette.current
    val detectedSources = remember { OemBootstraps.inspectAll(ctx) }
    val installedIds = remember(detectedSources) {
        detectedSources.filter { it.available }.map { it.profile.id }.toSet()
    }

    var selectedSource by remember { mutableStateOf(prefs.carLinkSource) }
    var selectedResIdx by remember {
        mutableIntStateOf(
            when {
                prefs.carLinkWidth >= 1920 -> 2
                prefs.carLinkWidth <= 1280 -> 1
                else -> 0
            },
        )
    }
    var selectedFps by remember { mutableIntStateOf(prefs.carLinkFps) }
    var browserAudio by remember { mutableStateOf(prefs.carLinkBrowserAudio) }
    var easyConnEnabled by remember { mutableStateOf(prefs.carLinkEasyConnEnabled) }
    var easyConnHost by remember { mutableStateOf(prefs.carLinkEasyConnHost) }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        titleContentColor = palette.textPrimary,
        textContentColor = palette.textSecondary,
        title = {
            Text(
                text = "原厂手车互联设置",
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = palette.textPrimary,
            )
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Text("选择手机车联源", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                val sourceOptions = listOf(
                    CarLinkSourceProfile.AUTO,
                    CarLinkSourceProfile.OPPO,
                    CarLinkSourceProfile.SAMSUNG,
                    CarLinkSourceProfile.XIAOMI,
                    CarLinkSourceProfile.VIVO,
                    CarLinkSourceProfile.HONOR,
                    CarLinkSourceProfile.ANDROID_AUTO,
                )
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    sourceOptions.forEach { profile ->
                        val selected = selectedSource == profile.id
                        val found = profile.id in installedIds
                        val badge = when {
                            profile == CarLinkSourceProfile.AUTO -> "推荐"
                            found -> "本机已检测到"
                            else -> "未检测到"
                        }
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (selected) palette.accentSoft else palette.cardSubtle)
                                .border(
                                    1.dp,
                                    if (selected) JiyueColors.PurpleLight else Color.Transparent,
                                    RoundedCornerShape(12.dp),
                                )
                                .clickable { selectedSource = profile.id }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween,
                        ) {
                            Text(
                                text = profile.displayName,
                                fontSize = 13.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                                color = palette.textPrimary,
                            )
                            Text(
                                text = badge,
                                fontSize = 11.sp,
                                color = if (found || profile == CarLinkSourceProfile.AUTO) JiyueColors.PurpleLight else palette.textSecondary,
                            )
                        }
                    }
                }

                if (selectedSource == CarLinkSourceProfile.ANDROID_AUTO.id) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(12.dp))
                            .background(palette.cardSubtle)
                            .padding(10.dp),
                    ) {
                        Text(
                            text = "首次使用 Android Auto：在设置底部连点版本号 10 次开启开发者模式，再点右上角菜单「启动主控端服务器」，切回即可自动接入。",
                            fontSize = 11.5.sp,
                            lineHeight = 16.sp,
                            color = palette.textSecondary,
                        )
                    }
                }

                Text("画面清晰度与帧率", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf("自适应宽屏" to 0, "流畅 720P" to 1, "高清 1920×960" to 2).forEach { (label, idx) ->
                        val active = selectedResIdx == idx
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (active) palette.accentSoft else palette.cardSubtle)
                                .clickable { selectedResIdx = idx }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = label,
                                fontSize = 11.5.sp,
                                fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                color = if (active) JiyueColors.PurpleLight else palette.textPrimary,
                            )
                        }
                    }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    listOf("60 帧丝滑" to 60, "30 帧省电" to 30).forEach { (label, fps) ->
                        val active = selectedFps == fps
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (active) palette.accentSoft else palette.cardSubtle)
                                .clickable { selectedFps = fps }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.sp,
                                fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                color = if (active) JiyueColors.PurpleLight else palette.textPrimary,
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("默认车机网页出声", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                        Text("关闭则保留手机或车载蓝牙播放声音", fontSize = 11.5.sp, color = palette.textSecondary)
                    }
                    Switch(checked = browserAudio, onCheckedChange = { browserAudio = it })
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("同时兼容原车亿连", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                        Text("仅带原厂亿连功能的车机需要开启", fontSize = 11.5.sp, color = palette.textSecondary)
                    }
                    Switch(checked = easyConnEnabled, onCheckedChange = { easyConnEnabled = it })
                }

                if (easyConnEnabled) {
                    OutlinedTextField(
                        value = easyConnHost,
                        onValueChange = { easyConnHost = it },
                        label = { Text("亿连车机地址（留空自动搜索）") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                Spacer(Modifier.height(2.dp))
            }
        },
        confirmButton = {
            TextButton(
                onClick = {
                    val (w, h) = when (selectedResIdx) {
                        1 -> 1280 to 720
                        2 -> 1920 to 960
                        else -> 1600 to 800
                    }
                    onSave(
                        prefs.copy(
                            carLinkSource = selectedSource,
                            carLinkWidth = w,
                            carLinkHeight = h,
                            carLinkFps = selectedFps,
                            carLinkBrowserAudio = browserAudio,
                            carLinkEasyConnEnabled = easyConnEnabled,
                            carLinkEasyConnHost = easyConnHost.trim(),
                        ),
                    )
                },
            ) {
                Text("保存", color = JiyueColors.PurpleLight, fontWeight = FontWeight.SemiBold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("取消", color = palette.textSecondary)
            }
        },
    )
}
