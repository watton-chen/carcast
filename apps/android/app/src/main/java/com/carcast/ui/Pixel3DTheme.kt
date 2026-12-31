package com.carcast.ui

import android.content.Context
import android.graphics.BitmapFactory
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.produceState
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.ConcurrentHashMap

private object Pixel3DAssetCache {
    private val map = ConcurrentHashMap<String, ImageBitmap>()

    fun get(key: String): ImageBitmap? = map[key]

    fun loadSync(ctx: Context, fileName: String): ImageBitmap? {
        map[fileName]?.let { return it }
        return runCatching {
            ctx.assets.open("car-web/assets/pixel3d/$fileName").use { stream ->
                BitmapFactory.decodeStream(stream)?.asImageBitmap()
            }
        }.getOrNull()?.also { bmp ->
            map[fileName] = bmp
        }
    }
}

@Composable
fun rememberPixel3DAsset(fileName: String): ImageBitmap? {
    val ctx = LocalContext.current.applicationContext
    val cached = Pixel3DAssetCache.get(fileName)
    val state = produceState(initialValue = cached, key1 = fileName) {
        if (value == null) {
            value = withContext(Dispatchers.IO) {
                Pixel3DAssetCache.loadSync(ctx, fileName)
            }
        }
    }
    return state.value
}

/**
 * 手机端「奇境像素 3D」美术馆级超现实画布（马格里特白昼晴空 / 达利午夜星幕，与车机 100% 共享同源 WebP）
 */
@Composable
fun Pixel3DSurrealBackdrop(
    isNight: Boolean,
    modifier: Modifier = Modifier
) {
    val bgFile = if (isNight) "bg-night-dali.webp" else "bg-day-magritte.webp"
    val bitmap = rememberPixel3DAsset(bgFile)
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    if (isNight) {
                        listOf(Color(0xFF070A18), Color(0xFF151833), Color(0xFF0D1124))
                    } else {
                        listOf(Color(0xFF7FA6DB), Color(0xFFC4D7F0), Color(0xFFEBE4E4))
                    }
                )
            )
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap,
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize()
            )
        }
        // 细腻顶部空气柔罩，确保状态栏与大标题始终清透易读
        Canvas(modifier = Modifier.fillMaxSize()) {
            val topTint = if (isNight) Color(0x30050712) else Color(0x18FFFFFF)
            val botTint = if (isNight) Color(0x45050712) else Color(0x28F6F2EE)
            drawRect(brush = Brush.verticalGradient(listOf(topTint, Color.Transparent, botTint)))
        }
    }
}

/**
 * 超拟物 3D 微像素点阵磁贴肌理 + 物理厚度倒角（顶部折光高光边 + 底部 3dp 实体倒角 + 10dp 微点阵）
 */
fun Modifier.pixelTileShadow(
    isPixel3d: Boolean,
    isNight: Boolean,
    cornerRadius: Dp = 22.dp,
    offsetDp: Dp = 0.dp
): Modifier {
    if (!isPixel3d) return this
    return this
        .drawBehind {
            // 凸面棚拍釉质渐变 + 细腻 1px 微像素点阵
            val domeColors = if (isNight) {
                listOf(Color(0x1CFFFFFF), Color.Transparent, Color(0x28000000))
            } else {
                listOf(Color(0x52FFFFFF), Color.Transparent, Color(0x14182C5C))
            }
            drawRect(brush = Brush.verticalGradient(domeColors))

            val step = 10.dp.toPx()
            val dotRadius = 0.72.dp.toPx()
            val dotColor = if (isNight) Color(0x16D2E0FF) else Color(0x141C2C56)
            var y = step * 0.7f
            while (y < size.height - step * 0.4f) {
                var x = step * 0.7f
                while (x < size.width - step * 0.4f) {
                    drawCircle(color = dotColor, radius = dotRadius, center = Offset(x, y))
                    x += step
                }
                y += step
            }
        }
        .drawWithContent {
            drawContent()
            val r = cornerRadius.toPx().coerceAtMost(size.minDimension * 0.5f)
            val topHighlight = if (isNight) Color(0x36FFFFFF) else Color(0xF5FFFFFF)
            val bottomLip = if (isNight) Color(0x88000000) else Color(0x22162A5C)
            val lipPx = 3.dp.toPx()
            val insetX = (r * 0.65f).coerceAtMost(size.width * 0.28f)
            // 顶部高光折边
            drawLine(
                brush = Brush.horizontalGradient(
                    colors = listOf(Color.Transparent, topHighlight, Color.Transparent),
                    startX = insetX,
                    endX = (size.width - insetX).coerceAtLeast(insetX + 1f)
                ),
                start = Offset(insetX, 1.dp.toPx()),
                end = Offset((size.width - insetX).coerceAtLeast(insetX + 1f), 1.dp.toPx()),
                strokeWidth = 1.6.dp.toPx()
            )
            // 底部 3dp 实体物理倒角厚度边
            drawRoundRect(
                brush = Brush.verticalGradient(
                    colors = listOf(Color.Transparent, Color.Transparent, bottomLip),
                    startY = (size.height - lipPx * 2.2f).coerceAtLeast(0f),
                    endY = size.height
                ),
                cornerRadius = CornerRadius(r, r),
                style = Stroke(width = lipPx)
            )
        }
}

