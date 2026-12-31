package com.carcast.ui

import android.content.Context
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import android.view.HapticFeedbackConstants
import android.view.View
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.border
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import com.carcast.R
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntRect
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Popup
import androidx.compose.ui.window.PopupPositionProvider
import androidx.compose.ui.window.PopupProperties
import kotlinx.coroutines.delay

/**
 * 光场流体 光场品牌常量色（保留极越紫 #6B21D9，与车机 Web 座舱 100% 统一）
 */
val JiduSansFontFamily = FontFamily(
    Font(R.font.jidu_sans_light, FontWeight.Light),
    Font(R.font.jidu_sans_regular, FontWeight.Normal),
    Font(R.font.jidu_sans_medium, FontWeight.Medium),
    Font(R.font.jidu_sans_bold, FontWeight.SemiBold),
    Font(R.font.jidu_sans_bold, FontWeight.Bold)
)

fun buildLuminousTypography(): Typography {
    val base = TextStyle(fontFamily = JiduSansFontFamily, fontFeatureSettings = "tnum")
    return Typography(
        displayLarge = base.copy(fontSize = 44.sp, lineHeight = 50.sp, fontWeight = FontWeight.Light, letterSpacing = (-1.0).sp),
        displayMedium = base.copy(fontSize = 34.sp, lineHeight = 40.sp, fontWeight = FontWeight.Light, letterSpacing = (-0.6).sp),
        headlineLarge = base.copy(fontSize = 26.sp, lineHeight = 33.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.4).sp),
        headlineMedium = base.copy(fontSize = 22.sp, lineHeight = 29.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.3).sp),
        headlineSmall = base.copy(fontSize = 19.sp, lineHeight = 25.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.2).sp),
        titleLarge = base.copy(fontSize = 17.sp, lineHeight = 23.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.15).sp),
        titleMedium = base.copy(fontSize = 15.5.sp, lineHeight = 21.sp, fontWeight = FontWeight.SemiBold),
        titleSmall = base.copy(fontSize = 14.sp, lineHeight = 19.sp, fontWeight = FontWeight.Medium),
        bodyLarge = base.copy(fontSize = 15.sp, lineHeight = 22.sp, fontWeight = FontWeight.Normal),
        bodyMedium = base.copy(fontSize = 13.5.sp, lineHeight = 19.5.sp, fontWeight = FontWeight.Normal),
        bodySmall = base.copy(fontSize = 12.sp, lineHeight = 17.sp, fontWeight = FontWeight.Normal),
        labelLarge = base.copy(fontSize = 14.sp, lineHeight = 18.sp, fontWeight = FontWeight.Medium),
        labelMedium = base.copy(fontSize = 12.sp, lineHeight = 16.sp, fontWeight = FontWeight.Medium),
        labelSmall = base.copy(fontSize = 10.5.sp, lineHeight = 14.sp, fontWeight = FontWeight.Medium)
    )
}

object JiyueColors {
    val Purple = Color(0xFF7D4CF6)
    val PurpleLight = Color(0xFF8E63FA)
    val PurpleDeep = Color(0xFF6A3BE8)
    val PurpleSoftLight = Color(0x1C704AE9)
    val PurpleSoftDark = Color(0x2E8E63FA)
    val Indigo = Color(0xFF4F46E5)
    val Emerald = Color(0xFF19D3A2)
    val EmeraldSoftLight = Color(0x1F0EA885)
    val EmeraldSoftDark = Color(0x2B19D3A2)
    val Cyan = Color(0xFF38BDF8)
    val CyanSoftLight = Color(0x1F0284C7)
    val CyanSoftDark = Color(0x2938BDF8)
    val Danger = Color(0xFFEF4444)

    val FluidDarkStart = Color(0xFF131624)
    val FluidDarkEnd = Color(0xFF21173C)
}

@Immutable
data class LuminousPalette(
    val isDark: Boolean,
    val isAmoled: Boolean = false,
    val isPixel3d: Boolean = false,
    val bg: Color,
    val card: Color,
    val cardSubtle: Color,
    val border: Color,
    val divider: Color,
    val textPrimary: Color,
    val textSecondary: Color,
    val iconPrimary: Color,
    val accentSoft: Color,
    val emeraldSoft: Color,
    val cyanSoft: Color,
    val navBg: Color,
    val navSelectedBg: Color,
    val heroStart: Color,
    val heroEnd: Color,
    val orbRing1: Color,
    val orbRing2: Color
)

private val DarkPalette = LuminousPalette(
    isDark = true,
    isAmoled = false,
    bg = Color(0xFF07080D),
    card = Color(0xFF141620),
    cardSubtle = Color(0xFF1C1F2E),
    border = Color(0x1EFFFFFF),
    divider = Color(0x12FFFFFF),
    textPrimary = Color(0xFFF5F6FA),
    textSecondary = Color(0xA8EBEEF8),
    iconPrimary = Color(0xFFF1F3FA),
    accentSoft = JiyueColors.PurpleSoftDark,
    emeraldSoft = JiyueColors.EmeraldSoftDark,
    cyanSoft = JiyueColors.CyanSoftDark,
    navBg = Color(0xF012141E),
    navSelectedBg = Color(0x3D8E63FA),
    heroStart = Color(0xFF1A1432),
    heroEnd = Color(0xFF0F1320),
    orbRing1 = Color(0x48A78BFA),
    orbRing2 = Color(0x28FFFFFF)
)

/**
 * 纯黑 LTPO OLED 护屏调色板（真 #000000 像素全灭 + 柔白护眼防烧屏）
 */
private val AmoledPalette = LuminousPalette(
    isDark = true,
    isAmoled = true,
    bg = Color(0xFF000000),
    card = Color(0xFF0A0B0F),
    cardSubtle = Color(0xFF13151D),
    border = Color(0x24FFFFFF),
    divider = Color(0x16FFFFFF),
    textPrimary = Color(0xFFEAEFF8),
    textSecondary = Color(0xA8DDE4F2),
    iconPrimary = Color(0xFFEAEFF8),
    accentSoft = JiyueColors.PurpleSoftDark,
    emeraldSoft = JiyueColors.EmeraldSoftDark,
    cyanSoft = JiyueColors.CyanSoftDark,
    navBg = Color(0xF5050608),
    navSelectedBg = Color(0x458B46F7),
    heroStart = Color(0xFF090612),
    heroEnd = Color(0xFF000000),
    orbRing1 = Color(0x3DB991FF),
    orbRing2 = Color(0x20FFFFFF)
)

private val LightPalette = LuminousPalette(
    isDark = false,
    isAmoled = false,
    bg = Color(0xFFF3F4F8),
    card = Color(0xFCFFFFFF),
    cardSubtle = Color(0xFFECEFF6),
    border = Color(0x16141824),
    divider = Color(0x10141824),
    textPrimary = Color(0xFF111318),
    textSecondary = Color(0xFF636A7C),
    iconPrimary = Color(0xFF1A1E29),
    accentSoft = JiyueColors.PurpleSoftLight,
    emeraldSoft = JiyueColors.EmeraldSoftLight,
    cyanSoft = JiyueColors.CyanSoftLight,
    navBg = Color(0xFAFFFFFF),
    navSelectedBg = JiyueColors.PurpleSoftLight,
    heroStart = Color(0xFFFFFFFF),
    heroEnd = Color(0xFFF5F3FC),
    orbRing1 = Color(0x407D4CF6),
    orbRing2 = Color(0x247D4CF6)
)

private val Pixel3dDayPalette = LuminousPalette(
    isDark = false,
    isAmoled = false,
    isPixel3d = true,
    bg = Color(0xFF8EB2E0),
    card = Color(0xEBFFFFFF),
    cardSubtle = Color(0xFFEFF2F8),
    border = Color(0xCCFFFFFF),
    divider = Color(0x14162240),
    textPrimary = Color(0xFF141A29),
    textSecondary = Color(0xFF535D75),
    iconPrimary = Color(0xFF182032),
    accentSoft = Color(0x1E6540E8),
    emeraldSoft = Color(0x1E0EA885),
    cyanSoft = Color(0x1E0284C7),
    navBg = Color(0xEEFFFFFF),
    navSelectedBg = Color(0x1E6540E8),
    heroStart = Color(0xF5FFFFFF),
    heroEnd = Color(0xE8F3F5FB),
    orbRing1 = Color(0x406540E8),
    orbRing2 = Color(0x24162240)
)

private val Pixel3dNightPalette = LuminousPalette(
    isDark = true,
    isAmoled = false,
    isPixel3d = true,
    bg = Color(0xFF080B18),
    card = Color(0xCC121628),
    cardSubtle = Color(0xB81C213A),
    border = Color(0x26FFFFFF),
    divider = Color(0x18FFFFFF),
    textPrimary = Color(0xFFF5F6FC),
    textSecondary = Color(0xB0D8DEF5),
    iconPrimary = Color(0xFFF5F6FC),
    accentSoft = Color(0x368358FA),
    emeraldSoft = Color(0x2819D3A2),
    cyanSoft = Color(0x2638BDF8),
    navBg = Color(0xDE101424),
    navSelectedBg = Color(0x388358FA),
    heroStart = Color(0xD8161B31),
    heroEnd = Color(0xCC0F1324),
    orbRing1 = Color(0x489B74FF),
    orbRing2 = Color(0x2819D3A2)
)

val LocalLuminousPalette = staticCompositionLocalOf { DarkPalette }

