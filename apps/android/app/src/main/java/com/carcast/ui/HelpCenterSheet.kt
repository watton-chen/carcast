package com.carcast.ui

import androidx.compose.animation.AnimatedVisibility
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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
import com.carcast.security.HelpQuickAction
import com.carcast.security.LegalDocs
import com.carcast.security.TutorialChapter

/**
 * JY Cast v2.4.0 场景化交互式帮助中心（底部抽屉）：
 * - 实时关键词搜索（即时过滤场景与故障自救）
 * - 2×2 高频场景速查卡片（点击进入极简分步卡片）
 * - 常见问题折叠手风琴 + 一键直达修复操作按钮（边看边修）
 * - 底部快捷入口：重温新手引导 / 导出脱敏日志
 */
@Composable
fun HelpCenterSheet(
    onQuickAction: (HelpQuickAction) -> Unit,
    onReplayOnboarding: () -> Unit,
    onDismiss: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val chapters = remember { LegalDocs.tutorialChapters(includeAdvanced = true) }
    val faqs = remember { LegalDocs.helpFaqItems() }

    var searchQuery by remember { mutableStateOf("") }
    var activeChapter by remember { mutableStateOf<TutorialChapter?>(null) }
    var expandedFaqId by remember { mutableStateOf<String?>(null) }

    val trimmedQuery = searchQuery.trim()
    val filteredFaqs = remember(trimmedQuery, faqs) {
        if (trimmedQuery.isEmpty()) faqs
        else faqs.filter {
            it.question.contains(trimmedQuery, ignoreCase = true) ||
                it.answer.contains(trimmedQuery, ignoreCase = true) ||
                it.keywords.contains(trimmedQuery, ignoreCase = true)
        }
    }
    val filteredChapters = remember(trimmedQuery, chapters) {
        if (trimmedQuery.isEmpty()) chapters
        else chapters.filter { ch ->
            ch.title.contains(trimmedQuery, ignoreCase = true) ||
                ch.summary.contains(trimmedQuery, ignoreCase = true) ||
                ch.steps.any {
                    it.title.contains(trimmedQuery, ignoreCase = true) ||
                        it.detail.contains(trimmedQuery, ignoreCase = true)
                }
        }
    }

    val currentChapter = activeChapter

    JiyueBottomSheet(
        title = currentChapter?.title ?: "帮助中心",
        subtitle = currentChapter?.summary ?: "选场景快速上手，或直接搜遇到的问题",
        onDismiss = onDismiss,
        trailingHeader = if (currentChapter != null) {
            {
                TextButton(onClick = {
                    haptics.tick()
                    activeChapter = null
                }) {
                    Text("返回列表", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = JiyueColors.PurpleLight)
                }
            }
        } else null,
        footer = {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        haptics.tick()
                        onDismiss()
                        onReplayOnboarding()
                    },
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(0.5f).height(44.dp)
                ) {
                    Text("重温新手引导", fontSize = 13.sp)
                }
                Button(
                    onClick = onDismiss,
                    colors = ButtonDefaults.buttonColors(containerColor = JiyueColors.Purple),
                    shape = RoundedCornerShape(999.dp),
                    modifier = Modifier.weight(0.5f).height(44.dp)
                ) {
                    Text("完成", fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                }
            }
        }
    ) {
        if (currentChapter != null) {
            // 场景详情分步视图
            currentChapter.steps.forEachIndexed { idx, step ->
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(18.dp))
                        .background(palette.cardSubtle)
                        .padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(22.dp)
                                .clip(CircleShape)
                                .background(JiyueColors.Purple),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "${idx + 1}",
                                fontSize = 11.5.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White
                            )
                        }
                        Text(
                            text = step.title,
                            fontSize = 14.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textPrimary
                        )
                    }
                    Text(
                        text = step.detail,
                        fontSize = 13.sp,
                        lineHeight = 19.sp,
                        color = palette.textSecondary
                    )
                }
            }
            if (!currentChapter.tip.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.accentSoft)
                        .padding(14.dp)
                ) {
                    Text(
                        text = currentChapter.tip,
                        fontSize = 12.5.sp,
                        lineHeight = 18.sp,
                        color = palette.textPrimary
                    )
                }
            }
        } else {
            // 主帮助中心：搜索框 + 2×2 场景速查 + 症状自诊手风琴
            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("搜问题：打不开、没声音、锁屏、卡顿...", fontSize = 13.sp) },
                singleLine = true,
                shape = RoundedCornerShape(999.dp),
                modifier = Modifier.fillMaxWidth()
            )

            if (filteredChapters.isNotEmpty()) {
                Text("高频场景", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
                val glyphFor: (String) -> Pair<JiyueGlyph, Color> = { id ->
                    when (id) {
                        "connect" -> JiyueGlyph.POWER to JiyueColors.Emerald
                        "cast_virtual" -> JiyueGlyph.VIRTUAL_SCREEN to JiyueColors.PurpleLight
                        "carlink" -> JiyueGlyph.CAR to JiyueColors.Cyan
                        else -> JiyueGlyph.PORTAL to JiyueColors.PurpleLight
                    }
                }
                filteredChapters.chunked(2).forEach { rowItems ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        rowItems.forEach { ch ->
                            val (glyph, tint) = glyphFor(ch.id)
                            Column(
                                modifier = Modifier
                                    .weight(1f)
                                    .clip(RoundedCornerShape(18.dp))
                                    .background(palette.cardSubtle)
                                    .border(0.7.dp, palette.border, RoundedCornerShape(18.dp))
                                    .clickable {
                                        haptics.tick()
                                        activeChapter = ch
                                    }
                                    .padding(14.dp),
                                verticalArrangement = Arrangement.spacedBy(8.dp)
                            ) {
                                JiyueLineIcon(glyph = glyph, tint = tint, size = 22.dp)
                                Text(
                                    text = ch.shortTitle,
                                    fontSize = 14.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.textPrimary,
                                    maxLines = 1
                                )
                                Text(
                                    text = ch.summary,
                                    fontSize = 11.5.sp,
                                    lineHeight = 16.sp,
                                    color = palette.textSecondary,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        if (rowItems.size == 1) {
                            Spacer(Modifier.weight(1f))
                        }
                    }
                }
            }

            if (filteredFaqs.isNotEmpty()) {
                Text("遇到问题一键排查", fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = palette.textSecondary)
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    filteredFaqs.forEach { faq ->
                        val expanded = expandedFaqId == faq.id || trimmedQuery.isNotEmpty()
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(16.dp))
                                .background(palette.cardSubtle)
                                .border(
                                    width = if (expanded) 1.dp else 0.6.dp,
                                    color = if (expanded) JiyueColors.PurpleLight.copy(alpha = 0.55f) else palette.border,
                                    shape = RoundedCornerShape(16.dp)
                                )
                                .clickable {
                                    haptics.tick()
                                    expandedFaqId = if (expandedFaqId == faq.id) null else faq.id
                                }
                                .padding(horizontal = 14.dp, vertical = 12.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = faq.question,
                                    fontSize = 14.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = palette.textPrimary,
                                    modifier = Modifier.weight(1f)
                                )
                                Text(
                                    text = if (expanded) "收起" else "展开",
                                    fontSize = 11.5.sp,
                                    color = palette.textSecondary
                                )
                            }
                            AnimatedVisibility(visible = expanded) {
                                Column(
                                    modifier = Modifier.padding(top = 8.dp),
                                    verticalArrangement = Arrangement.spacedBy(10.dp)
                                ) {
                                    Text(
                                        text = faq.answer,
                                        fontSize = 12.5.sp,
                                        lineHeight = 18.5.sp,
                                        color = palette.textSecondary
                                    )
                                    if (!faq.actionLabel.isNullOrBlank() && faq.action != HelpQuickAction.NONE) {
                                        Box(
                                            modifier = Modifier
                                                .clip(RoundedCornerShape(999.dp))
                                                .background(palette.accentSoft)
                                                .clickable {
                                                    haptics.toggle(true)
                                                    onDismiss()
                                                    onQuickAction(faq.action)
                                                }
                                                .padding(horizontal = 14.dp, vertical = 7.dp)
                                        ) {
                                            Text(
                                                text = faq.actionLabel,
                                                fontSize = 12.sp,
                                                fontWeight = FontWeight.SemiBold,
                                                color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if (filteredChapters.isEmpty() && filteredFaqs.isEmpty()) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(16.dp))
                        .background(palette.cardSubtle)
                        .padding(18.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Text(
                        text = "未找到相关内容，换个关键词或直接导出日志排查",
                        fontSize = 13.sp,
                        color = palette.textSecondary
                    )
                }
            }
        }
    }
}
