package com.carcast.util

import kotlin.math.sqrt

/**
 * 车机真实视口自适应分辨率计算器：
 * 根据车机浏览器上报的物理宽高（如 2032×960），在 60fps 硬编像素预算内
 * 按 1:1 长宽比对齐 16 像素倍数，让虚拟副屏点对点铺满车机零黑边。
 */
object ViewportScaler {
    fun align16(value: Int, minVal: Int = 320): Int {
        val aligned = ((value + 8) / 16) * 16
        return aligned.coerceAtLeast(minVal)
    }

    fun computeAdaptiveVirtualSize(
        clientWidth: Int,
        clientHeight: Int,
        maxPixels: Int = 1_850_000,
        maxLongEdge: Int = 2032
    ): Pair<Int, Int> {
        val rawW = clientWidth.coerceAtLeast(640)
        val rawH = clientHeight.coerceAtLeast(360)
        // 车机副屏始终采用横屏长宽比
        val landW = maxOf(rawW, rawH).toDouble()
        val landH = minOf(rawW, rawH).toDouble()

        val scaleEdge = if (landW > maxLongEdge) maxLongEdge / landW else 1.0
        val pixels = landW * landH
        val scalePixels = if (pixels > maxPixels) sqrt(maxPixels / pixels) else 1.0
        val scale = minOf(1.0, scaleEdge, scalePixels)

        val outW = align16((landW * scale).toInt(), minVal = 640).coerceAtMost(2048)
        val outH = align16((landH * scale).toInt(), minVal = 360).coerceAtMost(1152)
        return outW to outH
    }
}