@Composable
fun rememberAnimatedLuminousPalette(
    isDark: Boolean,
    isAmoled: Boolean = false,
    isPixel3d: Boolean = false
): LuminousPalette {
    val target = when {
        isPixel3d && isDark -> Pixel3dNightPalette
        isPixel3d -> Pixel3dDayPalette
        !isDark -> LightPalette
        isAmoled -> AmoledPalette
        else -> DarkPalette
    }
    val spec = tween<Color>(durationMillis = 320, easing = FastOutSlowInEasing)
    return LuminousPalette(
        isDark = isDark,
        isAmoled = isDark && isAmoled && !isPixel3d,
        isPixel3d = isPixel3d,
        bg = animateColorAsState(target.bg, spec, label = "bg").value,
        card = animateColorAsState(target.card, spec, label = "card").value,
        cardSubtle = animateColorAsState(target.cardSubtle, spec, label = "cardSubtle").value,
        border = animateColorAsState(target.border, spec, label = "border").value,
        divider = animateColorAsState(target.divider, spec, label = "divider").value,
        textPrimary = animateColorAsState(target.textPrimary, spec, label = "textPrimary").value,
        textSecondary = animateColorAsState(target.textSecondary, spec, label = "textSecondary").value,
        iconPrimary = animateColorAsState(target.iconPrimary, spec, label = "iconPrimary").value,
        accentSoft = animateColorAsState(target.accentSoft, spec, label = "accentSoft").value,
        emeraldSoft = animateColorAsState(target.emeraldSoft, spec, label = "emeraldSoft").value,
        cyanSoft = animateColorAsState(target.cyanSoft, spec, label = "cyanSoft").value,
        navBg = animateColorAsState(target.navBg, spec, label = "navBg").value,
        navSelectedBg = animateColorAsState(target.navSelectedBg, spec, label = "navSelectedBg").value,
        heroStart = animateColorAsState(target.heroStart, spec, label = "heroStart").value,
        heroEnd = animateColorAsState(target.heroEnd, spec, label = "heroEnd").value,
        orbRing1 = animateColorAsState(target.orbRing1, spec, label = "orbRing1").value,
        orbRing2 = animateColorAsState(target.orbRing2, spec, label = "orbRing2").value
    )
}

fun buildLuminousMaterialScheme(palette: LuminousPalette): ColorScheme {
    return if (palette.isDark) {
        darkColorScheme(
            primary = JiyueColors.PurpleLight,
            onPrimary = Color.White,
            primaryContainer = JiyueColors.PurpleSoftDark,
            onPrimaryContainer = Color.White,
            background = palette.bg,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.cardSubtle,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border
        )
    } else {
        lightColorScheme(
            primary = JiyueColors.Purple,
            onPrimary = Color.White,
            primaryContainer = JiyueColors.PurpleSoftLight,
            onPrimaryContainer = JiyueColors.PurpleDeep,
            background = palette.bg,
            onBackground = palette.textPrimary,
            surface = palette.card,
            onSurface = palette.textPrimary,
            surfaceVariant = palette.cardSubtle,
            onSurfaceVariant = palette.textSecondary,
            outline = palette.border
        )
    }
}

/**
 * 与车机 Web 座舱 1:1 对应的多层弥散光场背景画布（深色深空极光 / 浅色昼间凝光）
 */
@Composable
fun LuminousLightFieldCanvas(
    palette: LuminousPalette,
    modifier: Modifier = Modifier
) {
    if (palette.isPixel3d) {
        Pixel3DSurrealBackdrop(isNight = palette.isDark, modifier = modifier)
        return
    }
    Canvas(modifier = modifier.fillMaxSize()) {
        drawRect(color = palette.bg)
        // 纯黑 LTPO OLED 模式下严格保持 RGB(0,0,0) 像素熄灭，不绘制背景光晕
        if (palette.isAmoled) return@Canvas
        val w = size.width
        val h = size.height
        val cyanAlpha = if (palette.isDark) 0.13f else 0.11f
        val purpleAlpha = if (palette.isDark) 0.28f else 0.10f
        val violetAlpha = if (palette.isDark) 0.15f else 0.08f

        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xFF38BDF8).copy(alpha = cyanAlpha), Color.Transparent),
                center = Offset(w * 0.14f, h * 0.12f),
                radius = w * 0.72f
            ),
            radius = w * 0.72f,
            center = Offset(w * 0.14f, h * 0.12f)
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(JiyueColors.Purple.copy(alpha = purpleAlpha), Color.Transparent),
                center = Offset(w * 0.78f, h * 0.16f),
                radius = w * 0.85f
            ),
            radius = w * 0.85f,
            center = Offset(w * 0.78f, h * 0.16f)
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(JiyueColors.PurpleLight.copy(alpha = violetAlpha), Color.Transparent),
                center = Offset(w * 0.86f, h * 0.84f),
                radius = w * 0.75f
            ),
            radius = w * 0.75f,
            center = Offset(w * 0.86f, h * 0.84f)
        )
    }
}