/**
 * 超拟物 3D 物理键帽与胶囊倒角（用于按钮、悬浮胶囊、Dock 激活药丸，与车机 Web 100% 同源光影）
 */
fun Modifier.pixel3dTactileBevel(
    isPixel3d: Boolean,
    isNight: Boolean,
    isPrimary: Boolean = false,
    cornerRadius: Dp = 999.dp
): Modifier {
    if (!isPixel3d) return this
    return this.drawWithContent {
        drawContent()
        val r = cornerRadius.toPx().coerceAtMost(size.minDimension * 0.5f)
        val topAlpha = when {
            isPrimary -> 0.52f
            isNight -> 0.26f
            else -> 0.94f
        }
        val bottomColor = when {
            isPrimary -> Color(0x5E1C065C)
            isNight -> Color(0x8A000000)
            else -> Color(0x26162A5C)
        }
        val insetX = (size.height * 0.28f).coerceAtMost(size.width * 0.25f)
        // 顶部镜面高光弧
        drawLine(
            brush = Brush.horizontalGradient(
                colors = listOf(Color.Transparent, Color.White.copy(alpha = topAlpha), Color.Transparent),
                startX = insetX,
                endX = (size.width - insetX).coerceAtLeast(insetX + 1f)
            ),
            start = Offset(insetX, 1.dp.toPx()),
            end = Offset((size.width - insetX).coerceAtLeast(insetX + 1f), 1.dp.toPx()),
            strokeWidth = 1.4.dp.toPx()
        )
        // 底部物理厚度暗边
        val lipPx = 2.4.dp.toPx()
        drawRoundRect(
            brush = Brush.verticalGradient(
                colors = listOf(Color.Transparent, Color.Transparent, bottomColor),
                startY = (size.height - lipPx * 2.2f).coerceAtLeast(0f),
                endY = size.height
            ),
            cornerRadius = CornerRadius(r, r),
            style = Stroke(width = lipPx)
        )
    }
}

/**
 * 手机端超拟物 3D 方圆微距图标（Apple Squircle 透明 WebP + 柔和底层环境投影，零生硬裁切）
 */
@Composable
fun Pixel3DPopOutIcon(
    assetFile: String,
    size: Dp,
    modifier: Modifier = Modifier,
    offsetX: Dp = 0.dp,
    offsetY: Dp = 0.dp,
    animateFloatHover: Boolean = false
) {
    val bmp = rememberPixel3DAsset(assetFile) ?: return
    Box(
        modifier = modifier
            .offset(x = offsetX, y = offsetY)
            .size(size),
        contentAlignment = Alignment.Center
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawOval(
                brush = Brush.radialGradient(
                    colors = listOf(Color(0x36121C38), Color.Transparent),
                    center = Offset(this.size.width * 0.5f, this.size.height * 0.88f),
                    radius = this.size.width * 0.44f
                ),
                topLeft = Offset(this.size.width * 0.08f, this.size.height * 0.74f),
                size = Size(this.size.width * 0.84f, this.size.height * 0.24f)
            )
        }
        Image(
            bitmap = bmp,
            contentDescription = null,
            contentScale = ContentScale.Fit,
            modifier = Modifier.fillMaxSize()
        )
    }
}

fun glyphToPixel3DAsset(glyph: JiyueGlyph): String? = when (glyph) {
    JiyueGlyph.VIRTUAL_SCREEN -> "icon-3d-split.webp"
    JiyueGlyph.MIRROR_CAST -> "icon-3d-cast.webp"
    JiyueGlyph.CAR -> "icon-3d-carlink.webp"
    JiyueGlyph.MEDIA -> "icon-3d-cinema.webp"
    JiyueGlyph.QUALITY -> "icon-3d-quality.webp"
    JiyueGlyph.SPEAKER -> "icon-3d-speaker.webp"
    JiyueGlyph.MOON -> "icon-3d-screenoff.webp"
    JiyueGlyph.PORTAL -> "icon-3d-frame.webp"
    else -> null
}
