package com.carcast.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

/**
 * ColorOS 17 光场视觉规范色板（保留极越紫 #6B21D9 主题强调色）
 */
object JiyueColors {
    val Purple = Color(0xFF6B21D9)
    val PurpleLight = Color(0xFF8B46F7)
    val PurpleDeep = Color(0xFF430D9A)
    val PurpleSoft = Color(0xFFF3EEFF)
    val Indigo = Color(0xFF4F46E5)
    val Emerald = Color(0xFF10B981)
    val EmeraldSoft = Color(0xFFE8FBF3)
    val CyanSoft = Color(0xFFEAF6FF)
    val Cyan = Color(0xFF0284C7)

    // ColorOS 17 凝霜白灰画布与分组卡片表面
    val Bg = Color(0xFFF6F7F9)
    val Card = Color(0xFFFFFFFF)
    val CardSubtle = Color(0xFFF1F3F7)
    val Border = Color(0xFFECEFF4)
    val Divider = Color(0xFFF0F2F6)
    val TextPrimary = Color(0xFF12151C)
    val TextSecondary = Color(0xFF7B8190)
    val IconDark = Color(0xFF1E222D)
    val Danger = Color(0xFFDC2626)

    // ColorOS 17 流体云深色凝光胶囊
    val FluidDarkStart = Color(0xFF141824)
    val FluidDarkEnd = Color(0xFF211738)
}

val JiyueLightColorScheme = lightColorScheme(
    primary = JiyueColors.Purple,
    onPrimary = Color.White,
    primaryContainer = JiyueColors.PurpleSoft,
    onPrimaryContainer = JiyueColors.PurpleDeep,
    background = JiyueColors.Bg,
    onBackground = JiyueColors.TextPrimary,
    surface = JiyueColors.Card,
    onSurface = JiyueColors.TextPrimary,
    surfaceVariant = JiyueColors.CardSubtle,
    onSurfaceVariant = JiyueColors.TextSecondary,
    outline = JiyueColors.Border
)

/**
 * 超轻量自绘细线矢量图标（零 material-icons-extended 22MB 依赖，严格契合 ColorOS 17 圆润线性图标规范）
 */
enum class JiyueGlyph {
    POWER,
    VIRTUAL_SCREEN,
    MIRROR_CAST,
    COPY,
    REFRESH,
    KEY,
    QUALITY,
    TOUCH,
    PORTAL,
    MEDIA,
    FOLDER,
    TUNE,
    CHEVRON_RIGHT
}