/**
 * 超轻量自绘细线矢量图标（零 22MB material-icons-extended 依赖）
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
    CHEVRON_RIGHT,
    SUN,
    MOON,
    SHIELD,
    SPEAKER,
    CAR
}

@Composable
fun JiyueLineIcon(
    glyph: JiyueGlyph,
    tint: Color,
    modifier: Modifier = Modifier,
    size: Dp = 24.dp,
    duotone: Boolean = true
) {
    Canvas(modifier = modifier.size(size)) {
        val w = this.size.width
        val h = this.size.height
        val sw = w * 0.078f
        val stroke = Stroke(width = sw, cap = StrokeCap.Round, join = StrokeJoin.Round)
        val fillTint = tint.copy(alpha = if (duotone) 0.14f else 0f)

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
                if (duotone) {
                    drawRoundRect(fillTint, Offset(w * 0.12f, h * 0.18f), Size(w * 0.76f, h * 0.50f), CornerRadius(w * 0.12f))
                }
                drawRoundRect(tint, Offset(w * 0.12f, h * 0.18f), Size(w * 0.76f, h * 0.50f), CornerRadius(w * 0.12f), style = stroke)
                drawLine(tint, Offset(w * 0.34f, h * 0.82f), Offset(w * 0.66f, h * 0.82f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.50f, h * 0.68f), Offset(w * 0.50f, h * 0.82f), strokeWidth = sw, cap = StrokeCap.Round)
            }
            JiyueGlyph.MIRROR_CAST -> {
                if (duotone) {
                    drawRoundRect(fillTint, Offset(w * 0.12f, h * 0.20f), Size(w * 0.76f, h * 0.58f), CornerRadius(w * 0.12f))
                }
                drawRoundRect(tint, Offset(w * 0.12f, h * 0.20f), Size(w * 0.76f, h * 0.58f), CornerRadius(w * 0.12f), style = stroke)
                drawArc(tint, -90f, 90f, false, Offset(w * 0.02f, h * 0.56f), Size(w * 0.36f, h * 0.36f), style = stroke)
                drawArc(tint, -90f, 90f, false, Offset(w * 0.08f, h * 0.64f), Size(w * 0.22f, h * 0.22f), style = stroke)
            }
            JiyueGlyph.COPY -> {
                if (duotone) {
                    drawRoundRect(fillTint, Offset(w * 0.32f, h * 0.30f), Size(w * 0.52f, h * 0.56f), CornerRadius(w * 0.10f))
                }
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
                if (duotone) {
                    drawCircle(fillTint, radius = w * 0.17f, center = Offset(w * 0.32f, h * 0.50f))
                }
                drawCircle(tint, radius = w * 0.17f, center = Offset(w * 0.32f, h * 0.50f), style = stroke)
                drawLine(tint, Offset(w * 0.49f, h * 0.50f), Offset(w * 0.86f, h * 0.50f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.72f, h * 0.50f), Offset(w * 0.72f, h * 0.66f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.84f, h * 0.50f), Offset(w * 0.84f, h * 0.62f), strokeWidth = sw, cap = StrokeCap.Round)
            }
            JiyueGlyph.QUALITY -> {
                if (duotone) {
                    drawRoundRect(fillTint, Offset(w * 0.14f, h * 0.22f), Size(w * 0.72f, h * 0.56f), CornerRadius(w * 0.12f))
                }
                drawRoundRect(tint, Offset(w * 0.14f, h * 0.22f), Size(w * 0.72f, h * 0.56f), CornerRadius(w * 0.12f), style = stroke)
                drawLine(tint, Offset(w * 0.32f, h * 0.38f), Offset(w * 0.32f, h * 0.62f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.52f, h * 0.38f), Offset(w * 0.52f, h * 0.62f), strokeWidth = sw, cap = StrokeCap.Round)
                drawLine(tint, Offset(w * 0.32f, h * 0.50f), Offset(w * 0.52f, h * 0.50f), strokeWidth = sw, cap = StrokeCap.Round)
                drawCircle(tint, radius = w * 0.05f, center = Offset(w * 0.68f, h * 0.50f))
            }
            JiyueGlyph.TOUCH -> {
                if (duotone) {
                    drawCircle(fillTint, radius = w * 0.24f, center = Offset(w * 0.50f, h * 0.42f))
                }
                drawCircle(tint, radius = w * 0.24f, center = Offset(w * 0.50f, h * 0.42f), style = stroke)
                drawCircle(tint, radius = w * 0.08f, center = Offset(w * 0.50f, h * 0.42f))
                drawLine(tint, Offset(w * 0.50f, h * 0.66f), Offset(w * 0.50f, h * 0.86f), strokeWidth = sw, cap = StrokeCap.Round)
            }
            JiyueGlyph.PORTAL -> {
                val r = CornerRadius(w * 0.09f)
                if (duotone) {
                    drawRoundRect(fillTint, Offset(w * 0.15f, h * 0.15f), Size(w * 0.29f, h * 0.29f), r)
                    drawRoundRect(fillTint, Offset(w * 0.56f, h * 0.56f), Size(w * 0.29f, h * 0.29f), r)
                }
                drawRoundRect(tint, Offset(w * 0.15f, h * 0.15f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
                drawRoundRect(tint, Offset(w * 0.56f, h * 0.15f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
                drawRoundRect(tint, Offset(w * 0.15f, h * 0.56f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
                drawRoundRect(tint, Offset(w * 0.56f, h * 0.56f), Size(w * 0.29f, h * 0.29f), r, style = stroke)
            }
            JiyueGlyph.MEDIA -> {
                if (duotone) {
                    drawRoundRect(fillTint, Offset(w * 0.14f, h * 0.20f), Size(w * 0.72f, h * 0.60f), CornerRadius(w * 0.12f))
                }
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
                if (duotone) drawPath(p, fillTint)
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
            JiyueGlyph.SUN -> {
                if (duotone) drawCircle(fillTint, radius = w * 0.20f, center = Offset(w * 0.50f, h * 0.50f))
                drawCircle(tint, radius = w * 0.20f, center = Offset(w * 0.50f, h * 0.50f), style = stroke)
                val rays = listOf(
                    Offset(0.50f, 0.12f) to Offset(0.50f, 0.21f),
                    Offset(0.50f, 0.79f) to Offset(0.50f, 0.88f),
                    Offset(0.12f, 0.50f) to Offset(0.21f, 0.50f),
                    Offset(0.79f, 0.50f) to Offset(0.88f, 0.50f),
                    Offset(0.23f, 0.23f) to Offset(0.30f, 0.30f),
                    Offset(0.70f, 0.70f) to Offset(0.77f, 0.77f),
                    Offset(0.77f, 0.23f) to Offset(0.70f, 0.30f),
                    Offset(0.30f, 0.70f) to Offset(0.23f, 0.77f)
                )
                rays.forEach { (a, b) ->
                    drawLine(tint, Offset(w * a.x, h * a.y), Offset(w * b.x, h * b.y), strokeWidth = sw, cap = StrokeCap.Round)
                }
            }
            JiyueGlyph.MOON -> {
                val p = Path().apply {
                    moveTo(w * 0.62f, h * 0.18f)
                    cubicTo(w * 0.34f, h * 0.22f, w * 0.22f, h * 0.52f, w * 0.38f, h * 0.74f)
                    cubicTo(w * 0.52f, h * 0.90f, w * 0.78f, h * 0.84f, w * 0.84f, h * 0.64f)
                    cubicTo(w * 0.64f, h * 0.70f, w * 0.48f, h * 0.52f, w * 0.56f, h * 0.32f)
                    cubicTo(w * 0.58f, h * 0.26f, w * 0.60f, h * 0.22f, w * 0.62f, h * 0.18f)
                    close()
                }
                if (duotone) drawPath(p, fillTint)
                drawPath(p, tint, style = stroke)
            }
            JiyueGlyph.SHIELD -> {
                val p = Path().apply {
                    moveTo(w * 0.50f, h * 0.14f)
                    lineTo(w * 0.82f, h * 0.26f)
                    lineTo(w * 0.82f, h * 0.52f)
                    cubicTo(w * 0.82f, h * 0.70f, w * 0.68f, h * 0.82f, w * 0.50f, h * 0.88f)
                    cubicTo(w * 0.32f, h * 0.82f, w * 0.18f, h * 0.70f, w * 0.18f, h * 0.52f)
                    lineTo(w * 0.18f, h * 0.26f)
                    close()
                }
                if (duotone) drawPath(p, fillTint)
                drawPath(p, tint, style = stroke)
                val check = Path().apply {
                    moveTo(w * 0.37f, h * 0.51f)
                    lineTo(w * 0.47f, h * 0.61f)
                    lineTo(w * 0.65f, h * 0.42f)
                }
                drawPath(check, tint, style = stroke)
            }
            JiyueGlyph.SPEAKER -> {
                val cone = Path().apply {
                    moveTo(w * 0.16f, h * 0.40f)
                    lineTo(w * 0.34f, h * 0.40f)
                    lineTo(w * 0.54f, h * 0.22f)
                    lineTo(w * 0.54f, h * 0.78f)
                    lineTo(w * 0.34f, h * 0.60f)
                    lineTo(w * 0.16f, h * 0.60f)
                    close()
                }
                if (duotone) drawPath(cone, fillTint)
                drawPath(cone, tint, style = stroke)
                drawArc(tint, -42f, 84f, false, Offset(w * 0.50f, h * 0.34f), Size(w * 0.24f, h * 0.32f), style = stroke)
                drawArc(tint, -48f, 96f, false, Offset(w * 0.56f, h * 0.22f), Size(w * 0.30f, h * 0.56f), style = stroke)
            }
            JiyueGlyph.CAR -> {
                val roof = Path().apply {
                    moveTo(w * 0.18f, h * 0.52f)
                    lineTo(w * 0.28f, h * 0.30f)
                    lineTo(w * 0.72f, h * 0.30f)
                    lineTo(w * 0.82f, h * 0.52f)
                }
                drawPath(roof, tint, style = stroke)
                if (duotone) {
                    drawRoundRect(
                        color = fillTint,
                        topLeft = Offset(w * 0.14f, h * 0.50f),
                        size = Size(w * 0.72f, h * 0.24f),
                        cornerRadius = CornerRadius(w * 0.08f, w * 0.08f)
                    )
                }
                drawRoundRect(
                    color = tint,
                    topLeft = Offset(w * 0.14f, h * 0.50f),
                    size = Size(w * 0.72f, h * 0.24f),
                    cornerRadius = CornerRadius(w * 0.08f, w * 0.08f),
                    style = stroke
                )
                drawCircle(tint, radius = w * 0.055f, center = Offset(w * 0.29f, h * 0.62f))
                drawCircle(tint, radius = w * 0.055f, center = Offset(w * 0.71f, h * 0.62f))
            }
        }
    }
}

/**
 * iOS 27 液态玻璃同心折光品牌徽章（与四端 App 图标 & 车机 Dock 100% 同源）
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

        // 1. 深蓝紫光学基底 + 内部电光紫 / 极光青折光池
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(Color(0xFF2D1B69), Color(0xFF1D1446), Color(0xFF0D1530)),
                start = Offset(0f, 0f),
                end = Offset(w, h)
            ),
            cornerRadius = CornerRadius(248f * s, 248f * s),
            size = Size(w, h)
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xE09A6BFF), Color(0x006E3BF2)),
                center = Offset(w * 0.34f, h * 0.30f),
                radius = w * 0.64f
            ),
            radius = w * 0.64f,
            center = Offset(w * 0.34f, h * 0.30f)
        )
        drawCircle(
            brush = Brush.radialGradient(
                colors = listOf(Color(0xCC2AE3D6), Color(0x002096F3)),
                center = Offset(w * 0.78f, h * 0.80f),
                radius = w * 0.56f
            ),
            radius = w * 0.56f,
            center = Offset(w * 0.78f, h * 0.80f)
        )

        // 2. 同心液态玻璃菲涅尔高光边框
        val inset = 82f * s
        drawRoundRect(
            brush = Brush.linearGradient(
                colors = listOf(
                    Color.White.copy(alpha = 0.88f),
                    Color(0xFFC4B5FD).copy(alpha = 0.42f),
                    Color(0xFF5EEAD4).copy(alpha = 0.82f)
                ),
                start = Offset(inset, inset),
                end = Offset(w - inset, h - inset)
            ),
            topLeft = Offset(inset, inset),
            size = Size(w - inset * 2f, h - inset * 2f),
            cornerRadius = CornerRadius(192f * s, 192f * s),
            style = Stroke(width = 16f * s)
        )

        // 3. 悬浮水晶折翼 + 双投射弧 + 极光青光核
        val arc1 = Path().apply {
            moveTo(348f * s, 296f * s)
            quadraticBezierTo(512f * s, 206f * s, 676f * s, 296f * s)
        }
        drawPath(arc1, Color.White.copy(alpha = 0.74f), style = Stroke(width = 30f * s, cap = StrokeCap.Round))

        val arc2 = Path().apply {
            moveTo(410f * s, 360f * s)
            quadraticBezierTo(512f * s, 302f * s, 614f * s, 360f * s)
        }
        drawPath(arc2, Color.White.copy(alpha = 0.96f), style = Stroke(width = 30f * s, cap = StrokeCap.Round))

        val wing = Path().apply {
            moveTo(226f * s, 456f * s)
            lineTo(438f * s, 456f * s)
            lineTo(512f * s, 594f * s)
            lineTo(586f * s, 456f * s)
            lineTo(798f * s, 456f * s)
            lineTo(726f * s, 548f * s)
            lineTo(626f * s, 548f * s)
            lineTo(512f * s, 754f * s)
            lineTo(398f * s, 548f * s)
            lineTo(298f * s, 548f * s)
            close()
        }
        drawPath(wing, Color.White.copy(alpha = 0.96f))
        drawCircle(JiyueColors.Emerald.copy(alpha = 0.42f), radius = 40f * s, center = Offset(512f * s, 448f * s))
        drawCircle(Color(0xFFF2FFFC), radius = 28f * s, center = Offset(512f * s, 448f * s))
        drawLine(
            color = Color(0xFF99F6E4).copy(alpha = 0.75f),
            start = Offset(360f * s, 796f * s),
            end = Offset(664f * s, 796f * s),
            strokeWidth = 22f * s,
            cap = StrokeCap.Round
        )
    }
}

/**
 * 顶部 1px 光学折光高光边（与车机 Web 座舱卡片材质统一，纯 Canvas 零额外布局开销）
 */
private fun Modifier.drawSpecularTopEdge(palette: LuminousPalette, horizontalInset: Dp = 18.dp): Modifier {
    return this.drawWithContent {
        drawContent()
        val peakAlpha = when {
            palette.isAmoled -> 0.14f
            palette.isDark -> 0.24f
            else -> 0.85f
        }
        val insetPx = horizontalInset.toPx().coerceAtMost(size.width * 0.25f)
        val y = 1.dp.toPx() * 0.5f
        drawLine(
            brush = Brush.horizontalGradient(
                colors = listOf(Color.Transparent, Color.White.copy(alpha = peakAlpha), Color.Transparent),
                startX = insetPx,
                endX = (size.width - insetPx).coerceAtLeast(insetPx + 1f)
            ),
            start = Offset(insetPx, y),
            end = Offset((size.width - insetPx).coerceAtLeast(insetPx + 1f), y),
            strokeWidth = 1.dp.toPx()
        )
    }
}

/**
 * 原生 X 轴线性马达清脆触觉引擎：
 * - 优先走系统 View HapticFeedbackConstants（忽略单个 View 静音标志），
 * - 若 OEM ROM（如 ColorOS / OneUI）关闭了系统级触摸提示反馈导致返回 false，自动无缝回退 VibrationEffect 预定义短促脉冲，
 *   确保每一个开关（Switch）、快捷快关与横划落页都有干脆利落的机械确认手感。
 */
