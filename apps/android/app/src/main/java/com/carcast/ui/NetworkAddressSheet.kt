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
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.carcast.model.AppPreferences
import com.carcast.util.MdnsResponder
import com.carcast.util.NetworkUtils

/**
 * 连车网络与地址选择弹层：
 * 支持切换首选地址（固定域名 / 手机热点直连 / 车机热点直连）、端口（8889 / 8080 / 9000），
 * 列出全部局域网可用地址并展示实时域名请求状态，解决车机热点拦截或域名打不开的问题。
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
    var selectedMode by remember { mutableStateOf(prefs.preferredAddressMode) }
    var selectedPort by remember { mutableIntStateOf(prefs.port) }

    val hasHotspot = endpoints.any { it.kind == NetworkUtils.EndpointKind.HOTSPOT }
    val hasWifi = endpoints.any { it.kind == NetworkUtils.EndpointKind.WIFI }

    val modeOptions = listOf(
        Triple("mdns", "固定域名（推荐）", "http://${MdnsResponder.MDNS_HOST}:$selectedPort · 收藏一次不再变"),
        Triple(
            "hotspot",
            "手机热点直连（最稳）",
            endpoints.firstOrNull { it.kind == NetworkUtils.EndpointKind.HOTSPOT }
                ?.let { "http://${it.ip}:$selectedPort · 绕过车机热点拦截" }
                ?: "开启手机个人热点后自动生成直连地址",
        ),
        Triple(
            "wifi",
            "车机热点 / Wi-Fi 直连",
            endpoints.firstOrNull { it.kind == NetworkUtils.EndpointKind.WIFI }
                ?.let { "http://${it.ip}:$selectedPort · 手机已连 Wi-Fi" }
                ?: "手机连入车机热点或同局域网 Wi-Fi 后生效",
        ),
    )

    val mdnsStatusLine = when {
        !mdnsDiag.active -> "服务启动后自动开启局域网域名解析"
        mdnsDiag.queryCount > 0 -> "已收到车机域名解析请求（${mdnsDiag.queryCount} 次）"
        hasWifi && !hasHotspot -> "尚未收到车机广播。若车机热点打不开，建议改用「车机连手机热点」"
        else -> "等待车机访问（首次输入请务必带 http://，不要用 https）"
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        containerColor = palette.card,
        titleContentColor = palette.textPrimary,
        textContentColor = palette.textSecondary,
        title = {
            Text(
                text = "连车网络与地址",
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
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                Text("首页优先展示地址", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    modeOptions.forEach { (id, title, sub) ->
                        val active = selectedMode == id
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (active) palette.accentSoft else palette.cardSubtle)
                                .border(
                                    1.dp,
                                    if (active) JiyueColors.PurpleLight else Color.Transparent,
                                    RoundedCornerShape(12.dp),
                                )
                                .clickable { selectedMode = id }
                                .padding(horizontal = 12.dp, vertical = 9.dp),
                        ) {
                            Text(
                                text = title,
                                fontSize = 13.sp,
                                fontWeight = if (active) FontWeight.SemiBold else FontWeight.Medium,
                                color = palette.textPrimary,
                            )
                            Spacer(Modifier.height(2.dp))
                            Text(
                                text = sub,
                                fontSize = 11.sp,
                                color = palette.textSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                            )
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
                                .clip(RoundedCornerShape(10.dp))
                                .background(if (active) palette.accentSoft else palette.cardSubtle)
                                .border(
                                    1.dp,
                                    if (active) JiyueColors.PurpleLight else Color.Transparent,
                                    RoundedCornerShape(10.dp),
                                )
                                .clickable { selectedPort = p }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center,
                        ) {
                            Text(
                                text = if (p == 8889) "$p (默认)" else "$p",
                                fontSize = 12.sp,
                                fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
                                color = if (active) JiyueColors.PurpleLight else palette.textPrimary,
                            )
                        }
                    }
                }

                if (endpoints.isNotEmpty()) {
                    Text("当前可用直连地址（轻触复制）", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        endpoints.forEach { ep ->
                            val url = "http://${ep.ip}:$selectedPort"
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(palette.cardSubtle)
                                    .clickable { onCopyUrl(url) }
                                    .padding(horizontal = 12.dp, vertical = 9.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = url,
                                        fontSize = 12.5.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.SemiBold,
                                        color = palette.textPrimary,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis,
                                    )
                                    Text(
                                        text = "${ep.label} (${ep.interfaceName})",
                                        fontSize = 11.sp,
                                        color = palette.textSecondary,
                                    )
                                }
                                Text(
                                    text = "复制",
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = JiyueColors.PurpleLight,
                                )
                            }
                        }
                    }
                }

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(palette.cardSubtle)
                        .padding(10.dp),
                ) {
                    Text(
                        text = mdnsStatusLine,
                        fontSize = 11.5.sp,
                        lineHeight = 16.sp,
                        color = palette.textSecondary,
                    )
                }
            }
        },
        confirmButton = {
            TextButton(onClick = { onApply(selectedMode, selectedPort) }) {
                Text("应用", color = JiyueColors.PurpleLight, fontWeight = FontWeight.Bold)
            }
        },
        dismissButton = {
            TextButton(onClick = onDismiss) {
                Text("关闭", color = palette.textSecondary)
            }
        },
    )
}
