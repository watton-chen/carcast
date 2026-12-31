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
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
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
 * 极克制微像素点阵磁贴肌理（10dp 精致 1px 点阵，彻底替代粗重黑框，呈现 Teenage Engineering / Braun 级工业质感）
 */
fun Modifier.pixelTileShadow(
    isPixel3d: Boolean,
    isNight: Boolean,
    cornerRadius: Dp = 22.dp,
    offsetDp: Dp = 0.dp
): Modifier {
    if (!isPixel3d) return this
    return this.drawBehind {
        val step = 11.dp.toPx()
        val dotRadius = 0.75.dp.toPx()
        val dotColor = if (isNight) Color(0x14D2E0FF) else Color(0x121C2C56)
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
    JiyueGlyph.SPEAKER -> "icon-3d-hifi.webp"
    JiyueGlyph.PORTAL -> "icon-3d-clock.webp"
    JiyueGlyph.QUALITY -> "icon-3d-compass.webp"
    JiyueGlyph.MOON -> "icon-3d-clock.webp"
    else -> null
}
