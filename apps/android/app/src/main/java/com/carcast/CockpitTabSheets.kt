package com.carcast

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.DialogProperties
import com.carcast.model.AppPreferences
import com.carcast.model.MediaRootConfig
import com.carcast.model.PortalWidget
import com.carcast.ui.JiyueColors
import com.carcast.ui.JiyueHapticSwitch
import com.carcast.ui.JiyueSurfaceCard
import com.carcast.ui.LocalLuminousPalette
import com.carcast.ui.rememberJyHaptics
import java.io.File
import java.util.UUID

/**
 * 「座舱」二级弹窗 1：壁纸、相册、5 类交互特效与防烧屏管理（零功能删减，渐进式收纳）。
 */
@Composable
internal fun WallpaperAndEffectsSheetDialog(
    isExpanded: Boolean,
    prefs: AppPreferences,
    wallpaperFileResolver: (String) -> File?,
    onUpdate: (AppPreferences) -> Unit,
    onPickWallpaper: () -> Unit,
    onRemoveWallpaper: (String) -> Unit,
    onClearWallpaper: () -> Unit,
    onImportInteractiveHtml: () -> Unit,
    onClearInteractiveHtml: () -> Unit,
    onImportCustomCarModel: () -> Unit,
    onClearCustomCarModel: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val cfg = prefs.portalConfig

    AlertDialog(
        modifier = if (isExpanded) Modifier.fillMaxWidth(0.84f).widthIn(max = 640.dp) else Modifier,
        properties = DialogProperties(usePlatformDefaultWidth = !isExpanded),
        onDismissRequest = onDismiss,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("壁纸、相册与交互特效", fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Text("支持照片/MP4/GIF 多选与 5 类可叠加特效，实时同步车机", fontSize = 11.5.sp, color = palette.textSecondary)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 520.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text("可叠加交互特效层（独立叠在底图之上）", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                val iaRows = listOf(
                    listOf("none" to "关闭叠加", "weather" to "雨雾擦玻璃", "music" to "RGB 音乐灯"),
                    listOf("fluid" to "流体丝绸", "car" to "极越 3D 车模", "html" to "HTML 活壁纸")
                )
                iaRows.forEach { rowItems ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        rowItems.forEach { (id, label) ->
                            val selected = cfg.interactiveOverlay == id
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(if (selected) JiyueColors.Purple else palette.cardSubtle)
                                    .clickable {
                                        if (!selected) haptics.tick()
                                        onUpdate(prefs.copy(portalConfig = cfg.copy(interactiveOverlay = id)))
                                    }
                                    .padding(vertical = 9.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    label,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (selected) Color.White else palette.textPrimary,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedButton(onClick = onImportInteractiveHtml, shape = RoundedCornerShape(999.dp)) {
                        Text(if (prefs.interactiveHtmlConfigured) "替换 HTML/ZIP" else "导入 HTML/ZIP", fontSize = 11.5.sp)
                    }
                    OutlinedButton(onClick = onImportCustomCarModel, shape = RoundedCornerShape(999.dp)) {
                        Text(if (prefs.customCarModelConfigured) "替换极越 GLB" else "导入 3D 车模", fontSize = 11.5.sp)
                    }
                }
                if (prefs.interactiveHtmlConfigured || prefs.customCarModelConfigured) {
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (prefs.interactiveHtmlConfigured) {
                            OutlinedButton(onClick = onClearInteractiveHtml, shape = RoundedCornerShape(999.dp)) {
                                Text("清除 HTML 包", color = JiyueColors.Danger, fontSize = 11.sp)
                            }
                        }
                        if (prefs.customCarModelConfigured) {
                            OutlinedButton(onClick = onClearCustomCarModel, shape = RoundedCornerShape(999.dp)) {
                                Text("清除 GLB 车模", color = JiyueColors.Danger, fontSize = 11.sp)
                            }
                        }
                    }
                }

                Text("经典光场底图", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                val wpRows = listOf(
                    listOf("none" to "默认光场", "nebula" to "极越星云", "aurora" to "极地极光"),
                    listOf("sunset" to "落日熔金", "ocean" to "深海静谧", "xray_07" to "透视极越 07"),
                    listOf("ltpo_stars" to "纯黑星点")
                )
                wpRows.forEach { rowItems ->
                    Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        rowItems.forEach { (id, label) ->
                            val selected = cfg.wallpaper == id
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(999.dp))
                                    .background(if (selected) JiyueColors.Purple else palette.cardSubtle)
                                    .clickable {
                                        if (!selected) haptics.tick()
                                        onUpdate(prefs.copy(portalConfig = cfg.copy(wallpaper = id)))
                                    }
                                    .padding(vertical = 9.dp),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    label,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (selected) Color.White else palette.textPrimary,
                                    maxLines = 1
                                )
                            }
                        }
                    }
                }

                if (prefs.wallpaperAlbum.isNotEmpty()) {
                    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                        Text(
                            "我的相册图集（${prefs.wallpaperAlbum.size}/30 · 点图启用 · 右上角删除）",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textPrimary
                        )
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            prefs.wallpaperAlbum.forEach { item ->
                                val isSelected = cfg.wallpaper == "custom" && cfg.activeWallpaperId == item.id
                                WallpaperThumbTile(
                                    item = item,
                                    file = wallpaperFileResolver(item.id),
                                    version = cfg.wallpaperVersion,
                                    selected = isSelected,
                                    onSelect = {
                                        onUpdate(
                                            prefs.copy(
                                                portalConfig = cfg.copy(
                                                    wallpaper = "custom",
                                                    activeWallpaperId = item.id
                                                )
                                            )
                                        )
                                    },
                                    onRemove = { onRemoveWallpaper(item.id) }
                                )
                            }
                        }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Button(
                        onClick = onPickWallpaper,
                        colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                        shape = RoundedCornerShape(999.dp)
                    ) {
                        Text(
                            if (prefs.wallpaperAlbum.isNotEmpty()) "添加照片/视频（${prefs.wallpaperAlbum.size}/30）" else "添加照片/视频壁纸",
                            fontSize = 12.sp
                        )
                    }
                    if (prefs.wallpaperAlbum.isNotEmpty() || prefs.wallpaperConfigured) {
                        OutlinedButton(onClick = onClearWallpaper, shape = RoundedCornerShape(999.dp)) {
                            Text("清空图集", color = JiyueColors.Danger, fontSize = 12.sp)
                        }
                    }
                }

                Text("背景压暗蒙层", fontSize = 12.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.cardSubtle)
                        .padding(4.dp),
                    horizontalArrangement = Arrangement.spacedBy(4.dp)
                ) {
                    listOf(30 to "清透 30%", 45 to "适中 45%", 65 to "深邃 65%").forEach { (dimVal, dimLabel) ->
                        val selected = when (dimVal) {
                            30 -> cfg.wallpaperDim <= 35
                            45 -> cfg.wallpaperDim in 36..57
                            else -> cfg.wallpaperDim >= 58
                        }
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (selected) JiyueColors.Purple else Color.Transparent)
                                .clickable {
                                    if (!selected) haptics.tick()
                                    onUpdate(prefs.copy(portalConfig = cfg.copy(wallpaperDim = dimVal)))
                                }
                                .padding(vertical = 7.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                dimLabel,
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) Color.White else palette.textSecondary,
                                maxLines = 1
                            )
                        }
                    }
                }

                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("防烧屏保护", fontSize = 13.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                        Text("每分钟离散 ±6px 微移 + 峰值亮度柔和压制", fontSize = 11.sp, color = palette.textSecondary)
                    }
                    JiyueHapticSwitch(
                        checked = cfg.wallpaperBurnInGuard,
                        onCheckedChange = {
                            onUpdate(prefs.copy(portalConfig = cfg.copy(wallpaperBurnInGuard = it)))
                        }
                    )
                }
            }
        },
        confirmButton = {
            Button(
                onClick = onDismiss,
                colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                shape = RoundedCornerShape(999.dp)
            ) { Text("完成") }
        }
    )
}