class JyHaptics(
    private val view: View,
    context: Context
) {
    private val vibrator: Vibrator? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager)?.defaultVibrator
    } else {
        @Suppress("DEPRECATION")
        context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
    }

    private fun perform(viewConst: Int, fallbackPredefinedEffect: Int) {
        val ok = runCatching {
            @Suppress("DEPRECATION")
            view.performHapticFeedback(viewConst, HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING)
        }.getOrDefault(false)
        if (!ok) {
            runCatching {
                if (vibrator?.hasVibrator() == true) {
                    vibrator.vibrate(VibrationEffect.createPredefined(fallbackPredefinedEffect))
                }
            }
        }
    }

    /** 清脆轻点：用于分段胶囊切换、列表点击、横划翻页落定 */
    fun tick() {
        perform(HapticFeedbackConstants.CLOCK_TICK, VibrationEffect.EFFECT_TICK)
    }

    /** 开关切换：开启时清脆确认脉冲，关闭时轻快收起脉冲 */
    fun toggle(checked: Boolean) {
        if (checked) {
            val confirmConst = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                HapticFeedbackConstants.CONFIRM
            } else {
                HapticFeedbackConstants.CONTEXT_CLICK
            }
            perform(confirmConst, VibrationEffect.EFFECT_CLICK)
        } else {
            perform(HapticFeedbackConstants.CLOCK_TICK, VibrationEffect.EFFECT_TICK)
        }
    }

    /** 重操作脉冲：用于启动/停止互联服务总电源、主屏镜像/专属副屏大开关 */
    fun heavy() {
        perform(HapticFeedbackConstants.LONG_PRESS, VibrationEffect.EFFECT_HEAVY_CLICK)
    }
}

@Composable
fun rememberJyHaptics(): JyHaptics {
    val view = LocalView.current
    val appCtx = LocalContext.current.applicationContext
    return remember(view, appCtx) { JyHaptics(view, appCtx) }
}

/**
 * 全局带清脆震动反馈的极越紫开关组件（统一替代裸 Switch）。
 */
@Composable
fun JiyueHapticSwitch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true
) {
    val haptics = rememberJyHaptics()
    Switch(
        checked = checked,
        onCheckedChange = { next ->
            haptics.toggle(next)
            onCheckedChange(next)
        },
        modifier = modifier,
        enabled = enabled,
        colors = SwitchDefaults.colors(checkedTrackColor = JiyueColors.Purple)
    )
}

/**
 * 智能上下避让浮动气泡定位器：优先贴于触发控件上方，若靠近顶栏则自动下翻，水平方向严格约束在屏内。
 */
private class SmartTipPositionProvider(
    private val gapPx: Int,
    private val edgeMarginPx: Int
) : PopupPositionProvider {
    override fun calculatePosition(
        anchorBounds: IntRect,
        windowSize: IntSize,
        layoutDirection: LayoutDirection,
        popupContentSize: IntSize
    ): IntOffset {
        val maxX = (windowSize.width - popupContentSize.width - edgeMarginPx).coerceAtLeast(edgeMarginPx)
        val x = (anchorBounds.left + (anchorBounds.width - popupContentSize.width) / 2)
            .coerceIn(edgeMarginPx, maxX)
        val aboveY = anchorBounds.top - popupContentSize.height - gapPx
        val maxY = (windowSize.height - popupContentSize.height - edgeMarginPx).coerceAtLeast(edgeMarginPx)
        val y = if (aboveY >= edgeMarginPx) {
            aboveY
        } else {
            (anchorBounds.bottom + gapPx).coerceIn(edgeMarginPx, maxY)
        }
        return IntOffset(x, y)
    }
}

/**
 * 手机端长按浮动 Tips 气泡（松手保持可读，轻触任意处关闭或 6 秒自动淡出）
 */
@Composable
fun JiyueTipPopup(
    visible: Boolean,
    title: String,
    tip: String,
    onDismiss: () -> Unit
) {
    if (!visible || tip.isBlank()) return
    val palette = LocalLuminousPalette.current
    val density = LocalDensity.current
    val gapPx = remember(density) { with(density) { 8.dp.roundToPx() } }
    val edgeMarginPx = remember(density) { with(density) { 16.dp.roundToPx() } }
    val positionProvider = remember(gapPx, edgeMarginPx) { SmartTipPositionProvider(gapPx, edgeMarginPx) }

    var entered by remember(title, tip) { mutableStateOf(false) }
    LaunchedEffect(title, tip) {
        entered = true
        delay(6000L)
        onDismiss()
    }
    val scale by animateFloatAsState(
        targetValue = if (entered) 1f else 0.94f,
        animationSpec = spring(dampingRatio = 0.72f, stiffness = 560f),
        label = "tipScale"
    )
    val alpha by animateFloatAsState(
        targetValue = if (entered) 1f else 0f,
        animationSpec = tween(160),
        label = "tipAlpha"
    )

    Popup(
        popupPositionProvider = positionProvider,
        onDismissRequest = onDismiss,
        properties = PopupProperties(
            focusable = true,
            dismissOnBackPress = true,
            dismissOnClickOutside = true
        )
    ) {
        Surface(
            modifier = Modifier
                .widthIn(min = 216.dp, max = 332.dp)
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                    this.alpha = alpha
                }
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = onDismiss
                ),
            shape = RoundedCornerShape(18.dp),
            color = when {
                palette.isAmoled -> Color(0xF810121C)
                palette.isDark -> Color(0xF7161B2E)
                else -> Color(0xFCFFFFFF)
            },
            shadowElevation = 14.dp,
            border = BorderStroke(
                width = 0.9.dp,
                color = if (palette.isDark) JiyueColors.PurpleLight.copy(alpha = 0.56f) else JiyueColors.Purple.copy(alpha = 0.28f)
            )
        ) {
            Column(
                modifier = Modifier
                    .drawSpecularTopEdge(palette, horizontalInset = 14.dp)
                    .padding(horizontal = 15.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp)
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .size(7.dp)
                            .clip(CircleShape)
                            .background(JiyueColors.PurpleLight)
                    )
                    Text(
                        text = title,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = palette.textPrimary,
                        modifier = Modifier.weight(1f)
                    )
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(palette.accentSoft)
                            .padding(horizontal = 7.dp, vertical = 2.dp)
                    ) {
                        Text(
                            text = "Tips",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (palette.isDark) Color(0xFFD8B4FE) else JiyueColors.Purple
                        )
                    }
                }
                Text(
                    text = tip,
                    fontSize = 12.5.sp,
                    lineHeight = 18.5.sp,
                    color = palette.textSecondary
                )
                Text(
                    text = "轻触任意处关闭",
                    fontSize = 10.5.sp,
                    color = palette.textSecondary.copy(alpha = 0.62f)
                )
            }
        }
    }
}

/**
 * 通用长按弹出 Tips 包装盒（用于快捷按钮、状态胶囊等自定义交互控件）
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun JiyueTipBox(
    title: String,
    tip: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    contentAlignment: Alignment = Alignment.Center,
    content: @Composable () -> Unit
) {
    val haptics = rememberJyHaptics()
    var showTip by remember { mutableStateOf(false) }
    Box(
        modifier = modifier.combinedClickable(
            onClick = onClick,
            onLongClick = if (tip.isNotBlank()) {
                {
                    haptics.heavy()
                    showTip = true
                }
            } else null
        ),
        contentAlignment = contentAlignment
    ) {
        content()
        JiyueTipPopup(
            visible = showTip,
            title = title,
            tip = tip,
            onDismiss = { showTip = false }
        )
    }
}

/**
 * 统一开关行（单行清爽短提示 + 整行轻点切换 + 长按弹出完整 Tips 说明）
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun LuminousSwitchRow(
    title: String,
    subtitle: String,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    tip: String? = null,
    modifier: Modifier = Modifier,
    trailingExtra: (@Composable () -> Unit)? = null
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    var showTip by remember { mutableStateOf(false) }
    val effectiveTip = tip?.takeIf { it.isNotBlank() } ?: subtitle.takeIf { it.length > 14 }

    Box(modifier = modifier.fillMaxWidth()) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .combinedClickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = {
                        val next = !checked
                        haptics.toggle(next)
                        onCheckedChange(next)
                    },
                    onLongClick = if (effectiveTip != null) {
                        {
                            haptics.heavy()
                            showTip = true
                        }
                    } else null
                )
                .padding(vertical = 2.dp)
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = title,
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = palette.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
                Spacer(Modifier.height(2.dp))
                Text(
                    text = subtitle,
                    fontSize = 11.5.sp,
                    color = palette.textSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            if (trailingExtra != null) {
                trailingExtra()
            }
            Spacer(Modifier.width(8.dp))
            JiyueHapticSwitch(
                checked = checked,
                onCheckedChange = onCheckedChange
            )
        }
        JiyueTipPopup(
            visible = showTip,
            title = title,
            tip = effectiveTip.orEmpty(),
            onDismiss = { showTip = false }
        )
    }
}

/**
 * 光场流体 顶部「流体云 Fluid Cloud」胶囊（带同源 Lottie LIVE 脉冲 + 弹性按压 + 触觉反馈）
 */
