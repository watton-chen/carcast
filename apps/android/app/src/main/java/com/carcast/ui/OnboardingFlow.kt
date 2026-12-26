package com.carcast.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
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
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.carcast.R
import com.carcast.model.AppPreferences
import com.carcast.security.LegalDocs
import com.carcast.util.MdnsResponder
import com.carcast.util.NetworkUtils

/**
 * JY Cast v2.4.0 旗舰 4 步可交互新手引导（真实配置落地 + 高保真 ROBO OS 2.0 实时预览）：
 * 1. 品牌初遇：iOS 27 液态玻璃微光入场 + 极简信任标签 + 合规确认
 * 2. 选择连车方式：真实写入首选地址模式，动态切换推荐网址并支持一键复制
 * 3. 挑选座舱氛围：复用高保真 MiniCockpitPreviewCard 实时联动 4 套主题
 * 4. 一键就绪：汇总本次配置，支持顺手开启后台运行保护后直接启动座舱
 */
@Composable
fun JyOnboardingOverlay(
    prefs: AppPreferences,
    ips: List<String>,
    isReplay: Boolean,
    batteryOptIgnored: Boolean = true,
    onSelectAddressMode: (String) -> Unit = {},
    onSelectTheme: (appTheme: String, portalTheme: String) -> Unit,
    onCopyUrl: (String) -> Unit,
    onRequestBatteryOpt: () -> Unit = {},
    onOpenDoc: (String, String) -> Unit,
    onComplete: (startServer: Boolean) -> Unit,
    onExit: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val systemDark = isSystemInDarkTheme()

    var step by remember { mutableIntStateOf(0) }
    var selectedMode by remember(prefs.preferredAddressMode) {
        mutableStateOf(prefs.preferredAddressMode.ifBlank { "mdns" })
    }
    var copiedUrl by remember { mutableStateOf(false) }

    val endpoints = remember(ips) { NetworkUtils.localNetworkEndpoints() }
    val resolvedUrls = remember(selectedMode, prefs.port, endpoints) {
        NetworkUtils.resolvePreferredCarUrl(selectedMode, prefs.port, MdnsResponder.MDNS_HOST, endpoints)
    }
    val recommendedUrl = resolvedUrls.first
    val fallbackUrl = resolvedUrls.second

    val topGlowColor by animateColorAsState(
        targetValue = when (prefs.appTheme) {
            "light" -> Color(0xFFEDE9FE)
            "amoled" -> Color(0xFF07070B)
            "frost" -> Color(0xFF1A1438)
            else -> if (palette.isDark) Color(0xFF14102B) else Color(0xFFEDE9FE)
        },
        animationSpec = tween(320),
        label = "onboardTopGlow"
    )

    val themeDisplayName = when (prefs.appTheme) {
        "frost" -> "雾影琉璃"
        "light" -> "冰透凝霜"
        "amoled" -> "纯黑省电"
        "dark" -> "曜夜光场"
        else -> if (systemDark) "曜夜光场" else "冰透凝霜"
    }

    val connectModeLabel = when (selectedMode) {
        "hotspot" -> "手机热点直连"
        "wifi" -> "同 Wi-Fi 直连"
        else -> "固定域名（自动适配）"
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Brush.verticalGradient(colors = listOf(topGlowColor, palette.bg)))
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 24.dp, vertical = 16.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // 顶部进度指示 + 返回/关闭
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    for (i in 0..3) {
                        Box(
                            modifier = Modifier
                                .height(4.dp)
                                .width(if (i == step) 28.dp else 8.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (i <= step) JiyueColors.PurpleLight else palette.border)
                        )
                    }
                }
                when {
                    step > 0 -> TextButton(onClick = {
                        haptics.tick()
                        step -= 1
                    }) {
                        Text("上一步", color = palette.textSecondary, fontSize = 13.5.sp)
                    }
                    isReplay -> TextButton(onClick = {
                        haptics.tick()
                        onExit()
                    }) {
                        Text("关闭", color = palette.textSecondary, fontSize = 13.5.sp)
                    }
                    else -> TextButton(onClick = onExit) {
                        Text("退出", color = palette.textSecondary, fontSize = 13.5.sp)
                    }
                }
            }

            // 中央 4 步可交互舞台
            AnimatedContent(
                targetState = step,
                modifier = Modifier.weight(1f),
                transitionSpec = {
                    val forward = targetState > initialState
                    (slideInHorizontally(tween(300)) { if (forward) it / 4 else -it / 4 } + fadeIn(tween(240))) togetherWith
                        (slideOutHorizontally(tween(220)) { if (forward) -it / 4 else it / 4 } + fadeOut(tween(180)))
                },
                label = "onboarding_v24_step"
            ) { currentStep ->
                when (currentStep) {
                    // Step 1: 品牌初遇
                    0 -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        JiyueLogoBadge(size = 72.dp)
                        Spacer(Modifier.height(18.dp))
                        Image(
                            painter = painterResource(id = R.drawable.jiyue_07_hero),
                            contentDescription = "极越 07",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxWidth(0.88f)
                                .height(126.dp)
                        )
                        Spacer(Modifier.height(14.dp))
                        Text(
                            text = "JY Cast",
                            fontSize = 32.sp,
                            fontFamily = JiduSansFontFamily,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = (-0.6).sp,
                            color = palette.textPrimary
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "手机与车机，从此融为一体",
                            fontSize = 16.sp,
                            color = palette.textSecondary,
                            textAlign = TextAlign.Center
                        )
                        Spacer(Modifier.height(26.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            listOf("本地直连", "60fps 流畅", "免费开源").forEach { tag ->
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(palette.card)
                                        .border(0.8.dp, palette.border, RoundedCornerShape(999.dp))
                                        .padding(vertical = 9.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(
                                        text = tag,
                                        fontSize = 12.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = palette.textPrimary
                                    )
                                }
                            }
                        }
                        Spacer(Modifier.height(16.dp))
                        Text(
                            text = "画面与文件仅在本地传输 · 请在驻车或由副驾操作",
                            fontSize = 12.sp,
                            color = palette.textSecondary,
                            textAlign = TextAlign.Center
                        )
                    }

                    // Step 2: 选择连车方式（真实保存首选模式并实时更新网址）
                    1 -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.Start
                    ) {
                        Text(
                            text = "怎么连车最顺手？",
                            fontSize = 25.sp,
                            fontFamily = JiduSansFontFamily,
                            fontWeight = FontWeight.Bold,
                            color = palette.textPrimary
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "在车机浏览器收藏一次，以后上车一点即开。",
                            fontSize = 13.5.sp,
                            color = palette.textSecondary
                        )
                        Spacer(Modifier.height(20.dp))

                        val modeCards = listOf(
                            Triple("mdns", "固定域名（推荐）", "换热点或 Wi-Fi 自动重连，地址永不变"),
                            Triple("hotspot", "车机连手机热点", "最稳 5GHz 直连，不挑车机网络环境"),
                            Triple("wifi", "手机连车机 Wi-Fi", "连入车机热点后直接用局域网地址访问")
                        )
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            modeCards.forEach { (modeId, title, desc) ->
                                val active = selectedMode == modeId
                                Row(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .clip(RoundedCornerShape(18.dp))
                                        .background(if (active) palette.accentSoft else palette.card)
                                        .border(
                                            width = if (active) 1.3.dp else 0.7.dp,
                                            color = if (active) JiyueColors.PurpleLight else palette.border,
                                            shape = RoundedCornerShape(18.dp)
                                        )
                                        .clickable {
                                            haptics.tick()
                                            selectedMode = modeId
                                            copiedUrl = false
                                            onSelectAddressMode(modeId)
                                        }
                                        .padding(horizontal = 16.dp, vertical = 13.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                        Text(
                                            text = title,
                                            fontSize = 14.5.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            color = palette.textPrimary
                                        )
                                        Text(
                                            text = desc,
                                            fontSize = 12.sp,
                                            color = palette.textSecondary
                                        )
                                    }
                                    Box(
                                        modifier = Modifier
                                            .size(18.dp)
                                            .clip(CircleShape)
                                            .background(if (active) JiyueColors.Purple else Color.Transparent)
                                            .border(
                                                1.5.dp,
                                                if (active) JiyueColors.Purple else palette.border,
                                                CircleShape
                                            )
                                    )
                                }
                            }
                        }

                        Spacer(Modifier.height(16.dp))
                        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 22.dp) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("车机浏览器输入", fontSize = 12.sp, color = palette.textSecondary)
                                    Text(
                                        text = if (copiedUrl) "已复制 ✓" else "点此复制",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (copiedUrl) JiyueColors.Emerald else JiyueColors.PurpleLight,
                                        modifier = Modifier.clickable {
                                            haptics.tick()
                                            copiedUrl = true
                                            onCopyUrl(recommendedUrl)
                                        }
                                    )
                                }
                                Text(
                                    text = recommendedUrl,
                                    fontSize = 19.sp,
                                    fontFamily = FontFamily.Monospace,
                                    fontWeight = FontWeight.Bold,
                                    color = palette.textPrimary,
                                    modifier = Modifier.clickable {
                                        haptics.tick()
                                        copiedUrl = true
                                        onCopyUrl(recommendedUrl)
                                    }
                                )
                                Text(
                                    text = "请完整输入 http:// · 备选地址 $fallbackUrl",
                                    fontSize = 11.5.sp,
                                    color = palette.textSecondary
                                )
                            }
                        }
                    }

                    // Step 3: 挑选座舱氛围（复用高保真 ROBO OS 2.0 迷你座舱预览）
                    2 -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.Start
                    ) {
                        Text(
                            text = "挑选座舱氛围",
                            fontSize = 25.sp,
                            fontFamily = JiduSansFontFamily,
                            fontWeight = FontWeight.Bold,
                            color = palette.textPrimary
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "手机与车机实时同步，随时可以更换。",
                            fontSize = 13.5.sp,
                            color = palette.textSecondary
                        )
                        Spacer(Modifier.height(20.dp))

                        MiniCockpitPreviewCard(
                            themeKey = prefs.appTheme,
                            wallpaperLabel = "默认光场",
                            overlayLabel = "纯净底图",
                            showClock = prefs.portalConfig.showClock
                        )

                        Spacer(Modifier.height(18.dp))
                        val themes = listOf(
                            Triple("frost", "雾影琉璃", Color(0xFF281E52)),
                            Triple("light", "冰透凝霜", Color(0xFFECEFF8)),
                            Triple("dark", "曜夜光场", Color(0xFF131526)),
                            Triple("amoled", "纯黑省电", Color(0xFF000000))
                        )
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            themes.forEach { (key, label, swatch) ->
                                val sel = prefs.appTheme == key ||
                                    (prefs.appTheme == "system" && ((systemDark && key == "dark") || (!systemDark && key == "light")))
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(18.dp))
                                        .background(if (sel) palette.accentSoft else palette.card)
                                        .border(
                                            width = if (sel) 1.4.dp else 0.7.dp,
                                            color = if (sel) JiyueColors.PurpleLight else palette.border,
                                            shape = RoundedCornerShape(18.dp)
                                        )
                                        .clickable {
                                            haptics.tick()
                                            onSelectTheme(key, key)
                                        }
                                        .padding(vertical = 12.dp),
                                    horizontalAlignment = Alignment.CenterHorizontally,
                                    verticalArrangement = Arrangement.spacedBy(7.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(22.dp)
                                            .clip(CircleShape)
                                            .background(swatch)
                                            .border(1.dp, palette.border, CircleShape)
                                    )
                                    Text(
                                        text = label,
                                        fontSize = 11.5.sp,
                                        fontWeight = if (sel) FontWeight.Bold else FontWeight.Medium,
                                        color = if (sel) (if (palette.isDark) Color.White else JiyueColors.Purple) else palette.textPrimary
                                    )
                                }
                            }
                        }
                    }

                    // Step 4: 一键就绪 + 后台运行快捷准备
                    else -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        JiyueLogoBadge(size = 76.dp)
                        Spacer(Modifier.height(20.dp))
                        Text(
                            text = "一切就绪",
                            fontSize = 28.sp,
                            fontFamily = JiduSansFontFamily,
                            fontWeight = FontWeight.Bold,
                            color = palette.textPrimary
                        )
                        Spacer(Modifier.height(6.dp))
                        Text(
                            text = "开启服务后，在车机浏览器打开下方地址即可。",
                            fontSize = 14.sp,
                            color = palette.textSecondary,
                            textAlign = TextAlign.Center
                        )
                        Spacer(Modifier.height(24.dp))

                        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 22.dp) {
                            Column(
                                modifier = Modifier.padding(16.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("连车方式", fontSize = 13.sp, color = palette.textSecondary)
                                    Text(connectModeLabel, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                }
                                HorizontalDivider(thickness = 0.6.dp, color = palette.divider)
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("推荐网址", fontSize = 13.sp, color = palette.textSecondary)
                                    Text(
                                        recommendedUrl,
                                        fontSize = 13.5.sp,
                                        fontFamily = FontFamily.Monospace,
                                        fontWeight = FontWeight.Bold,
                                        color = JiyueColors.PurpleLight
                                    )
                                }
                                HorizontalDivider(thickness = 0.6.dp, color = palette.divider)
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text("座舱主题", fontSize = 13.sp, color = palette.textSecondary)
                                    Text(themeDisplayName, fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                }
                            }
                        }

                        if (!batteryOptIgnored) {
                            Spacer(Modifier.height(12.dp))
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(18.dp))
                                    .background(palette.accentSoft)
                                    .clickable {
                                        haptics.tick()
                                        onRequestBatteryOpt()
                                    }
                                    .padding(horizontal = 16.dp, vertical = 12.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("允许后台运行（推荐）", fontSize = 13.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                    Text("切导航或锁屏时保持车机不断连", fontSize = 11.5.sp, color = palette.textSecondary)
                                }
                                Text("去开启", fontSize = 12.5.sp, fontWeight = FontWeight.Bold, color = JiyueColors.PurpleLight)
                            }
                        }
                    }
                }
            }

            // 底部行动按钮
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Button(
                    onClick = {
                        if (step < 3) {
                            haptics.tick()
                            step += 1
                        } else {
                            haptics.toggle(true)
                            onComplete(true)
                        }
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.fillMaxWidth().height(52.dp)
                ) {
                    Text(
                        text = when (step) {
                            0 -> "开始体验"
                            3 -> if (isReplay) "完成并返回" else "开启车机座舱"
                            else -> "继续"
                        },
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White
                    )
                }

                if (step == 0 && !isReplay) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.Center
                    ) {
                        Text("继续即同意 ", fontSize = 11.5.sp, color = palette.textSecondary)
                        Text(
                            text = "《用户协议》",
                            fontSize = 11.5.sp,
                            color = JiyueColors.PurpleLight,
                            modifier = Modifier.clickable { onOpenDoc("用户服务协议", LegalDocs.TERMS_OF_SERVICE) }
                        )
                        Text(" 与 ", fontSize = 11.5.sp, color = palette.textSecondary)
                        Text(
                            text = "《隐私政策》",
                            fontSize = 11.5.sp,
                            color = JiyueColors.PurpleLight,
                            modifier = Modifier.clickable { onOpenDoc("隐私政策", LegalDocs.PRIVACY_POLICY) }
                        )
                    }
                }
            }
        }
    }
}