/**
 * 「座舱」二级弹窗 2：本地影音库目录管理。
 */
@Composable
internal fun MediaLibrarySheetDialog(
    isExpanded: Boolean,
    roots: List<MediaRootConfig>,
    onAddRoot: () -> Unit,
    onRemoveRoot: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalLuminousPalette.current

    AlertDialog(
        modifier = if (isExpanded) Modifier.fillMaxWidth(0.84f).widthIn(max = 600.dp) else Modifier,
        properties = DialogProperties(usePlatformDefaultWidth = !isExpanded),
        onDismissRequest = onDismiss,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("本地影音库目录", fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Text("支持 MP4 / MKV / FLAC / MP3 局域网原画硬解直放", fontSize = 11.5.sp, color = palette.textSecondary)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 420.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = onAddRoot,
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("添加电影 / 无损音乐目录")
                }

                if (roots.isEmpty()) {
                    Text(
                        "尚未授权本地目录，点击上方按钮选择存放电影或音乐的子文件夹即可。",
                        fontSize = 12.5.sp,
                        color = palette.textSecondary
                    )
                } else {
                    roots.forEach { root ->
                        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 16.dp) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 14.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(root.name, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                    Text(root.treeUri, fontSize = 10.5.sp, color = palette.textSecondary, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                                TextButton(onClick = { onRemoveRoot(root.id) }) {
                                    Text("移除", color = JiyueColors.Danger, fontSize = 12.sp)
                                }
                            }
                        }
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("完成") }
        }
    )
}