@Composable
fun LuminousFluidBanner(
    running: Boolean,
    casting: Boolean,
    url: String,
    statusLabel: String,
    onCopyUrl: () -> Unit,
    onToggleServer: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.972f else 1f,
        animationSpec = spring(dampingRatio = 0.65f, stiffness = 520f),
        label = "fluidScale"
    )
    val borderColor by animateColorAsState(
        targetValue = if (casting) JiyueColors.PurpleLight.copy(alpha = 0.78f) else Color.White.copy(alpha = 0.16f),
        animationSpec = tween(280),
        label = "fluidBorder"
    )

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer { scaleX = scale; scaleY = scale }
            .clickable(interactionSource = interactionSource, indication = null) {
                haptics.tick()
                onCopyUrl()
            },
        shape = RoundedCornerShape(30.dp),
        color = Color.Transparent,
        shadowElevation = if (casting) 10.dp else 5.dp,
        border = BorderStroke(0.8.dp, borderColor)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Brush.linearGradient(colors = listOf(JiyueColors.FluidDarkStart, JiyueColors.FluidDarkEnd)))
                .drawSpecularTopEdge(palette)
                .padding(horizontal = 14.dp, vertical = 12.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            JiyueLogoBadge(size = 38.dp)
            Spacer(Modifier.width(12.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                    if (casting || running) {
                        JiyueLottieMicro(
                            assetName = if (casting) "cast_live.json" else "link_handshake.json",
                            active = casting,
                            size = 15.dp,
                            speed = if (casting) 1.05f else 0.85f
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .size(7.dp)
                                .clip(CircleShape)
                                .background(Color(0xFF6B7280))
                        )
                    }
                    Text(
                        text = statusLabel,
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = Color.White.copy(alpha = 0.76f),
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                Spacer(Modifier.height(3.dp))
                Text(
                    text = url,
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = Color.White,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
            Spacer(Modifier.width(10.dp))
            Box(
                modifier = Modifier
                    .size(42.dp)
                    .clip(CircleShape)
                    .background(if (running) JiyueColors.Purple else Color.White.copy(alpha = 0.13f))
                    .clickable {
                        haptics.heavy()
                        onToggleServer()
                    },
                contentAlignment = Alignment.Center
            ) {
                JiyueLineIcon(JiyueGlyph.POWER, tint = Color.White, size = 20.dp)
            }
        }
    }
}

/**
 * 与车机 Web 座舱完全一致的「Flux 光场主舞台卡片」：呼吸双环光球 + 实时大时钟 + 状态胶囊
 */
@Composable
fun LuminousHeroStageCard(
    timeText: String,
    dateText: String,
    running: Boolean,
    casting: Boolean,
    sourceLabel: String,
    clientCount: Int,
    onClick: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.976f else 1f,
        animationSpec = spring(dampingRatio = 0.65f, stiffness = 500f),
        label = "heroScale"
    )
    // LTPO OLED 1Hz 静态节能：待机或纯黑护屏模式下不运行 60fps 无限呼吸动画，让屏幕平滑降频至 1Hz
    val animateOrb = casting && !palette.isAmoled
    val ring1Scale: Float
    val ring2Scale: Float
    if (animateOrb) {
        val inf = rememberInfiniteTransition(label = "orbBreath")
        ring1Scale = inf.animateFloat(
            initialValue = 0.94f,
            targetValue = 1.07f,
            animationSpec = infiniteRepeatable(
                animation = tween(3000, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "r1"
        ).value
        ring2Scale = inf.animateFloat(
            initialValue = 1.04f,
            targetValue = 0.94f,
            animationSpec = infiniteRepeatable(
                animation = tween(3000, easing = FastOutSlowInEasing),
                repeatMode = RepeatMode.Reverse
            ),
            label = "r2"
        ).value
    } else {
        ring1Scale = 1f
        ring2Scale = 1f
    }
    val borderColor by animateColorAsState(
        targetValue = if (casting) JiyueColors.PurpleLight.copy(alpha = 0.68f) else palette.border,
        animationSpec = tween(280),
        label = "heroBorder"
    )

    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer { scaleX = scale; scaleY = scale }
            .clickable(interactionSource = interactionSource, indication = null, onClick = onClick),
        shape = RoundedCornerShape(28.dp),
        color = Color.Transparent,
        shadowElevation = if (palette.isDark) 0.dp else 4.dp,
        border = BorderStroke(0.8.dp, borderColor)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(Brush.linearGradient(colors = listOf(palette.heroStart, palette.heroEnd)))
                .drawSpecularTopEdge(palette, horizontalInset = 22.dp)
        ) {
            // 卡片内部右上紫晕 + 左下微青光场（同 Web .cos-hero-stage）
            Canvas(modifier = Modifier.matchParentSize()) {
                drawCircle(
                    brush = Brush.radialGradient(
                        colors = listOf(
                            JiyueColors.PurpleLight.copy(alpha = if (palette.isDark) 0.28f else 0.14f),
                            Color.Transparent
                        ),
                        center = Offset(size.width * 0.84f, size.height * 0.34f),
                        radius = size.width * 0.56f
                    ),
                    radius = size.width * 0.56f,
                    center = Offset(size.width * 0.84f, size.height * 0.34f)
                )
            }

            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 20.dp, vertical = 18.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (casting) JiyueColors.Purple.copy(alpha = 0.35f) else palette.cardSubtle)
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = if (casting) "● LIVE · $sourceLabel" else if (running) "● 已就绪 · 已连 $clientCount 台" else "● 待机 · H.264 60fps",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium,
                            color = if (casting) (if (palette.isDark) Color.White else JiyueColors.PurpleDeep) else palette.textSecondary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = timeText,
                        fontSize = 46.sp,
                        fontWeight = FontWeight.ExtraLight,
                        letterSpacing = (-1.2).sp,
                        style = TextStyle(fontFeatureSettings = "tnum"),
                        color = palette.textPrimary
                    )
                    Text(
                        text = dateText,
                        fontSize = 13.sp,
                        color = palette.textSecondary
                    )
                }

                // Web 座舱同款双环呼吸光球（LIVE 时叠加同源 Lottie 光环脉冲）
                Box(
                    modifier = Modifier.size(92.dp),
                    contentAlignment = Alignment.Center
                ) {
                    if (animateOrb) {
                        JiyueLottieMicro(
                            assetName = "cast_live.json",
                            active = true,
                            size = 92.dp,
                            speed = 0.9f
                        )
                    } else {
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val r1 = (size.minDimension / 2f) * ring1Scale
                            val r2 = (size.minDimension * 0.39f) * ring2Scale
                            drawCircle(color = palette.orbRing1, radius = r1, style = Stroke(width = 2f))
                            drawCircle(color = palette.orbRing2, radius = r2, style = Stroke(width = 1.6f))
                        }
                    }
                    JiyueLogoBadge(size = 52.dp)
                }
            }
        }
    }
}

/**
 * 光场流体 控制中心大圆角光场磁贴（支持深/浅双色 + 弹簧按压缩放 + 激活态光场渐变 + 长按 Tips）
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun LuminousControlTile(
    glyph: JiyueGlyph,
    title: String,
    subtitle: String,
    active: Boolean,
    badge: String? = null,
    activeGradient: List<Color> = listOf(JiyueColors.PurpleLight, JiyueColors.Purple),
    tall: Boolean = true,
    tip: String? = null,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    var showTip by remember { mutableStateOf(false) }
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.962f else 1f,
        animationSpec = spring(dampingRatio = 0.62f, stiffness = 520f),
        label = "tileScale"
    )
    val borderColor by animateColorAsState(
        targetValue = if (active) Color.White.copy(alpha = 0.32f) else palette.border,
        animationSpec = tween(240),
        label = "tileBorder"
    )

    val pixel3dAsset = if (palette.isPixel3d) glyphToPixel3DAsset(glyph) else null
    val tileCorner = if (palette.isPixel3d) 22.dp else 26.dp
    val tileBorderWidth = if (palette.isPixel3d) 0.9.dp else 0.6.dp

    Box(modifier = modifier) {
        Surface(
            modifier = Modifier
                .fillMaxWidth()
                .height(if (tall) 126.dp else 84.dp)
                .graphicsLayer { scaleX = scale; scaleY = scale }
                .combinedClickable(
                    interactionSource = interactionSource,
                    indication = null,
                    onClick = {
                        haptics.toggle(!active)
                        onClick()
                    },
                    onLongClick = if (!tip.isNullOrBlank()) {
                        {
                            haptics.heavy()
                            showTip = true
                        }
                    } else null
                ),
            shape = RoundedCornerShape(tileCorner),
            color = if (active) Color.Transparent else palette.card,
            shadowElevation = if (active) 8.dp else if (palette.isDark) 0.dp else 3.dp,
            border = BorderStroke(tileBorderWidth, borderColor)
        ) {
        val bgMod = if (active) {
            Modifier
                .fillMaxSize()
                .background(Brush.linearGradient(colors = activeGradient))
                .pixelTileShadow(palette.isPixel3d, palette.isDark)
                .drawSpecularTopEdge(palette)
        } else {
            Modifier
                .fillMaxSize()
                .pixelTileShadow(palette.isPixel3d, palette.isDark)
                .drawSpecularTopEdge(palette)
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
                    if (pixel3dAsset != null) {
                        Pixel3DPopOutIcon(
                            assetFile = pixel3dAsset,
                            size = 44.dp
                        )
                    } else {
                        JiyueLineIcon(
                            glyph = glyph,
                            tint = if (active) Color.White else if (palette.isDark) JiyueColors.PurpleLight else JiyueColors.Purple,
                            size = 26.dp
                        )
                    }
                    if (!badge.isNullOrBlank()) {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(if (active) Color.White.copy(alpha = 0.22f) else palette.cardSubtle)
                                .padding(horizontal = 9.dp, vertical = 4.dp)
                        ) {
                            Text(
                                text = badge,
                                fontSize = 10.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (active) Color.White else palette.textSecondary
                            )
                        }
                    }
                }
                Column {
                    Text(
                        text = title,
                        fontSize = 16.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (active) Color.White else palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        fontSize = 12.sp,
                        color = if (active) Color.White.copy(alpha = 0.82f) else palette.textSecondary,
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
                        .background(if (active) Color.White.copy(alpha = 0.22f) else palette.cardSubtle),
                    contentAlignment = Alignment.Center
                ) {
                    JiyueLineIcon(
                        glyph = glyph,
                        tint = if (active) Color.White else palette.iconPrimary,
                        size = 18.dp
                    )
                }
                Spacer(Modifier.width(9.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = title,
                        fontSize = 13.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = if (active) Color.White else palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        fontSize = 11.sp,
                        color = if (active) Color.White.copy(alpha = 0.82f) else palette.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
        }
        JiyueTipPopup(
            visible = showTip,
            title = title,
            tip = tip.orEmpty(),
            onDismiss = { showTip = false }
        )
    }
}

/**
 * 光场流体 圆角分组凝光卡片容器（自动跟随深色/浅色主题）
 */
@Composable
fun JiyueSurfaceCard(
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 24.dp,
    borderColor: Color? = null,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val palette = LocalLuminousPalette.current
    val resolvedCorner = if (palette.isPixel3d) 22.dp else cornerRadius
    val resolvedBorder = borderColor ?: palette.border
    val clickMod = if (onClick != null) modifier.clickable(onClick = onClick) else modifier
    Surface(
        modifier = clickMod,
        shape = RoundedCornerShape(resolvedCorner),
        color = palette.card,
        shadowElevation = if (palette.isDark) 0.dp else 2.5.dp,
        border = BorderStroke(if (palette.isPixel3d) 0.9.dp else 0.6.dp, resolvedBorder)
    ) {
        Column(
            modifier = Modifier
                .pixelTileShadow(palette.isPixel3d, palette.isDark)
                .drawSpecularTopEdge(palette, horizontalInset = 16.dp),
            content = content
        )
    }
}

/**
 * 光场流体 分组列表行项（弹性按压 + 自动深浅适配 + 长按浮动 Tips 完整说明）
 */
