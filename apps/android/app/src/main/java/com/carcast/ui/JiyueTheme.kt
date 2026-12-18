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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.PowerSettingsNew
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.vector.ImageVector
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
    val Success = Color(0xFF16A34A)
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

/**
 * 仿极越 App 截图「29°C」卡片右上角圆形电源大按钮
 */
@Composable
fun JiyuePowerCircleButton(
    active: Boolean,
    onClick: () -> Unit,
    icon: ImageVector = Icons.Outlined.PowerSettingsNew,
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
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (active) Color.White else JiyueColors.IconDark,
            modifier = Modifier.size(22.dp)
        )
    }
}

/**
 * 仿极越 App 顶部 5 格无框细线快捷图标
 */
@Composable
fun JiyueQuickActionButton(
    icon: ImageVector,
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
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (active) JiyueColors.Purple else JiyueColors.IconDark,
                modifier = Modifier.size(26.dp)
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

/**
 * 仿极越 App 右侧胶囊横卡（左细线图标 + 右主/副文案）
 */
@Composable
fun JiyueCapsuleTile(
    icon: ImageVector,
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
            Icon(
                imageVector = icon,
                contentDescription = title,
                tint = if (active) JiyueColors.Purple else JiyueColors.IconDark,
                modifier = Modifier.size(24.dp)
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

/**
 * 仿极越 App「车辆位置」卡片底部的浅灰几何路网微纹 + 极越紫脉冲点
 */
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
