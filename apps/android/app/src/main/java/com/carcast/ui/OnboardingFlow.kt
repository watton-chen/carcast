package com.carcast.ui

import androidx.compose.animation.AnimatedContent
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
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

/**
 * JY Cast v2.0.0 旗舰 4 步可交互 Onboarding：
 * 1. 欢迎入场（品牌仪式感 + 单行极简隐私确认）
 * 2. 选择连车方式并真实展示/复制固定网址（http://jycast.local:8889）
 * 3. 实时挑选 4 套座舱风格（真实微缩车机座舱预览 + 立即同步生效）
 * 4. 一键开启车机互联（确认震动 + 平滑进入主界面）
 */
@Composable
fun JyOnboardingOverlay(
    prefs: AppPreferences,
    ips: List<String>,
    isReplay: Boolean,
    onSelectTheme: (appTheme: String, portalTheme: String) -> Unit,
    onCopyUrl: (String) -> Unit,
    onOpenDoc: (String, String) -> Unit,
    onComplete: (startServer: Boolean) -> Unit,
    onExit: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val systemDark = isSystemInDarkTheme()

    var step by remember { mutableIntStateOf(0) }
    var connectMode by remember { mutableIntStateOf(0) } // 0 = 手机热点, 1 = 车机 Wi-Fi
    val fixedUrl = "http://${MdnsResponder.MDNS_HOST}:${prefs.port}"
    val directIpUrl = "http://${ips.firstOrNull() ?: "192.168.43.1"}:${prefs.port}"

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(
                        if (palette.isDark) Color(0xFF100B22) else Color(0xFFF3EEFF),
                        palette.bg
                    )
                )
            )
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = 24.dp, vertical = 18.dp)
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.SpaceBetween
        ) {
            // 顶部进度指示器 + 右上跳过/退出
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
                                .width(if (i == step) 26.dp else 8.dp)
                                .clip(RoundedCornerShape(999.dp))
                                .background(
                                    if (i <= step) JiyueColors.PurpleLight
                                    else palette.border
                                )
                        )
                    }
                }
                if (isReplay) {
                    TextButton(onClick = {
                        haptics.tick()
                        onExit()
                    }) {
                        Text("关闭", color = palette.textSecondary, fontSize = 13.5.sp)
                    }
                } else if (step == 0) {
                    TextButton(onClick = onExit) {
                        Text("退出", color = palette.textSecondary, fontSize = 13.5.sp)
                    }
                } else {
                    TextButton(onClick = {
                        haptics.tick()
                        step -= 1
                    }) {
                        Text("上一步", color = palette.textSecondary, fontSize = 13.5.sp)
                    }
                }
            }

            // 中央核心内容区（方向感知空间滑入）
            AnimatedContent(
                targetState = step,
                modifier = Modifier.weight(1f),
                transitionSpec = {
                    val forward = targetState > initialState
                    (slideInHorizontally(tween(300)) { if (forward) it / 4 else -it / 4 } + fadeIn(tween(240))) togetherWith
                        (slideOutHorizontally(tween(240)) { if (forward) -it / 4 else it / 4 } + fadeOut(tween(180)))
                },
                label = "onboarding_step"
            ) { currentStep ->
                when (currentStep) {
                    0 -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Image(
                            painter = painterResource(id = R.drawable.jiyue_07_hero),
                            contentDescription = "极越 07",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxWidth(0.86f)
                                .height(136.dp)
                        )
                        Spacer(Modifier.height(14.dp))
                        Text(
                            text = "欢迎来到 JY Cast",
                            fontSize = 28.sp,
                            fontFamily = JiduSansFontFamily,
                            fontWeight = FontWeight.Bold,
                            letterSpacing = (-0.5).sp,
                            color = palette.textPrimary
                        )
                        Spacer(Modifier.height(10.dp))
                        Text(
                            text = "把手机，自然融进车机大屏",
                            fontSize = 16.sp,
                            color = palette.textSecondary,
                            textAlign = TextAlign.Center
                        )
                        Spacer(Modifier.height(32.dp))
                        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 20.dp) {
                            Column(
                                modifier = Modifier.padding(18.dp),
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Text("· 全程本地直连，画面与文件不上传云端", fontSize = 13.5.sp, color = palette.textPrimary)
                                Text("· 车机浏览器收藏固定网址，下次上车秒开", fontSize = 13.5.sp, color = palette.textPrimary)
                                Text("· 行车期间请勿操作屏幕，由副驾或驻车使用", fontSize = 13.5.sp, color = JiyueColors.PurpleLight)
                            }
                        }
                    }

                    1 -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.Start
                    ) {
                        Text("选一种最顺手的连车方式", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        Spacer(Modifier.height(6.dp))
                        Text("两种方式都能用同一个固定网址，换网也不用改地址", fontSize = 13.5.sp, color = palette.textSecondary)
                        Spacer(Modifier.height(22.dp))

                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            listOf("车机连手机热点" to "最稳推荐", "手机连车机 Wi-Fi" to "同网直连").forEachIndexed { idx, (label, sub) ->
                                val sel = connectMode == idx
                                Column(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(18.dp))
                                        .background(if (sel) palette.accentSoft else palette.card)
                                        .border(1.2.dp, if (sel) JiyueColors.PurpleLight else palette.border, RoundedCornerShape(18.dp))
                                        .clickable {
                                            haptics.tick()
                                            connectMode = idx
                                        }
                                        .padding(14.dp)
                                ) {
                                    Text(label, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold, color = palette.textPrimary)
                                    Spacer(Modifier.height(3.dp))
                                    Text(sub, fontSize = 11.5.sp, color = if (sel) JiyueColors.PurpleLight else palette.textSecondary)
                                }
                            }
                        }

                        Spacer(Modifier.height(18.dp))
                        JiyueSurfaceCard(modifier = Modifier.fillMaxWidth(), cornerRadius = 22.dp) {
                            Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                Text("你的车机固定网址", fontSize = 12.sp, color = palette.textSecondary)
                                Text(
                                    text = fixedUrl,
                                    fontSize = 19.sp,
                                    fontWeight = FontWeight.Bold,
                                    fontFamily = FontFamily.Monospace,
                                    color = palette.textPrimary
                                )
                                Text(
                                    text = "首次输入请务必带 http://（不要用 https），在车机浏览器收藏后下次直接点开。个别车机暂不支持时可用 $directIpUrl。",
                                    fontSize = 12.sp,
                                    color = palette.textSecondary,
                                    lineHeight = 18.sp
                                )
                                OutlinedButton(
                                    onClick = {
                                        haptics.tick()
                                        onCopyUrl(fixedUrl)
                                    },
                                    shape = RoundedCornerShape(999.dp)
                                ) {
                                    Text("复制固定网址", fontSize = 13.sp)
                                }
                            }
                        }
                    }

                    2 -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.Start
                    ) {
                        Text("挑一套喜欢的座舱风格", fontSize = 24.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        Spacer(Modifier.height(6.dp))
                        Text("轻触即可实时预览，手机与车机会同步切换", fontSize = 13.5.sp, color = palette.textSecondary)
                        Spacer(Modifier.height(22.dp))

                        // 真实微缩车机座舱预览卡片
                        val previewBg = when (prefs.appTheme) {
                            "light" -> Color(0xFFEFF4FC)
                            "amoled" -> Color(0xFF000000)
                            "frost" -> Color(0xFF141B2D)
                            else -> Color(0xFF0B1020)
                        }
                        val previewCard = when (prefs.appTheme) {
                            "light" -> Color.White.copy(alpha = 0.92f)
                            "amoled" -> Color(0xFF111520)
                            "frost" -> Color.White.copy(alpha = 0.12f)
                            else -> Color(0xFF161E34)
                        }
                        val previewInk = if (prefs.appTheme == "light") Color(0xFF12151C) else Color(0xFFF5F7FC)

                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(152.dp)
                                .clip(RoundedCornerShape(22.dp))
                                .background(previewBg)
                                .border(1.dp, palette.border, RoundedCornerShape(22.dp))
                                .padding(14.dp),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            // 模拟左侧极简 Dock
                            Column(
                                modifier = Modifier
                                    .width(26.dp)
                                    .fillMaxSize()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(previewCard)
                                    .padding(vertical = 8.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.SpaceBetween
                            ) {
                                Box(Modifier.size(12.dp).clip(CircleShape).background(JiyueColors.PurpleLight))
                                Box(Modifier.size(8.dp).clip(CircleShape).background(previewInk.copy(alpha = 0.35f)))
                                Box(Modifier.size(8.dp).clip(CircleShape).background(previewInk.copy(alpha = 0.35f)))
                            }
                            // 模拟中栏时钟 + 黑胶
                            Column(
                                modifier = Modifier.weight(0.45f).fillMaxSize(),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Box(
                                    modifier = Modifier.fillMaxWidth().weight(0.45f).clip(RoundedCornerShape(14.dp)).background(previewCard).padding(10.dp),
                                    contentAlignment = Alignment.CenterStart
                                ) {
                                    Text(
                                        "20:36",
                                        fontSize = 22.sp,
                                        fontFamily = JiduSansFontFamily,
                                        fontWeight = FontWeight.Light,
                                        color = previewInk
                                    )
                                }
                                Row(
                                    modifier = Modifier.fillMaxWidth().weight(0.55f).clip(RoundedCornerShape(14.dp)).background(previewCard).padding(10.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Box(Modifier.size(30.dp).clip(CircleShape).background(Color(0xFF1F2433)))
                                    Column {
                                        Text("Afterglow", fontSize = 11.sp, fontWeight = FontWeight.SemiBold, color = previewInk)
                                        Text("正在播放", fontSize = 9.sp, color = previewInk.copy(alpha = 0.55f))
                                    }
                                }
                            }
                            // 模拟右栏无嵌套玻璃磁贴
                            Column(
                                modifier = Modifier.weight(0.55f).fillMaxSize(),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                Row(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Box(Modifier.weight(1f).fillMaxSize().clip(RoundedCornerShape(14.dp)).background(previewCard))
                                    Box(Modifier.weight(1f).fillMaxSize().clip(RoundedCornerShape(14.dp)).background(previewCard))
                                }
                                Row(modifier = Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Box(Modifier.weight(1f).fillMaxSize().clip(RoundedCornerShape(14.dp)).background(previewCard))
                                    Box(Modifier.weight(1f).fillMaxSize().clip(RoundedCornerShape(14.dp)).background(previewCard))
                                }
                            }
                        }

                        Spacer(Modifier.height(18.dp))
                        val themes = listOf(
                            Triple("frost", "雾影琉璃", "frost"),
                            Triple("light", "冰透凝霜", "light"),
                            Triple("dark", "曜夜光场", "dark"),
                            Triple("amoled", "纯黑省电", "amoled")
                        )
                        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            themes.forEach { (key, label, portal) ->
                                val sel = prefs.appTheme == key || (prefs.appTheme == "system" && ((systemDark && key == "dark") || (!systemDark && key == "light")))
                                Box(
                                    modifier = Modifier
                                        .weight(1f)
                                        .clip(RoundedCornerShape(14.dp))
                                        .background(if (sel) JiyueColors.Purple else palette.cardSubtle)
                                        .clickable {
                                            haptics.tick()
                                            onSelectTheme(key, portal)
                                        }
                                        .padding(vertical = 11.dp),
                                    contentAlignment = Alignment.Center
                                ) {
                                    Text(label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = if (sel) Color.White else palette.textPrimary)
                                }
                            }
                        }
                    }

                    else -> Column(
                        modifier = Modifier.fillMaxSize(),
                        verticalArrangement = Arrangement.Center,
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Box(
                            modifier = Modifier
                                .size(86.dp)
                                .clip(CircleShape)
                                .background(palette.accentSoft),
                            contentAlignment = Alignment.Center
                        ) {
                            JiyueLogoBadge(size = 62.dp)
                        }
                        Spacer(Modifier.height(24.dp))
                        Text("一切就绪", fontSize = 28.sp, fontWeight = FontWeight.Bold, color = palette.textPrimary)
                        Spacer(Modifier.height(10.dp))
                        Text(
                            text = "打开车机浏览器访问 $fixedUrl\n随时开始投屏、听歌或开启息屏相框",
                            fontSize = 14.5.sp,
                            color = palette.textSecondary,
                            textAlign = TextAlign.Center,
                            lineHeight = 22.sp
                        )
                    }
                }
            }

            // 底部行动区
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
                    shape = RoundedCornerShape(18.dp),
                    modifier = Modifier.fillMaxWidth().height(52.dp)
                ) {
                    Text(
                        text = when (step) {
                            0 -> "开始体验"
                            3 -> if (isReplay) "完成并返回" else "开启车机互联"
                            else -> "下一步"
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