@OptIn(ExperimentalFoundationApi::class)
@Composable
fun LuminousListRow(
    glyph: JiyueGlyph,
    title: String,
    subtitle: String,
    iconBg: Color,
    iconTint: Color,
    statusPill: String? = null,
    statusActive: Boolean = false,
    showDivider: Boolean = false,
    tip: String? = null,
    onClick: () -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    var showTip by remember { mutableStateOf(false) }
    val effectiveTip = tip?.takeIf { it.isNotBlank() } ?: subtitle.takeIf { it.length > 14 }
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.985f else 1f,
        animationSpec = spring(dampingRatio = 0.7f, stiffness = 540f),
        label = "rowScale"
    )

    Box(modifier = Modifier.fillMaxWidth()) {
        Column {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .graphicsLayer { scaleX = scale; scaleY = scale }
                    .combinedClickable(
                        interactionSource = interactionSource,
                        indication = null,
                        onClick = {
                            haptics.tick()
                            onClick()
                        },
                        onLongClick = if (effectiveTip != null) {
                            {
                                haptics.heavy()
                                showTip = true
                            }
                        } else null
                    )
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                JiyueLineIcon(
                    glyph = glyph,
                    tint = iconTint,
                    size = 22.dp
                )
                Spacer(Modifier.width(14.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = title,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Spacer(Modifier.height(2.dp))
                    Text(
                        text = subtitle,
                        fontSize = 12.sp,
                        color = palette.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                if (!statusPill.isNullOrBlank()) {
                    Spacer(Modifier.width(8.dp))
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(if (statusActive) palette.accentSoft else palette.cardSubtle)
                            .padding(horizontal = 10.dp, vertical = 4.dp)
                    ) {
                        Text(
                            text = statusPill,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Medium,
                            color = if (statusActive) (if (palette.isDark) Color(0xFFD8B4FE) else JiyueColors.Purple) else palette.textSecondary
                        )
                    }
                }
                Spacer(Modifier.width(6.dp))
                JiyueLineIcon(JiyueGlyph.CHEVRON_RIGHT, tint = palette.textSecondary.copy(alpha = 0.6f), size = 16.dp)
            }
            if (showDivider) {
                HorizontalDivider(
                    modifier = Modifier.padding(start = 52.dp, end = 16.dp),
                    thickness = 0.5.dp,
                    color = palette.divider
                )
            }
        }
        JiyueTipPopup(
            visible = showTip,
            title = title,
            tip = effectiveTip.orEmpty(),
            onDismiss = { showTip = false }
        )
    }
}

/**
 * 光场流体 顶部圆形凝光图标按钮（用于深浅模式切换 & 刷新）
 */
@Composable
fun LuminousCircleIconButton(
    glyph: JiyueGlyph,
    onClick: () -> Unit,
    tint: Color? = null
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.90f else 1f,
        animationSpec = spring(dampingRatio = 0.62f, stiffness = 560f),
        label = "circleBtnScale"
    )
    Surface(
        modifier = Modifier
            .size(40.dp)
            .graphicsLayer { scaleX = scale; scaleY = scale }
            .clickable(interactionSource = interactionSource, indication = null) {
                haptics.tick()
                onClick()
            },
        shape = CircleShape,
        color = palette.card,
        shadowElevation = if (palette.isDark) 0.dp else 2.dp,
        border = BorderStroke(0.6.dp, palette.border)
    ) {
        Box(contentAlignment = Alignment.Center) {
            JiyueLineIcon(glyph = glyph, tint = tint ?: palette.iconPrimary, size = 19.dp)
        }
    }
}

/**
 * 光场流体 底部悬浮凝光药丸导航栏（支持 HorizontalPager 1:1 实时跟手位移 + 弹簧落位 + 细腻触觉反馈）
 */
@Composable
fun LuminousFloatingNavBar(
    currentTab: Int,
    onSelect: (Int) -> Unit,
    currentTabPosition: Float = currentTab.toFloat(),
    isDragging: Boolean = false
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val items = listOf(
        Triple(0, "连接", JiyueGlyph.MIRROR_CAST),
        Triple(1, "座舱", JiyueGlyph.PORTAL),
        Triple(2, "设置", JiyueGlyph.SHIELD)
    )
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 12.dp),
        contentAlignment = Alignment.Center
    ) {
        val navShape = RoundedCornerShape(32.dp)
        Surface(
            modifier = Modifier.fillMaxWidth(),
            shape = navShape,
            color = palette.navBg,
            shadowElevation = if (palette.isPixel3d) 12.dp else if (palette.isDark) 8.dp else 10.dp,
            border = BorderStroke(if (palette.isPixel3d) 1.dp else 0.8.dp, palette.border)
        ) {
            BoxWithConstraints(
                modifier = Modifier
                    .fillMaxWidth()
                    .pixelTileShadow(palette.isPixel3d, palette.isDark, cornerRadius = 32.dp)
                    .drawSpecularTopEdge(palette, horizontalInset = 24.dp)
                    .padding(horizontal = 8.dp, vertical = 6.dp)
            ) {
                val itemWidth = maxWidth / items.size
                val clampedPos = currentTabPosition.coerceIn(0f, items.lastIndex.toFloat())
                val targetDp = itemWidth * clampedPos
                val springOffset by animateDpAsState(
                    targetValue = targetDp,
                    animationSpec = spring(dampingRatio = 0.74f, stiffness = 520f),
                    label = "navSlideIndicator"
                )
                val indicatorOffset = if (isDragging) targetDp else springOffset
                val indicatorMod = if (palette.isPixel3d) {
                    Modifier
                        .offset(x = indicatorOffset)
                        .width(itemWidth)
                        .height(38.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(Brush.verticalGradient(listOf(Color(0xFF9B79FF), Color(0xFF7348F5), Color(0xFF522AD4))))
                        .pixel3dTactileBevel(isPixel3d = true, isNight = palette.isDark, isPrimary = true)
                } else {
                    Modifier
                        .offset(x = indicatorOffset)
                        .width(itemWidth)
                        .height(38.dp)
                        .clip(RoundedCornerShape(999.dp))
                        .background(palette.navSelectedBg)
                }
                Box(modifier = indicatorMod)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    items.forEach { (idx, label, glyph) ->
                        val selected = idx == currentTab
                        val activeTint = when {
                            palette.isPixel3d -> Color.White
                            palette.isDark -> Color(0xFFE9D5FF)
                            else -> JiyueColors.Purple
                        }
                        val contentColor by animateColorAsState(
                            targetValue = if (selected) activeTint else palette.textSecondary,
                            animationSpec = tween(220),
                            label = "navTint"
                        )
                        val interactionSource = remember { MutableInteractionSource() }
                        val pressed by interactionSource.collectIsPressedAsState()
                        val scale by animateFloatAsState(
                            targetValue = if (pressed) 0.94f else 1f,
                            animationSpec = spring(dampingRatio = 0.65f, stiffness = 540f),
                            label = "navItemScale"
                        )
                        Row(
                            modifier = Modifier
                                .weight(1f)
                                .height(38.dp)
                                .graphicsLayer { scaleX = scale; scaleY = scale }
                                .clip(RoundedCornerShape(999.dp))
                                .clickable(interactionSource = interactionSource, indication = null) {
                                    if (!selected) {
                                        haptics.tick()
                                        onSelect(idx)
                                    }
                                },
                            horizontalArrangement = Arrangement.Center,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            JiyueLineIcon(glyph = glyph, tint = contentColor, size = 18.dp)
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = label,
                                fontSize = 12.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                                color = contentColor,
                                maxLines = 1
                            )
                        }
                    }
                }
            }
        }
    }
}

/**
 * 折叠屏展开态 / 大屏平板左侧光场导航栏（宽屏 >= 600dp 自动替换底部悬浮导航栏）
 */
@Composable
fun LuminousFoldableNavRail(
    currentTab: Int,
    running: Boolean,
    casting: Boolean,
    onSelect: (Int) -> Unit
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val items = listOf(
        Triple(0, "连接", JiyueGlyph.MIRROR_CAST),
        Triple(1, "座舱", JiyueGlyph.PORTAL),
        Triple(2, "设置", JiyueGlyph.SHIELD)
    )
    Box(
        modifier = Modifier
            .fillMaxHeight()
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(start = 14.dp, top = 12.dp, bottom = 14.dp, end = 6.dp)
    ) {
        Surface(
            modifier = Modifier
                .width(84.dp)
                .fillMaxHeight(),
            shape = RoundedCornerShape(30.dp),
            color = palette.navBg,
            shadowElevation = if (palette.isDark) 8.dp else 10.dp,
            border = BorderStroke(0.7.dp, palette.border)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(horizontal = 8.dp, vertical = 14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    JiyueLogoBadge(size = 42.dp)
                    val dotColor = when {
                        casting -> JiyueColors.PurpleLight
                        running -> JiyueColors.Emerald
                        else -> palette.textSecondary.copy(alpha = 0.45f)
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(dotColor)
                        )
                        Text(
                            text = when {
                                casting -> "LIVE"
                                running -> "在线"
                                else -> "待机"
                            },
                            fontSize = 10.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (casting || running) dotColor else palette.textSecondary,
                            maxLines = 1
                        )
                    }
                }

                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    items.forEach { (idx, label, glyph) ->
                        val selected = idx == currentTab
                        val pillBg by animateColorAsState(
                            targetValue = if (selected) palette.navSelectedBg else Color.Transparent,
                            animationSpec = tween(220),
                            label = "railPillBg"
                        )
                        val activeTint = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple
                        val contentColor by animateColorAsState(
                            targetValue = if (selected) activeTint else palette.textSecondary,
                            animationSpec = tween(220),
                            label = "railTint"
                        )
                        val interactionSource = remember { MutableInteractionSource() }
                        val pressed by interactionSource.collectIsPressedAsState()
                        val scale by animateFloatAsState(
                            targetValue = if (pressed) 0.93f else 1f,
                            animationSpec = spring(dampingRatio = 0.65f, stiffness = 540f),
                            label = "railItemScale"
                        )
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .graphicsLayer { scaleX = scale; scaleY = scale }
                                .clip(RoundedCornerShape(18.dp))
                                .background(pillBg)
                                .clickable(interactionSource = interactionSource, indication = null) {
                                    if (!selected) {
                                        haptics.tick()
                                        onSelect(idx)
                                    }
                                }
                                .padding(vertical = 11.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(4.dp)
                        ) {
                            JiyueLineIcon(glyph = glyph, tint = contentColor, size = 20.dp)
                            Text(
                                text = label,
                                fontSize = 11.5.sp,
                                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                                color = contentColor,
                                maxLines = 1
                            )
                        }
                    }
                }

                Text(
                    text = "FOLD",
                    fontSize = 9.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = palette.textSecondary.copy(alpha = 0.55f),
                    maxLines = 1
                )
            }
        }
    }
}

