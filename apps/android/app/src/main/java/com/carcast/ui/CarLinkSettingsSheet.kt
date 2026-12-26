package com.carcast.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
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
 * 原厂手车互联二级设置底部抽屉（全人话文案 + 线性马达触觉）
 */
@Composable
fun CarLinkSettingsDialog(
    prefs: AppPreferences,
    onDismiss: () -> Unit,
    onSave: (AppPreferences) -> Unit,
) {
    val ctx = LocalContext.current
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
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

    JiyueBottomSheet(
        title = "原厂手车互联",
        subtitle = "选择手机自带车联协议与画面规格",
        onDismiss = onDismiss,
        footer = {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedButton(
                    onClick = onDismiss,
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(0.4f).height(46.dp)
                ) {
                    Text("取消", fontSize = 14.sp)
                }
                Button(
                    onClick = {
                        haptics.toggle(true)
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
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(0.6f).height(46.dp)
                ) {
                    Text("保存设置", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                }
            }
        }
    ) {
        Text("手机车联源", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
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
                    profile == CarLinkSourceProfile.AUTO -> "自动匹配"
                    found -> "已检测到"
                    else -> "未安装"
                }
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(if (selected) palette.accentSoft else palette.cardSubtle)
                        .border(
                            1.dp,
                            if (selected) JiyueColors.PurpleLight else Color.Transparent,
                            RoundedCornerShape(14.dp),
                        )
                        .clickable {
                            haptics.tick()
                            selectedSource = profile.id
                        }
                        .padding(horizontal = 14.dp, vertical = 11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = profile.displayName,
                        fontSize = 13.5.sp,
                        fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal,
                        color = palette.textPrimary,
                    )
                    Text(
                        text = badge,
                        fontSize = 11.5.sp,
                        fontWeight = if (found || profile == CarLinkSourceProfile.AUTO) FontWeight.SemiBold else FontWeight.Normal,
                        color = if (found) JiyueColors.Emerald else if (profile == CarLinkSourceProfile.AUTO) JiyueColors.PurpleLight else palette.textSecondary,
                    )
                }
            }
        }

        if (selectedSource == CarLinkSourceProfile.ANDROID_AUTO.id) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(palette.accentSoft)
                    .padding(12.dp),
            ) {
                Text(
                    text = "首次用 Android Auto：进入设置连点底部版本号 10 次打开开发者选项，在右上角菜单点「启动主控端服务器」后切回即可。",
                    fontSize = 12.sp,
                    lineHeight = 17.sp,
                    color = palette.textPrimary,
                )
            }
        }

        Text("清晰度与帧率", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
            listOf("自适应宽屏" to 0, "流畅 720P" to 1, "高清宽屏" to 2).forEach { (label, idx) ->
                val active = selectedResIdx == idx
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (active) JiyueColors.Purple else palette.cardSubtle)
                        .clickable {
                            haptics.tick()
                            selectedResIdx = idx
                        }
                        .padding(vertical = 9.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = label,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (active) Color.White else palette.textPrimary,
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
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (active) JiyueColors.Purple else palette.cardSubtle)
                        .clickable {
                            haptics.tick()
                            selectedFps = fps
                        }
                        .padding(vertical = 9.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = label,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (active) Color.White else palette.textPrimary,
                    )
                }
            }
        }

        LuminousSwitchRow(
            title = "默认车机出声",
            subtitle = "关闭则由手机或车载蓝牙播放",
            checked = browserAudio,
            onCheckedChange = { browserAudio = it }
        )

        LuminousSwitchRow(
            title = "兼容原车亿连",
            subtitle = "仅带亿连功能的车机需要开启",
            checked = easyConnEnabled,
            onCheckedChange = { easyConnEnabled = it }
        )

        if (easyConnEnabled) {
            OutlinedTextField(
                value = easyConnHost,
                onValueChange = { easyConnHost = it },
                label = { Text("亿连车机地址（留空自动发现）") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}
