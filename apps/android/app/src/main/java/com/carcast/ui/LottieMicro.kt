package com.carcast.ui

import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.airbnb.lottie.compose.LottieAnimation
import com.airbnb.lottie.compose.LottieCompositionSpec
import com.airbnb.lottie.compose.LottieConstants
import com.airbnb.lottie.compose.animateLottieCompositionAsState
import com.airbnb.lottie.compose.rememberLottieComposition

/**
 * 与车机 Web 端共享 4 套极越光场 JSON 的轻量 Lottie 微动效组件。
 * 严格遵循 LTPO OLED 1Hz 静态护屏策略：待机或纯黑 AMOLED 模式下自动定格，零 60fps 空转。
 */
@Composable
fun JiyueLottieMicro(
    assetName: String,
    active: Boolean,
    modifier: Modifier = Modifier,
    size: Dp = 20.dp,
    speed: Float = 1f
) {
    val palette = LocalLuminousPalette.current
    val shouldPlay = active && !palette.isAmoled
    val composition by rememberLottieComposition(LottieCompositionSpec.Asset("lottie/$assetName"))
    val progress by animateLottieCompositionAsState(
        composition = composition,
        isPlaying = shouldPlay,
        iterations = LottieConstants.IterateForever,
        speed = speed,
        restartOnPlay = false
    )
    LottieAnimation(
        composition = composition,
        progress = { if (shouldPlay) progress else 0.32f },
        modifier = modifier.size(size)
    )
}