/**
 * 统一底部半屏抽屉容器（替代生硬居中 AlertDialog，单手拇指友好 + 顶部折光高光边 + 自动避让系统手势条）
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun JiyueBottomSheet(
    title: String,
    subtitle: String? = null,
    onDismiss: () -> Unit,
    scrollable: Boolean = true,
    trailingHeader: (@Composable () -> Unit)? = null,
    footer: (@Composable () -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    val palette = LocalLuminousPalette.current
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = if (palette.isAmoled) Color(0xFF0A0B10) else palette.card,
        contentColor = palette.textPrimary,
        shape = RoundedCornerShape(topStart = 28.dp, topEnd = 28.dp),
        scrimColor = Color.Black.copy(alpha = 0.56f),
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = 10.dp, bottom = 6.dp)
                    .width(38.dp)
                    .height(4.dp)
                    .clip(RoundedCornerShape(999.dp))
                    .background(palette.border.copy(alpha = 0.85f))
            )
        }
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .navigationBarsPadding()
                .padding(horizontal = 20.dp)
                .padding(bottom = 18.dp)
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = 4.dp, bottom = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    Text(
                        text = title,
                        fontSize = 19.sp,
                        fontFamily = JiduSansFontFamily,
                        fontWeight = FontWeight.Bold,
                        color = palette.textPrimary
                    )
                    if (!subtitle.isNullOrBlank()) {
                        Text(
                            text = subtitle,
                            fontSize = 12.sp,
                            color = palette.textSecondary,
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
                if (trailingHeader != null) {
                    Spacer(Modifier.width(10.dp))
                    trailingHeader()
                }
            }

            if (scrollable) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 520.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    content = content
                )
            } else {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                    content = content
                )
            }

            if (footer != null) {
                Spacer(Modifier.height(14.dp))
                footer()
            }
        }
    }
}

/**
 * 统一液态玻璃药丸按钮（替代零散 Material OutlinedButton / Button，确保全 App 视觉一致）
 */
enum class JiyuePillStyle { PRIMARY, SECONDARY, GHOST }

@Composable
fun JiyuePillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    style: JiyuePillStyle = JiyuePillStyle.SECONDARY,
    height: Dp = 40.dp
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.96f else 1f,
        animationSpec = spring(dampingRatio = 0.68f, stiffness = 540f),
        label = "pillBtnScale"
    )
    val bgBrush = when (style) {
        JiyuePillStyle.PRIMARY -> if (palette.isPixel3d) {
            Brush.verticalGradient(listOf(Color(0xFF9B79FF), Color(0xFF7348F5), Color(0xFF522AD4)))
        } else {
            Brush.linearGradient(listOf(JiyueColors.PurpleLight, JiyueColors.PurpleDeep))
        }
        JiyuePillStyle.SECONDARY -> if (palette.isPixel3d) {
            Brush.verticalGradient(
                if (palette.isDark) listOf(Color(0xFF2F3758), Color(0xFF1D233C), Color(0xFF13182B))
                else listOf(Color(0xFFFFFFFF), Color(0xFFF3F6FC), Color(0xFFE4EAF6))
            )
        } else {
            Brush.linearGradient(listOf(palette.cardSubtle, palette.cardSubtle))
        }
        JiyuePillStyle.GHOST -> Brush.linearGradient(listOf(Color.Transparent, Color.Transparent))
    }
    val textColor = when (style) {
        JiyuePillStyle.PRIMARY -> Color.White
        JiyuePillStyle.SECONDARY -> palette.textPrimary
        JiyuePillStyle.GHOST -> if (palette.isDark) JiyueColors.PurpleLight else JiyueColors.Purple
    }
    val borderColor = when (style) {
        JiyuePillStyle.PRIMARY -> Color.White.copy(alpha = if (palette.isPixel3d) 0.30f else 0.22f)
        JiyuePillStyle.SECONDARY -> palette.border
        JiyuePillStyle.GHOST -> Color.Transparent
    }

    Box(
        modifier = modifier
            .height(height)
            .graphicsLayer { scaleX = scale; scaleY = scale }
            .clip(RoundedCornerShape(999.dp))
            .background(bgBrush)
            .pixel3dTactileBevel(
                isPixel3d = palette.isPixel3d && style != JiyuePillStyle.GHOST,
                isNight = palette.isDark,
                isPrimary = style == JiyuePillStyle.PRIMARY
            )
            .border(0.75.dp, borderColor, RoundedCornerShape(999.dp))
            .clickable(interactionSource = interactionSource, indication = null) {
                if (style == JiyuePillStyle.PRIMARY) haptics.toggle(true) else haptics.tick()
                onClick()
            }
            .padding(horizontal = 16.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = text,
            fontSize = 13.sp,
            fontWeight = if (style == JiyuePillStyle.PRIMARY) FontWeight.SemiBold else FontWeight.Medium,
            color = textColor,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * 黄金三段式 · 智能连接中枢卡（融合原 4 条碎片胶囊为一张液态玻璃中枢卡，单手一步掌控）
 */
@Composable
fun LuminousConnectionHubCard(
    running: Boolean,
    casting: Boolean,
    primaryUrl: String,
    statusShort: String,
    networkChipLabel: String,
    engineChipLabel: String,
    engineReady: Boolean,
    pinEnabled: Boolean,
    onCopyPrimaryUrl: () -> Unit,
    onToggleServer: () -> Unit,
    onOpenNetworkPicker: () -> Unit,
    onEngineAction: () -> Unit,
    onOpenBillboard: (() -> Unit)? = null
) {
    val palette = LocalLuminousPalette.current
    val haptics = rememberJyHaptics()
    val borderColor by animateColorAsState(
        targetValue = when {
            casting -> JiyueColors.PurpleLight.copy(alpha = 0.68f)
            running -> JiyueColors.Emerald.copy(alpha = 0.36f)
            else -> palette.border
        },
        animationSpec = tween(260),
        label = "hubBorder"
    )

    val hubCorner = if (palette.isPixel3d) 24.dp else 28.dp
    Box(modifier = Modifier.fillMaxWidth()) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(hubCorner),
        color = Color.Transparent,
        shadowElevation = if (palette.isDark) 4.dp else 5.dp,
        border = BorderStroke(0.9.dp, borderColor)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .background(
                    Brush.linearGradient(
                        colors = when {
                            palette.isPixel3d -> listOf(palette.heroStart, palette.heroEnd)
                            palette.isDark -> listOf(Color(0xFF141726), Color(0xFF1B1633))
                            else -> listOf(Color(0xFFFFFFFF), Color(0xFFF6F4FD))
                        }
                    )
                )
                .pixelTileShadow(palette.isPixel3d, palette.isDark)
        ) {
            if (!palette.isAmoled) {
                Canvas(modifier = Modifier.matchParentSize()) {
                    val glowColor = when {
                        casting -> JiyueColors.PurpleLight
                        running -> JiyueColors.Emerald
                        else -> JiyueColors.Purple
                    }
                    val alpha = when {
                        casting && palette.isDark -> 0.20f
                        running && palette.isDark -> 0.14f
                        casting -> 0.11f
                        running -> 0.08f
                        else -> 0.05f
                    }
                    drawCircle(
                        brush = Brush.radialGradient(
                            colors = listOf(glowColor.copy(alpha = alpha), Color.Transparent),
                            center = Offset(size.width * 0.88f, size.height * 0.18f),
                            radius = size.width * 0.62f
                        ),
                        radius = size.width * 0.62f,
                        center = Offset(size.width * 0.88f, size.height * 0.18f)
                    )
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .drawSpecularTopEdge(palette, horizontalInset = 20.dp)
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                // 上半区：液态玻璃徽标 / 超拟物 3D 极越车标 + 状态 & 主网址（轻点即复制）+ 48dp 大电源主按钮
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (palette.isPixel3d) {
                        Pixel3DPopOutIcon(assetFile = "icon-3d-carlink.webp", size = 48.dp)
                    } else {
                        JiyueLogoBadge(size = 44.dp)
                    }
                    Spacer(Modifier.width(12.dp))
                    Column(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .clickable {
                                haptics.tick()
                                onCopyPrimaryUrl()
                            }
                            .padding(vertical = 2.dp)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(
                                        when {
                                            casting -> JiyueColors.PurpleLight
                                            running -> JiyueColors.Emerald
                                            else -> palette.textSecondary.copy(alpha = 0.45f)
                                        }
                                    )
                            )
                            Text(
                                text = statusShort,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Medium,
                                color = palette.textSecondary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis
                            )
                            if (pinEnabled) {
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(palette.accentSoft)
                                        .padding(horizontal = 6.dp, vertical = 1.dp)
                                ) {
                                    Text(
                                        text = "安全码",
                                        fontSize = 9.5.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple
                                    )
                                }
                            }
                        }
                        Spacer(Modifier.height(4.dp))
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Text(
                                text = primaryUrl,
                                fontSize = 14.sp,
                                fontFamily = FontFamily.Monospace,
                                fontWeight = FontWeight.Bold,
                                letterSpacing = (-0.3).sp,
                                color = palette.textPrimary,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f, fill = false)
                            )
                            if (onOpenBillboard != null) {
                                Text(
                                    text = "大字",
                                    fontSize = 10.5.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = if (palette.isDark) Color(0xFFE9D5FF) else JiyueColors.Purple,
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(999.dp))
                                        .background(palette.cardSubtle.copy(alpha = 0.88f))
                                        .border(0.6.dp, palette.border, RoundedCornerShape(999.dp))
                                        .clickable {
                                            haptics.tick()
                                            onOpenBillboard()
                                        }
                                        .padding(horizontal = 7.dp, vertical = 2.dp)
                                )
                            }
                        }
                    }
                    Spacer(Modifier.width(10.dp))
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(
                                if (running) {
                                    Brush.verticalGradient(listOf(Color(0xFF9B79FF), Color(0xFF7348F5), Color(0xFF522AD4)))
                                } else if (palette.isPixel3d) {
                                    Brush.verticalGradient(
                                        if (palette.isDark) listOf(Color(0xFF2F3758), Color(0xFF1D233C), Color(0xFF13182B))
                                        else listOf(Color(0xFFFFFFFF), Color(0xFFF3F6FC), Color(0xFFE4EAF6))
                                    )
                                } else {
                                    Brush.linearGradient(listOf(palette.cardSubtle, palette.cardSubtle))
                                }
                            )
                            .pixel3dTactileBevel(
                                isPixel3d = palette.isPixel3d,
                                isNight = palette.isDark,
                                isPrimary = running
                            )
                            .border(
                                width = 1.dp,
                                color = if (running) Color.White.copy(alpha = 0.30f) else palette.border,
                                shape = CircleShape
                            )
                            .clickable {
                                haptics.heavy()
                                onToggleServer()
                            },
                        contentAlignment = Alignment.Center
                    ) {
                        JiyueLineIcon(
                            glyph = JiyueGlyph.POWER,
                            tint = if (running) Color.White else palette.textPrimary,
                            size = 21.dp,
                            duotone = false
                        )
                    }
                }

                HorizontalDivider(thickness = 0.5.dp, color = palette.divider)

                // 下半区：极简双功能胶囊（网络切址 + 副屏能力状态）
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(
                                if (palette.isPixel3d) {
                                    if (palette.isDark) Color(0xD61D233C) else Color(0xF5FFFFFF)
                                } else {
                                    palette.cardSubtle.copy(alpha = if (palette.isDark) 0.68f else 0.85f)
                                }
                            )
                            .pixel3dTactileBevel(palette.isPixel3d, palette.isDark, isPrimary = false, cornerRadius = 14.dp)
                            .clickable {
                                haptics.tick()
                                onOpenNetworkPicker()
                            }
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = networkChipLabel,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            color = palette.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier.weight(1f)
                        )
                        Text(
                            text = "切换",
                            fontSize = 11.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = palette.textSecondary
                        )
                    }

                    // 下半区
                    Row(
                        modifier = Modifier
                            .weight(1f)
                            .clip(RoundedCornerShape(14.dp))
                            .background(
                                if (engineReady) palette.emeraldSoft
                                else if (palette.isPixel3d) {
                                    if (palette.isDark) Color(0xD61D233C) else Color(0xF5FFFFFF)
                                } else {
                                    palette.cardSubtle.copy(alpha = if (palette.isDark) 0.68f else 0.85f)
                                }
                            )
                            .pixel3dTactileBevel(palette.isPixel3d, palette.isDark, isPrimary = false, cornerRadius = 14.dp)
                            .clickable {
                                haptics.tick()
                                onEngineAction()
                            }
                            .padding(horizontal = 12.dp, vertical = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(if (engineReady) JiyueColors.Emerald else JiyueColors.PurpleLight)
                        )
                        Text(
                            text = engineChipLabel,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.Medium,
                            color = if (engineReady) JiyueColors.Emerald else palette.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                }
            }
        }
    }
    }
}