/**
 * 「座舱」二级弹窗 3：自定义车机网址卡片与静态 HTML/ZIP 站点托管。
 */
@Composable
internal fun CustomSitesSheetDialog(
    isExpanded: Boolean,
    prefs: AppPreferences,
    onUpdate: (AppPreferences) -> Unit,
    onImportCustomSite: () -> Unit,
    onUninstallPlugin: (String) -> Unit,
    onClearCustomSite: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val cfg = prefs.portalConfig
    var newTitle by remember { mutableStateOf("") }
    var newUrl by remember { mutableStateOf("https://") }
    var newOpenMode by remember { mutableStateOf("embed") }
    val userWidgets = cfg.widgets
        .filter { it.type == "link" || it.type == "plugin" || (it.type == "custom" && prefs.customSiteConfigured) }
        .sortedBy { it.order }

    AlertDialog(
        modifier = if (isExpanded) Modifier.fillMaxWidth(0.84f).widthIn(max = 640.dp) else Modifier,
        properties = DialogProperties(usePlatformDefaultWidth = !isExpanded),
        onDismissRequest = onDismiss,
        title = {
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                Text("扩展与插件", fontSize = 18.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Text("按需添加第三方网址或导入 .jyplugin.json / .zip / .html 插件包", fontSize = 11.5.sp, color = palette.textSecondary)
            }
        },
        text = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(max = 520.dp)
                    .verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = onImportCustomSite, shape = RoundedCornerShape(999.dp)) {
                        Text("导入插件包 (.json / .zip / .html)", fontSize = 12.sp)
                    }
                    if (prefs.customSiteConfigured) {
                        OutlinedButton(onClick = onClearCustomSite, shape = RoundedCornerShape(999.dp)) {
                            Text("清除旧站点", color = JiyueColors.Danger, fontSize = 12.sp)
                        }
                    }
                }

                Text(
                    if (userWidgets.isEmpty()) "尚未安装第三方扩展" else "已安装扩展（${userWidgets.size} 项）",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textPrimary
                )
                userWidgets.forEach { widget ->
                    JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 16.dp) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            JiyueHapticSwitch(
                                checked = widget.enabled,
                                onCheckedChange = { checked ->
                                    val next = cfg.widgets.map { if (it.id == widget.id) it.copy(enabled = checked) else it }
                                    onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = next)))
                                }
                            )
                            Column(modifier = Modifier.weight(1f).padding(horizontal = 10.dp)) {
                                Text(widget.title, fontSize = 13.5.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                                Text(
                                    if (widget.type == "plugin") "本地离线插件 · ${widget.url ?: "index.html"}" else (widget.url ?: widget.subtitle),
                                    fontSize = 11.sp,
                                    color = palette.textSecondary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            if (widget.type == "link" || widget.type == "plugin") {
                                TextButton(
                                    onClick = {
                                        widget.pluginId?.let { onUninstallPlugin(it) }
                                        val next = cfg.widgets.filterNot { it.id == widget.id }
                                        onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = next)))
                                    }
                                ) { Text("卸载", color = JiyueColors.Danger, fontSize = 11.5.sp) }
                            }
                        }
                    }
                }

                Spacer(Modifier.height(2.dp))
                Text("添加自定义网页应用", fontSize = 12.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    listOf(
                        Triple("Jellyfin", "http://192.168.1.2:8096", "embed"),
                        Triple("AList", "http://192.168.1.2:5244", "embed"),
                        Triple("网易云音乐", "https://music.163.com", "embed"),
                        Triple("QQ音乐", "https://y.qq.com", "embed"),
                        Triple("Apple Music", "https://music.apple.com/cn/new", "tab"),
                        Triple("哔哩哔哩", "https://m.bilibili.com", "tab"),
                        Triple("喜马拉雅", "https://www.ximalaya.com", "tab")
                    ).forEach { (presetName, presetUrl, mode) ->
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(palette.cardSubtle)
                                .clickable {
                                    haptics.tick()
                                    newTitle = presetName
                                    newUrl = presetUrl
                                    newOpenMode = mode
                                }
                                .padding(horizontal = 11.dp, vertical = 6.dp)
                        ) {
                            Text(presetName, fontSize = 11.sp, fontWeight = FontWeight.Medium, color = palette.textPrimary)
                        }
                    }
                }
                OutlinedTextField(
                    value = newTitle,
                    onValueChange = { newTitle = it },
                    label = { Text("扩展名称", fontSize = 12.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    value = newUrl,
                    onValueChange = { newUrl = it },
                    label = { Text("网址（http:// 或 https://）", fontSize = 12.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth()
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf("embed" to "座舱内嵌", "tab" to "独立标签页").forEach { (modeVal, modeLabel) ->
                        val selected = newOpenMode == modeVal
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (selected) JiyueColors.Purple else palette.cardSubtle)
                                .clickable {
                                    haptics.tick()
                                    newOpenMode = modeVal
                                }
                                .padding(vertical = 8.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                modeLabel,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (selected) Color.White else palette.textSecondary
                            )
                        }
                    }
                }
                Button(
                    onClick = {
                        if (newTitle.isNotBlank()) {
                            val nextOrder = (cfg.widgets.maxOfOrNull { it.order } ?: -1) + 1
                            val item = PortalWidget(
                                id = "ext_${UUID.randomUUID().toString().take(8)}",
                                type = "link",
                                title = newTitle.trim(),
                                subtitle = newUrl.trim().removePrefix("https://").removePrefix("http://").trimEnd('/'),
                                url = newUrl.trim(),
                                color = "#6B21D9",
                                enabled = true,
                                order = nextOrder,
                                openMode = newOpenMode,
                                icon = "globe"
                            )
                            onUpdate(prefs.copy(portalConfig = cfg.copy(widgets = cfg.widgets + item)))
                            newTitle = ""
                            newUrl = "https://"
                        }
                    },
                    enabled = newTitle.isNotBlank() && (newUrl.startsWith("http://", true) || newUrl.startsWith("https://", true)),
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("安装到车机座舱") }
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) { Text("完成") }
        }
    )
}
