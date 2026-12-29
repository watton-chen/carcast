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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.carcast.model.AppPreferences
import com.carcast.server.CarBluetoothPolicy

/**
 * 无感连车设置抽屉：
 * 1. 打开应用即就绪 + 上车连爱车蓝牙自动开启 + 下车自动停服
 * 2. 绑定指定爱车蓝牙（防误触耳机/手表）
 * 3. 上车默认画面（智慧座舱 / 手车互联 / 独立副屏）
 * 4. 一键添加状态栏下拉快捷开关
 */
@Composable
fun SeamlessConnectSheet(
    prefs: AppPreferences,
    hasBluetoothPermission: Boolean,
    bondedDevices: List<Pair<String, String>>,
    onRequestBluetoothPermission: () -> Unit,
    onRefreshBondedDevices: () -> Unit,
    onUpdatePrefs: (AppPreferences) -> Unit,
    onRequestAddQuickTile: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()

    val arrivalMode = prefs.carAutoArrivalMode.ifBlank { "portal" }
    val arrivalOptions = listOf(
        Triple("portal", "智慧座舱", "先进入主页，自由点选功能"),
        Triple("carlink", "手车互联", "上车自动拉起原厂车联全屏"),
        Triple("virtual_cast", "独立副屏", "上车自动开启副屏（需副屏就绪）")
    )
    val arrivalHint = arrivalOptions.firstOrNull { it.first == arrivalMode }?.third
        ?: arrivalOptions.first().third

    val sortedDevices = bondedDevices.sortedWith(
        compareByDescending<Pair<String, String>> {
            CarBluetoothPolicy.normalizeAddress(it.first) == CarBluetoothPolicy.normalizeAddress(prefs.carBluetoothAddress)
        }.thenByDescending {
            CarBluetoothPolicy.isLikelyCarDeviceName(it.second)
        }.thenBy { it.second.lowercase() }
    )

    JiyueBottomSheet(
        title = "无感连车",
        subtitle = "上车自动开启服务，车机打开即直达",
        onDismiss = onDismiss,
        footer = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.fillMaxWidth().height(46.dp)
            ) {
                Text("完成", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
            }
        }
    ) {
        // 1. 自动启停
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                Text(
                    text = "自动启动与省电",
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary
                )

                LuminousSwitchRow(
                    title = "打开应用自动开启服务",
                    subtitle = "进应用就绪，不用再点电源按钮",
                    checked = prefs.autoStartOnAppOpen,
                    onCheckedChange = { onUpdatePrefs(prefs.copy(autoStartOnAppOpen = it)) }
                )

                HorizontalDivider(thickness = 0.5.dp, color = palette.divider)

                LuminousSwitchRow(
                    title = "连上爱车蓝牙自动开启",
                    subtitle = if (prefs.autoStartOnCarBluetooth && prefs.carBluetoothName.isNotBlank()) {
                        "已绑定：${prefs.carBluetoothName}"
                    } else {
                        "上车连上车载蓝牙后自动就绪"
                    },
                    checked = prefs.autoStartOnCarBluetooth,
                    onCheckedChange = { enabled ->
                        if (enabled && !hasBluetoothPermission) {
                            onRequestBluetoothPermission()
                        } else {
                            onUpdatePrefs(prefs.copy(autoStartOnCarBluetooth = enabled))
                            if (enabled) onRefreshBondedDevices()
                        }
                    }
                )

                if (prefs.autoStartOnCarBluetooth) {
                    HorizontalDivider(thickness = 0.5.dp, color = palette.divider)
                    LuminousSwitchRow(
                        title = "断开蓝牙后自动关闭服务",
                        subtitle = "下车 30 秒无连接自动停止，更省电",
                        checked = prefs.autoStopOnCarBluetoothDisconnect,
                        onCheckedChange = { onUpdatePrefs(prefs.copy(autoStopOnCarBluetoothDisconnect = it)) }
                    )

                    Spacer(Modifier.height(2.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "指定爱车蓝牙",
                            fontSize = 12.5.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textSecondary
                        )
                        if (hasBluetoothPermission) {
                            Text(
                                text = "刷新列表",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JiyueColors.PurpleLight,
                                modifier = Modifier
                                    .clip(RoundedCornerShape(999.dp))
                                    .clickable {
                                        haptics.tick()
                                        onRefreshBondedDevices()
                                    }
                                    .padding(horizontal = 8.dp, vertical = 3.dp)
                            )
                        }
                    }

                    if (!hasBluetoothPermission) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(14.dp))
                                .background(palette.accentSoft)
                                .clickable {
                                    haptics.tick()
                                    onRequestBluetoothPermission()
                                }
                                .padding(horizontal = 12.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = "需授权读取已配对蓝牙设备",
                                fontSize = 12.5.sp,
                                color = palette.textPrimary,
                                modifier = Modifier.weight(1f)
                            )
                            Text(
                                text = "去授权",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = JiyueColors.PurpleLight
                            )
                        }
                    } else {
                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            val autoSelected = prefs.carBluetoothAddress.isBlank()
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(14.dp))
                                    .background(if (autoSelected) palette.accentSoft else palette.cardSubtle)
                                    .border(
                                        width = if (autoSelected) 1.1.dp else 0.dp,
                                        color = if (autoSelected) JiyueColors.PurpleLight else Color.Transparent,
                                        shape = RoundedCornerShape(14.dp)
                                    )
                                    .clickable {
                                        haptics.tick()
                                        onUpdatePrefs(prefs.copy(carBluetoothAddress = "", carBluetoothName = ""))
                                    }
                                    .padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = "自动识别极越车机",
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = palette.textPrimary
                                    )
                                    Text(
                                        text = "按车机名称自动感应，免手动挑选",
                                        fontSize = 11.sp,
                                        color = palette.textSecondary
                                    )
                                }
                                if (autoSelected) {
                                    Box(
                                        modifier = Modifier
                                            .size(8.dp)
                                            .clip(CircleShape)
                                            .background(JiyueColors.PurpleLight)
                                    )
                                }
                            }

                            sortedDevices.take(8).forEach { (addr, name) ->
                                val selected = CarBluetoothPolicy.normalizeAddress(prefs.carBluetoothAddress) ==
                                    CarBluetoothPolicy.normalizeAddress(addr)
                                val likelyCar = CarBluetoothPolicy.isLikelyCarDeviceName(name)
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (selected) palette.accentSoft else palette.cardSubtle)
                                        .border(
                                            width = if (selected) 1.1.dp else 0.dp,
                                            color = if (selected) JiyueColors.PurpleLight else Color.Transparent,
                                            shape = RoundedCornerShape(14.dp)
                                        )
                                        .clickable {
                                            haptics.tick()
                                            onUpdatePrefs(prefs.copy(carBluetoothAddress = addr, carBluetoothName = name))
                                        }
                                        .padding(horizontal = 12.dp, vertical = 9.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Row(
                                        modifier = Modifier.weight(1f),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Text(
                                            text = name.ifBlank { addr },
                                            fontSize = 13.sp,
                                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                                            color = palette.textPrimary,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        if (likelyCar) {
                                            Box(
                                                modifier = Modifier
                                                    .clip(RoundedCornerShape(999.dp))
                                                    .background(palette.emeraldSoft)
                                                    .padding(horizontal = 6.dp, vertical = 1.dp)
                                            ) {
                                                Text(
                                                    text = "车机",
                                                    fontSize = 10.sp,
                                                    fontWeight = FontWeight.SemiBold,
                                                    color = JiyueColors.Emerald
                                                )
                                            }
                                        }
                                    }
                                    if (selected) {
                                        Spacer(Modifier.width(8.dp))
                                        Box(
                                            modifier = Modifier
                                                .size(8.dp)
                                                .clip(CircleShape)
                                                .background(JiyueColors.PurpleLight)
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2. 上车默认直达画面
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
            Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    text = "车机连上后默认进入",
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.SemiBold,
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
                    arrivalOptions.forEach { (key, label, _) ->
                        val selected = arrivalMode == key
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (selected) JiyueColors.Purple else Color.Transparent)
                                .clickable {
                                    if (!selected) haptics.tick()
                                    onUpdatePrefs(prefs.copy(carAutoArrivalMode = key))
                                }
                                .padding(vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = label,
                                fontSize = 12.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) Color.White else palette.textSecondary,
                                maxLines = 1
                            )
                        }
                    }
                }
                Text(
                    text = arrivalHint,
                    fontSize = 12.sp,
                    color = palette.textSecondary
                )
            }
        }

        // 3. 系统下拉快捷开关
        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = "下拉状态栏快捷开关",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.textPrimary
                    )
                    Text(
                        text = "不用打开应用，下拉一点即可启停",
                        fontSize = 12.sp,
                        color = palette.textSecondary
                    )
                }
                Spacer(Modifier.width(10.dp))
                OutlinedButton(
                    onClick = {
                        haptics.tick()
                        onRequestAddQuickTile()
                    },
                    shape = RoundedCornerShape(999.dp)
                ) {
                    Text("添加开关", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}