/**
 * 极越 ROBO OS 2.0 实时迷你车机屏预览窗（座舱页 & 新手引导共用，所见即所得）
 */
@Composable
fun MiniCockpitPreviewCard(
    themeKey: String,
    wallpaperLabel: String,
    overlayLabel: String,
    showClock: Boolean,
    modifier: Modifier = Modifier
) {
    val systemDark = isSystemInDarkTheme()
    val effectiveTheme = if (themeKey == "system") (if (systemDark) "dark" else "light") else themeKey
    val isLight = effectiveTheme == "light" || effectiveTheme == "pixel3d"
    val isAmoled = effectiveTheme == "amoled"
    val isFrost = effectiveTheme == "frost"
    val isPixel3d = effectiveTheme == "pixel3d"

    val bgBrush = when (effectiveTheme) {
        "pixel3d" -> Brush.verticalGradient(listOf(Color(0xFF2B66C8), Color(0xFF7CB4EE), Color(0xFFE7DCE2)))
        "light" -> Brush.linearGradient(listOf(Color(0xFFF4F6FC), Color(0xFFEAEFFC)))
        "amoled" -> Brush.linearGradient(listOf(Color(0xFF000000), Color(0xFF05060A)))
        "frost" -> Brush.linearGradient(listOf(Color(0xFF191334), Color(0xFF0E162B)))
        else -> Brush.linearGradient(listOf(Color(0xFF0E0B20), Color(0xFF070912)))
    }
    val cardColor = when {
        isPixel3d -> Color(0xEFFFFFFF)
        isLight -> Color.White.copy(alpha = 0.94f)
        isAmoled -> Color(0xFF0F1118)
        isFrost -> Color.White.copy(alpha = 0.13f)
        else -> Color(0xFF161926)
    }
    val borderColor = if (isPixel3d) Color(0xE6FFFFFF) else if (isLight) Color(0x18111318) else Color.White.copy(alpha = if (isFrost) 0.22f else 0.12f)
    val ink = if (isLight) Color(0xFF111318) else Color(0xFFF5F6FA)
    val inkSub = if (isLight) Color(0xFF6B7280) else Color(0x99EBEEF8)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(158.dp)
            .clip(RoundedCornerShape(24.dp))
            .background(bgBrush)
            .border(1.dp, borderColor, RoundedCornerShape(24.dp))
            .padding(12.dp)
    ) {
        Column(modifier = Modifier.fillMaxSize(), verticalArrangement = Arrangement.SpaceBetween) {
            // 迷你顶栏状态胶囊
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(cardColor)
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(5.dp)
                ) {
                    Box(Modifier.size(5.dp).clip(CircleShape).background(JiyueColors.Emerald))
                    Text("极越座舱 · 实时同步", fontSize = 9.5.sp, fontWeight = FontWeight.Medium, color = ink)
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(999.dp))
                            .background(cardColor)
                            .padding(horizontal = 7.dp, vertical = 3.dp)
                    ) {
                        Text(wallpaperLabel, fontSize = 9.sp, color = inkSub, maxLines = 1)
                    }
                    if (overlayLabel != "纯净底图") {
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(JiyueColors.Purple.copy(alpha = 0.28f))
                                .padding(horizontal = 7.dp, vertical = 3.dp)
                        ) {
                            Text(overlayLabel, fontSize = 9.sp, fontWeight = FontWeight.SemiBold, color = if (isLight) JiyueColors.Purple else Color(0xFFE9D5FF))
                        }
                    }
                }
            }

            // 中部双栏黄金比例（左时钟+黑胶 / 右手车互联流光条+双卡）
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .padding(vertical = 8.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Column(
                    modifier = Modifier.weight(0.38f).fillMaxHeight(),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    if (showClock) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            modifier = Modifier.padding(start = 2.dp)
                        ) {
                            Box(
                                modifier = Modifier
                                    .width(2.5.dp)
                                    .height(22.dp)
                                    .clip(RoundedCornerShape(99.dp))
                                    .background(Brush.verticalGradient(listOf(JiyueColors.PurpleLight, JiyueColors.Emerald)))
                            )
                            Text(
                                text = "09:41",
                                fontSize = 22.sp,
                                fontFamily = JiduSansFontFamily,
                                fontWeight = FontWeight.Light,
                                color = ink
                            )
                        }
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(1f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(cardColor)
                            .border(0.6.dp, borderColor, RoundedCornerShape(12.dp))
                            .padding(horizontal = 8.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(7.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(26.dp)
                                .clip(CircleShape)
                                .background(
                                    Brush.radialGradient(
                                        listOf(Color(0xFF0A0B12), Color(0xFF2B2252), Color(0xFF11131E))
                                    )
                                )
                                .border(1.dp, JiyueColors.PurpleLight.copy(alpha = 0.55f), CircleShape),
                            contentAlignment = Alignment.Center
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(7.dp)
                                    .clip(CircleShape)
                                    .background(JiyueColors.Emerald.copy(alpha = 0.9f))
                            )
                        }
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
                            Text("正在聆听", fontSize = 9.5.sp, fontWeight = FontWeight.SemiBold, color = ink, maxLines = 1)
                            Text("无损车机音场", fontSize = 8.sp, color = inkSub, maxLines = 1)
                        }
                    }
                }

                Column(
                    modifier = Modifier.weight(0.62f).fillMaxHeight(),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    // 原厂手车互联流光主条
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .weight(0.46f)
                            .clip(RoundedCornerShape(12.dp))
                            .background(
                                Brush.horizontalGradient(
                                    listOf(
                                        cardColor,
                                        JiyueColors.Purple.copy(alpha = if (isLight) 0.16f else 0.34f),
                                        JiyueColors.Emerald.copy(alpha = if (isLight) 0.14f else 0.24f)
                                    )
                                )
                            )
                            .border(0.6.dp, JiyueColors.PurpleLight.copy(alpha = 0.42f), RoundedCornerShape(12.dp))
                            .padding(horizontal = 9.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text("原厂手车互联", fontSize = 10.sp, fontWeight = FontWeight.SemiBold, color = ink)
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(999.dp))
                                .background(JiyueColors.Purple)
                                .padding(horizontal = 7.dp, vertical = 2.dp)
                        ) {
                            Text("进入", fontSize = 8.5.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth().weight(0.54f),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf("本地影院", "扩展插件").forEach { label ->
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxHeight()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(cardColor)
                                    .border(0.6.dp, borderColor, RoundedCornerShape(12.dp))
                                    .padding(horizontal = 8.dp),
                                contentAlignment = Alignment.CenterStart
                            ) {
                                Text(label, fontSize = 9.5.sp, fontWeight = FontWeight.Medium, color = ink)
                            }
                        }
                    }
                }
            }

            // 底部 ROBO OS 悬浮胶囊 Dock
            Box(modifier = Modifier.fillMaxWidth(), contentAlignment = Alignment.Center) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(999.dp))
                        .background(cardColor)
                        .border(0.6.dp, borderColor, RoundedCornerShape(999.dp))
                        .padding(horizontal = 8.dp, vertical = 3.dp),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Box(Modifier.size(11.dp).clip(RoundedCornerShape(4.dp)).background(JiyueColors.Purple))
                    Box(Modifier.width(24.dp).height(7.dp).clip(RoundedCornerShape(99.dp)).background(JiyueColors.Purple))
                    Box(Modifier.width(16.dp).height(5.dp).clip(RoundedCornerShape(99.dp)).background(inkSub.copy(alpha = 0.45f)))
                    Box(Modifier.width(16.dp).height(5.dp).clip(RoundedCornerShape(99.dp)).background(inkSub.copy(alpha = 0.45f)))
                }
            }
        }
    }
}
