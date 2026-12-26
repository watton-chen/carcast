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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.carcast.model.AppPreferences
import com.carcast.util.MdnsResponder
import com.carcast.util.NetworkUtils

/**
 * 连车网络与地址选择底部抽屉（单手拇指友好 + 大字网址展示方便车机输入）
 */
@Composable
fun NetworkAddressDialog(
    prefs: AppPreferences,
    endpoints: List<NetworkUtils.NetworkEndpoint>,
    mdnsDiag: MdnsResponder.MdnsDiagnostics,
    onCopyUrl: (String) -> Unit,
    onDismiss: () -> Unit,
    onApply: (preferredMode: String, port: Int) -> Unit,
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    var selectedMode by remember { mutableStateOf(prefs.preferredAddressMode) }
    var selectedPort by remember { mutableIntStateOf(prefs.port) }

    val hasHotspot = endpoints.any { it.kind == NetworkUtils.EndpointKind.HOTSPOT }
    val hasWifi = endpoints.any { it.kind == NetworkUtils.EndpointKind.WIFI }

    val previewPair = remember(selectedMode, selectedPort, endpoints) {
        NetworkUtils.resolvePreferredCarUrl(selectedMode, selectedPort, MdnsResponder.MDNS_HOST, endpoints)
    }

    val modeOptions = listOf(
        Triple("mdns", "固定域名（推荐）", "收藏一次，切换网络自动跟进"),
        Triple(
            "hotspot",
            "手机热点直连",
            endpoints.firstOrNull { it.kind == NetworkUtils.EndpointKind.HOTSPOT }
                ?.let { "http://${it.ip}:$selectedPort" }
                ?: "开启手机个人热点后自动生效",
        ),
        Triple(
            "wifi",
            "同 Wi-Fi 直连",
            endpoints.firstOrNull { it.kind == NetworkUtils.EndpointKind.WIFI }
                ?.let { "http://${it.ip}:$selectedPort" }
                ?: "连入车机热点或同局域网后生效",
        ),
    )

    val mdnsStatusLine = when {
        !mdnsDiag.active -> "启动互联后自动广播局域网地址"
        mdnsDiag.queryCount > 0 -> "车机已正常识别固定域名（${mdnsDiag.queryCount} 次）"
        hasWifi && !hasHotspot -> "若车机热点拦截域名，可改用下方直连地址或手机热点"
        else -> "车机首次输入请带 http://，收藏后下次一点即开"
    }

    JiyueBottomSheet(
        title = "连车网络与地址",
        subtitle = mdnsStatusLine,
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
                        onApply(selectedMode, selectedPort)
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(0.6f).height(46.dp)
                ) {
                    Text("应用并生效", fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                }
            }
        }
    ) {
        // 大字网址展示区（方便副驾直接照着输入车机浏览器）
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(18.dp))
                .background(palette.accentSoft)
                .border(1.dp, JiyueColors.PurpleLight.copy(alpha = 0.42f), RoundedCornerShape(18.dp))
                .clickable {
                    haptics.tick()
                    onCopyUrl(previewPair.first)
                }
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("车机浏览器输入（轻触复制）", fontSize = 11.5.sp, color = palette.textSecondary)
                Text("复制", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.PurpleLight)
            }
            Text(
                text = previewPair.first,
                fontSize = 19.sp,
                fontFamily = FontFamily.Monospace,
                fontWeight = FontWeight.Bold,
                color = palette.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }

        Text("首页优先显示", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            modeOptions.forEach { (id, title, sub) ->
                val active = selectedMode == id
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(if (active) palette.accentSoft else palette.cardSubtle)
                        .border(
                            1.dp,
                            if (active) JiyueColors.PurpleLight else Color.Transparent,
                            RoundedCornerShape(16.dp),
                        )
                        .clickable {
                            haptics.tick()
                            selectedMode = id
                        }
                        .padding(horizontal = 14.dp, vertical = 12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = title,
                            fontSize = 14.sp,
                            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                            color = palette.textPrimary,
                        )
                        Spacer(Modifier.height(2.dp))
                        Text(
                            text = sub,
                            fontSize = 11.5.sp,
                            color = palette.textSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (active) {
                        Text("已选", fontSize = 11.5.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.PurpleLight)
                    }
                }
            }
        }

        Text("服务端口", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            listOf(8889, 8080, 9000).forEach { p ->
                val active = selectedPort == p
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (active) JiyueColors.Purple else palette.cardSubtle)
                        .clickable {
                            haptics.tick()
                            selectedPort = p
                        }
                        .padding(vertical = 10.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        text = if (p == 8889) "$p 默认" else "$p",
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (active) Color.White else palette.textPrimary,
                    )
                }
            }
        }

        if (endpoints.isNotEmpty()) {
            Text("本机全部可用地址", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
            Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                endpoints.forEach { ep ->
                    val url = "http://${ep.ip}:$selectedPort"
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(palette.cardSubtle)
                            .clickable {
                                haptics.tick()
                                onCopyUrl(url)
                            }
                            .padding(horizontal = 14.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                text = url,
                                fontSize = 13.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.SemiBold,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
                            Text(
                                text = ep.label,
                                fontSize = 11.sp,
                                color = palette.textSecondary,
                            )
                        }
                        Text(
                            text = "复制",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = JiyueColors.PurpleLight,
                        )
                    }
                }
            }
        }
    }
}