@Composable
fun JiyueLineIcon(
    glyph: JiyueGlyph,
    tint: Color,
    modifier: Modifier = Modifier,
    size: Dp = 24.dp
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val sw = w * 0.08f
        val stroke = Stroke(width = sw, cap = StrokeCap.Round, join = StrokeJoin.Round)

        when (glyph) {
            JiyueGlyph.POWER -> {
                drawLine(tint, Offset(w * 0.5f, h * 0.14f), Offset(w * 0.5f, h * 0.48f), strokeWidth = sw, cap = StrokeCap.Round)
                drawArc(
                    color = tint,
                    startAngle = -52f,
                    sweepAngle = 284f,
                    useCenter = false,
                    topLeft = Offset(w * 0.18f, h * 0.22f),
                    size = Size(w * 0.64f, h * 0.64f),
                    style = stroke
                )
            }
            JiyueGlyph.VIRTUAL_SCREEN -> {
                drawRoundRect(tint, Offset(w * 0.12f, h * 0.18f), Size(w * 0.76f, h * 0.50f), CornerRadius(w * 0.12f), style = stroke)
                drawLine(tint, Offset(w * 0.34f, h * 0.82f), Offset(w * 0.66f, h * 0.82f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.50f, h * 0.68f), Offset(w * 0.50f, h * 0.82f), strokeWidth = sw, cap = StrokeCap.Round)
            }
            JiyueGlyph.MIRROR_CAST -> {
                drawRoundRect(tint, Offset(w * 0.12f, h * 0.20f), Size(w * 0.76f, h * 0.58f), CornerRadius(w * 0.12f), style = stroke)
                drawArc(tint, -90f, 90f, false, Offset(w * 0.02f, h * 0.56f), Size(w * 0.36f, h * 0.36f), style = stroke)
                drawArc(tint, -90f, 90f, false, Offset(w * 0.08f, h * 0.64f), Size(w * 0.22f, h * 0.22f), style = stroke)
            }
            JiyueGlyph.COPY -> {
                drawRoundRect(tint, Offset(w * 0.32f, h * 0.30f), Size(w * 0.52f, h * 0.56f), CornerRadius(w * 0.10f), style = stroke)
                val p = Path().apply {
                    moveTo(w * 0.28f, h * 0.70f)
                    lineTo(w * 0.20f, h * 0.70f)
                    lineTo(w * 0.20f, h * 0.18f)
                    lineTo(w * 0.68f, h * 0.18f)
                    lineTo(w * 0.68f, h * 0.26f)
                }
                drawPath(p, tint, style = stroke)
            }
            JiyueGlyph.REFRESH -> {
                drawArc(tint, -30f, 290f, false, Offset(w * 0.18f, h * 0.18f), Size(w * 0.64f, h * 0.64f), style = stroke)
                val arrow = Path().apply {
                    moveTo(w * 0.72f, h * 0.16f)
                    lineTo(w * 0.82f, h * 0.32f)
                    lineTo(w * 0.64f, h * 0.32f)
                }
                drawPath(arrow, tint, style = stroke)
            }
            JiyueGlyph.KEY -> {
                drawCircle(tint, radius = w * 0.17f, center = Offset(w * 0.32f, h * 0.50f), style = stroke)
                drawLine(tint, Offset(w * 0.49f, h * 0.50f), Offset(w * 0.86f, h * 0.50f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.72f, h * 0.50f), Offset(w * 0.72f, h * 0.66f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.84f, h * 0.50f), Offset(w * 0.84f, h * 0.62f), strokeWidth = sw, cap = StrokeCap.Round)
            }
            JiyueGlyph.QUALITY -> {
                drawRoundRect(tint, Offset(w * 0.14f, h * 0.22f), Size(w * 0.72f, h * 0.56f), CornerRadius(w * 0.12f), style = stroke)
                drawLine(tint, Offset(w * 0.32f, h * 0.38f), Offset(w * 0.32f, h * 0.62f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.52f, h * 0.38f), Offset(w * 0.52f, h * 0.62f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.32f, h * 0.50f), Offset(w * 0.52f, h * 0.50f), strokeWidth = sw, cap = StrokeCap.Round)
                drawCircle(tint, radius = w * 0.05f, center = Offset(w * 0.68f, h * 0.50f))
            }
            JiyueGlyph.TOUCH -> {
                drawCircle(tint, radius = w * 0.24f, center = Offset(w * 0.50f, h * 0.42f), style = stroke)
                drawCircle(tint, radius = w * 0.08f, center = Offset(w * 0.50f, h * 0.42f))
                drawLine(tint, Offset(w * 0.50f, h * 0.66f), Offset(w * 0.50f, h * 0.86f), strokeWidth = sw, cap = StrokeCap.Round)
            }
            JiyueGlyph.PORTAL -> {
                val r = CornerRadius(w * 0.09f)
                drawRoundRect(tint, Offset(w * 0.15f, h * 0.15f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
                drawRoundRect(tint, Offset(w * 0.56f, h * 0.15f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
                drawRoundRect(tint, Offset(w * 0.15f, h * 0.56f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
                drawRoundRect(tint, Offset(w * 0.56f, h * 0.56f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
            }
            JiyueGlyph.MEDIA -> {
                drawRoundRect(tint, Offset(w * 0.14f, h * 0.20f), Size(w * 0.72f, h * 0.60f), CornerRadius(w * 0.12f), style = stroke)
                val tri = Path().apply {
                    moveTo(w * 0.42f, h * 0.38f)
                    lineTo(w * 0.64f, h * 0.50f)
                    lineTo(w * 0.42f, h * 0.62f)
                    close()
                }
                drawPath(tri, tint, style = stroke)
            }
            JiyueGlyph.FOLDER -> {
                val p = Path().apply {
                    moveTo(w * 0.14f, h * 0.30f)
                    lineTo(w * 0.14f, h * 0.78f)
                    lineTo(w * 0.86f, h * 0.78f)
                    lineTo(w * 0.86f, h * 0.34f)
                    lineTo(w * 0.48f, h * 0.34f)
                    lineTo(w * 0.40f, h * 0.24f)
                    lineTo(w * 0.14f, h * 0.24f)
                    close()
                }
                drawPath(p, tint, style = stroke)
            }
            JiyueGlyph.TUNE -> {
                drawLine(tint, Offset(w * 0.16f, h * 0.32f), Offset(w * 0.84f, h * 0.32f), strokeWidth = sw, cap = StrokeCap.Round)
                drawCircle(tint, radius = w * 0.08f, center = Offset(w * 0.36f, h * 0.32f))
                drawLine(tint, Offset(w * 0.16f, h * 0.68f), Offset(w * 0.84f, h * 0.68f), strokeWidth = sw, cap = StrokeCap.Round)
                drawCircle(tint, radius = w * 0.08f, center = Offset(w * 0.64f, h * 0.68f))
            }
            JiyueGlyph.CHEVRON_RIGHT -> {
                val p = Path().apply {
                    moveTo(w * 0.38f, h * 0.24f)
                    lineTo(w * 0.64f, h * 0.50f)
                    lineTo(w * 0.38f, h * 0.76f)
                }
                drawPath(p, tint, style = stroke)
            }
        }
    }
}

/**
 * 品牌折翼 + 双屏投射光弧矢量徽标
 */
@Composable
fun JiyueLogoBadge(
    modifier: Modifier = Modifier,
    size: Dp = 36.dp
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val s = w / 1024f

        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(JiyueColors.PurpleLight, JiyueColors.Purple, JiyueColors.PurpleDeep),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            ),
            cornerRadius = CornerRadius(260f * s, 260f * s),
            size = Size(w, h)
        )

        val arc1 = Path().apply {
            moveTo(352f * s, 308f * s)
            quadraticBezierTo(512f * s, 214f * s, 672f * s, 308f * s)
        }
        drawPath(arc1, Color.White.copy(alpha = 0.58f), style = Stroke(width = 30f * s, cap = StrokeCap.Round))

        val arc2 = Path().apply {
            moveTo(424f * s, 374f * s)
            quadraticBezierTo(512f * s, 318f * s, 600f * s, 374f * s)
        }
        drawPath(arc2, Color.White.copy(alpha = 0.92f), style = Stroke(width = 28f * s, cap = StrokeCap.Round))

        val wing = Path().apply {
            moveTo(216f * s, 446f * s)
            lineTo(434f * s, 446f * s)
            lineTo(512f * s, 586f * s)
            lineTo(590f * s, 446f * s)
            lineTo(808f * s, 446f * s)
            lineTo(732f * s, 544f * s)
            lineTo(626f * s, 544f * s)
            lineTo(512f * s, 746f * s)
            lineTo(398f * s, 544f * s)
            lineTo(292f * s, 544f * s)
            close()
        }
        drawPath(wing, Color.White)
        drawCircle(Color.White, radius = 26f * s, center = Offset(512f * s, 456f * s))
    }
}

/**
 * ColorOS 17 顶部「流体云 Fluid Cloud」深色凝光实况胶囊
 */
@Composable
fun ColorOSFluidCloudBanner(
    running: Boolean,
    casting: Boolean,
    url: String,
    statusLabel: String,
    onCopyUrl: () -> Unit,
    onToggleServer: () -> Unit
) {
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onCopyUrl),
        shape = RoundedCornerShape(30.dp),
        color = Color.Transparent,
        shadowElevation = 6.dp,
        border = BorderStroke(
            width = 0.8.dp,
            color = if (casting) JiyueColors.PurpleLight.copy(alpha = 0.7f) else Color.White.copy(alpha = 0.14f)
        )
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.linearGradient(
                        colors = listOf(JiyueColors.FluidDarkStart, JiyueColors.FluidDarkEnd)
                    )
                )
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            JiyueLogoBadge(size = 40.dp)
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(
                                when {
                                    casting -> JiyueColors.PurpleLight
                                    running -> JiyueColors.Emerald
                                    else -> Color(0xFF6B7280)
                                }
                            )
                    )
                    Text(
                        text = statusLabel,
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Medium,
                        color = Color.White.copy(alpha = 0.74f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(Modifier.height(3.dp))
                Text(
                    text = url,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.width(10.dp))
            Box(
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(if (running) JiyueColors.Purple else Color.White.copy(alpha = 0.12f))
                    .clickable(onClick = onToggleServer),
                contentAlignment = Alignment.Center
            ) {
                JiyueLineIcon(JiyueGlyph.POWER, tint = Color.White, size = 21.dp)
            }
        }
    }
}

/**
 * ColorOS 17 控制中心大圆角光场磁贴（未激活纯白凝光 / 激活态极越紫光场渐变）
 */
@Composable
fun ColorOSControlTile(
    glyph: JiyueGlyph,
    title: String,
    subtitle: String,
    active: Boolean,
    badge: String? = null,
    activeGradient: List<Color> = listOf(JiyueColors.PurpleLight, JiyueColors.Purple),
    tall: Boolean = true,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        modifier = modifier
            .height(if (tall) 128.dp else 88.dp)
            .clickable(onClick = onClick),
        shape = RoundedCornerShape(26.dp),
        color = if (active) Color.Transparent else JiyueColors.Card,
        shadowElevation = if (active) 6.dp else 1.5.dp,
        border = BorderStroke(
            width = 0.6.dp,
            color = if (active) Color.White.copy(alpha = 0.25f) else JiyueColors.Border
        )
    ) {
        val bgMod = if (active) {
            Modifier
                .fillMaxSize()
                .background(Brush.linearGradient(colors = activeGradient))
        } else {
            Modifier.fillMaxSize()
        }

        if (tall) {
            Column(
                modifier = bgMod.padding(16.dp),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(
                        modifier = Modifier
                            .size(40.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(if (active) Color.White.copy(alpha = 0.20f) else JiyueColors.PurpleSoft),
                        contentAlignment = Alignment.Center
                    ) {
                        JiyueLineIcon(
                            glyph = glyph,
                            tint = if (active) Color.White else JiyueColors.Purple,
                            size = 22.dp
                        )
                    }
                    if (!badge.isNullOrBlank()) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (active) Color.White.copy(alpha = 0.22f) else JiyueColors.CardSubtle)
                                .padding(horizontal = 9.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = badge,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (active) Color.White else JiyueColors.TextSecondary
                            )
                        }
                    }
                }
                Column {
                    Text(
                        text = title,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (active) Color.White else JiyueColors.TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        fontSize = 12.sp,
                        color = if (active) Color.White.copy(alpha = 0.80f) else JiyueColors.TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        } else {
            Row(
                modifier = bgMod.padding(horizontal = 12.dp, vertical = 12.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(34.dp)
                        .clip(RoundedCornerShape(11.dp))
                        .background(if (active) Color.White.copy(alpha = 0.20f) else JiyueColors.CardSubtle),
                    contentAlignment = Alignment.Center
                ) {
                    JiyueLineIcon(
                        glyph = glyph,
                        tint = if (active) Color.White else JiyueColors.IconDark,
                        size = 18.dp
                    )
                }
                Spacer(Modifier.width(9.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = title,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (active) Color.White else JiyueColors.TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        fontSize = 11.sp,
                        color = if (active) Color.White.copy(alpha = 0.80f) else JiyueColors.TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

/**
 * ColorOS 17 系统设置式圆角分组白卡容器
 */
@Composable
fun JiyueSurfaceCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
    borderColor: Color = JiyueColors.Border,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val clickMod = if (onClick != null) modifier.clickable(onClick = onClick) else modifier
    Surface(
        modifier = clickMod,
        shape = RoundedCornerShape(cornerRadius),
        color = JiyueColors.Card,
        shadowElevation = 1.dp,
        border = BorderStroke(0.5.dp, borderColor)
    ) {
        Column(content = content)
    }
}

/**
 * ColorOS 17 分组列表行项（带彩色圆角图标托底 + 右侧状态胶囊 + 轻盈右箭头）
 */
@Composable
fun ColorOSListRow(
    glyph: JiyueGlyph,
    title: String,
    subtitle: String,
    iconBg: Color = JiyueColors.PurpleSoft,
    iconTint: Color = JiyueColors.Purple,
    statusPill: String? = null,
    statusActive: Boolean = false,
    showDivider: Boolean = false,
    onClick: () -> Unit
) {
    Column {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clickable(onClick = onClick)
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(
                modifier = Modifier
                    .size(38.dp)
                    .clip(RoundedCornerShape(12.dp))
                    .background(iconBg),
                contentAlignment = Alignment.Center
            ) {
                JiyueLineIcon(glyph = glyph, tint = iconTint, size = 20.dp)
            }
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Medium,
                    color = JiyueColors.TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = subtitle,
                    fontSize = 12.sp,
                    color = JiyueColors.TextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (!statusPill.isNullOrBlank()) {
                Spacer(Modifier.width(8.dp))
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(if (statusActive) JiyueColors.PurpleSoft else JiyueColors.CardSubtle)
                        .padding(horizontal = 10.dp, vertical = 4.dp)
                ) {
                    Text(
                        text = statusPill,
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Medium,
                        color = if (statusActive) JiyueColors.Purple else JiyueColors.TextSecondary
                    )
                }
            }
            Spacer(Modifier.width(6.dp))
            JiyueLineIcon(JiyueGlyph.CHEVRON_RIGHT, tint = JiyueColors.TextSecondary.copy(alpha = 0.6f), size = 16.dp)
        }
        if (showDivider) {
            HorizontalDivider(
                modifier = Modifier.padding(start = 66.dp, end = 16.dp),
                thickness = 0.5.dp,
                color = JiyueColors.Divider
            )
        }
    }
}

/**
 * ColorOS 17 标志性底部悬浮药丸导航栏（Floating Capsule Navigation Bar）
 */
@Composable
fun ColorOSFloatingNavBar(
    currentTab: Int,
    onSelect: (Int) -> Unit
) {
    val items = listOf(
        Triple(0, "智联", JiyueGlyph.MIRROR_CAST),
        Triple(1, "页面", JiyueGlyph.PORTAL),
        Triple(2, "影音", JiyueGlyph.MEDIA)
    )
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 24.dp, vertical = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(32.dp),
            color = JiyueColors.Card,
            shadowElevation = 10.dp,
            border = BorderStroke(0.6.dp, JiyueColors.Border)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 8.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.SpaceEvenly,
                verticalAlignment = Alignment.CenterVertically
            ) {
                items.forEach { (idx, label, glyph) ->
                    val selected = idx == currentTab
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (selected) JiyueColors.PurpleSoft else Color.Transparent)
                            .clickable { onSelect(idx) }
                            .padding(vertical = 10.dp),
                        horizontalArrangement = Arrangement.Center,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        JiyueLineIcon(
                            glyph = glyph,
                            tint = if (selected) JiyueColors.Purple else JiyueColors.TextSecondary,
                            size = 20.dp
                        )
                        Spacer(Modifier.width(6.dp))
                        Text(
                            text = label,
                            fontSize = 13.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                            color = if (selected) JiyueColors.Purple else JiyueColors.TextSecondary
                        )
                    }
                }
            }
        }
    }
}
