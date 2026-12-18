package com.carcast.ui

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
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

object JiyueColors {
    val Purple = Color(0xFF6B21D9)
    val PurpleLight = Color(0xFF8B46F7)
    val PurpleDeep = Color(0xFF430D9A)
    val PurpleSoft = Color(0xFFF2EBFC)
    val Bg = Color(0xFFF4F5F8)
    val Card = Color(0xFFFFFFFF)
    val CardSubtle = Color(0xFFF0F1F6)
    val Border = Color(0xFFECEEF3)
    val TextPrimary = Color(0xFF14151A)
    val TextSecondary = Color(0xFF8A8D99)
    val IconDark = Color(0xFF20222B)
    val Danger = Color(0xFFDC2626)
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
 * 超轻量自绘极越细线图标（零 material-icons-extended 22MB 依赖，严格还原极越 1.6dp 线性轮廓美学）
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
    TUNE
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
        val sw = w * 0.075f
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
                drawRoundRect(tint, Offset(w * 0.12f, h * 0.18f), Size(w * 0.76f, h * 0.50f), CornerRadius(w * 0.10f), style = stroke)
                drawLine(tint, Offset(w * 0.34f, h * 0.82f), Offset(w * 0.66f, h * 0.82f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.50f, h * 0.68f), Offset(w * 0.50f, h * 0.82f), strokeWidth = sw, cap = StrokeCap.Round)
            }
            JiyueGlyph.MIRROR_CAST -> {
                drawRoundRect(tint, Offset(w * 0.12f, h * 0.20f), Size(w * 0.76f, h * 0.58f), CornerRadius(w * 0.10f), style = stroke)
                drawArc(tint, -90f, 90f, false, Offset(w * 0.02f, h * 0.56f), Size(w * 0.36f, h * 0.36f), style = stroke)
                drawArc(tint, -90f, 90f, false, Offset(w * 0.08f, h * 0.64f), Size(w * 0.22f, h * 0.22f), style = stroke)
            }
            JiyueGlyph.COPY -> {
                drawRoundRect(tint, Offset(w * 0.32f, h * 0.30f), Size(w * 0.52f, h * 0.56f), CornerRadius(w * 0.09f), style = stroke)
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
                val r = CornerRadius(w * 0.08f)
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
        }
    }
}

/**
 * 极越紫变形折翼 + 双屏投射光弧矢量 Logo
 */
@Composable
fun JiyueLogoBadge(
    modifier: Modifier = Modifier,
    size: Dp = 32.dp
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
            cornerRadius = CornerRadius(240f * s, 240f * s),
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
        shadowElevation = 2.dp,
        border = BorderStroke(0.5.dp, borderColor)
    ) {
        Column(content = content)
    }
}

@Composable
fun JiyuePowerCircleButton(
    active: Boolean,
    onClick: () -> Unit,
    glyph: JiyueGlyph = JiyueGlyph.POWER,
    size: Dp = 48.dp
) {
    Box(
        modifier = Modifier
            .size(size)
            .clip(CircleShape)
            .background(if (active) JiyueColors.Purple else JiyueColors.CardSubtle)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center
    ) {
        JiyueLineIcon(
            glyph = glyph,
            tint = if (active) Color.White else JiyueColors.IconDark,
            size = 22.dp
        )
    }
}

@Composable
fun JiyueQuickActionButton(
    glyph: JiyueGlyph,
    label: String,
    active: Boolean,
    onClick: () -> Unit
) {
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .clip(RoundedCornerShape(14.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 4.dp, vertical = 6.dp)
    ) {
        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(CircleShape)
                .background(if (active) JiyueColors.PurpleSoft else Color.Transparent),
            contentAlignment = Alignment.Center
        ) {
            JiyueLineIcon(
                glyph = glyph,
                tint = if (active) JiyueColors.Purple else JiyueColors.IconDark,
                size = 25.dp
            )
        }
        Spacer(Modifier.height(2.dp))
        Text(
            text = label,
            fontSize = 11.sp,
            color = if (active) JiyueColors.Purple else JiyueColors.TextSecondary,
            fontWeight = if (active) FontWeight.SemiBold else FontWeight.Normal,
            maxLines = 1
        )
    }
}

@Composable
fun JiyueCapsuleTile(
    glyph: JiyueGlyph,
    title: String,
    subtitle: String? = null,
    active: Boolean = false,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    JiyueSurfaceCard(
        modifier = modifier.fillMaxWidth(),
        cornerRadius = 22.dp,
        borderColor = if (active) JiyueColors.Purple.copy(alpha = 0.45f) else JiyueColors.Border,
        onClick = onClick
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 14.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            JiyueLineIcon(
                glyph = glyph,
                tint = if (active) JiyueColors.Purple else JiyueColors.IconDark,
                size = 23.dp
            )
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Medium,
                    color = if (active) JiyueColors.Purple else JiyueColors.TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                if (!subtitle.isNullOrBlank()) {
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        fontSize = 11.sp,
                        color = if (active) JiyueColors.Purple.copy(alpha = 0.8f) else JiyueColors.TextSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}

@Composable
fun JiyueRadarGridBg(
    active: Boolean,
    modifier: Modifier = Modifier
) {
    Canvas(modifier = modifier.fillMaxSize()) {
        val lineColor = Color(0xFFEAEBF2)
        val w = size.width
        val h = size.height
        drawLine(lineColor, Offset(w * 0.1f, h * 0.95f), Offset(w * 0.92f, h * 0.35f), strokeWidth = 4f)
        drawLine(lineColor, Offset(w * 0.32f, h * 0.2f), Offset(w * 0.78f, h * 0.96f), strokeWidth = 5f)
        drawLine(lineColor, Offset(w * 0.05f, h * 0.62f), Offset(w * 0.95f, h * 0.78f), strokeWidth = 3f)
        drawLine(lineColor, Offset(w * 0.58f, h * 0.18f), Offset(w * 0.42f, h * 0.95f), strokeWidth = 3f)

        val dotCenter = Offset(w * 0.70f, h * 0.74f)
        val dotColor = if (active) JiyueColors.Purple else JiyueColors.TextSecondary
        drawCircle(dotColor.copy(alpha = 0.16f), radius = 26f, center = dotCenter)
        drawCircle(dotColor.copy(alpha = 0.35f), radius = 14f, center = dotCenter)
        drawCircle(dotColor, radius = 6f, center = dotCenter)
    }
}
