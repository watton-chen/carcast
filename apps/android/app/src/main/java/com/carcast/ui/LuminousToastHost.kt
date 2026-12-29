package com.carcast.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.spring
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay

enum class LuminousToastTone {
    INFO,
    SUCCESS,
    WARN
}

@Stable
class LuminousToastController {
    var message by mutableStateOf("")
        private set
    var tone by mutableStateOf(LuminousToastTone.INFO)
        private set
    var visible by mutableStateOf(false)
        private set
    var seq by mutableLongStateOf(0L)
        private set

    fun show(text: String, tone: LuminousToastTone = LuminousToastTone.INFO) {
        val clean = text.trim()
        if (clean.isEmpty()) return
        this.message = clean
        this.tone = tone
        this.visible = true
        this.seq += 1L
    }

    fun dismiss() {
        visible = false
    }
}

val LocalLuminousToaster = staticCompositionLocalOf<LuminousToastController> {
    error("LocalLuminousToaster not provided")
}

@Composable
fun rememberLuminousToastController(): LuminousToastController = remember { LuminousToastController() }

/**
 * 极越光场液态玻璃顶部浮岛轻提示：
 * 替代排队延迟的 Android 系统灰框 Toast，新消息瞬时抢占刷新、弹性滑入、轻点即收起。
 */
@Composable
fun LuminousToastOverlay(
    controller: LuminousToastController,
    modifier: Modifier = Modifier
) {
    val palette = LocalLuminousPalette.current

    LaunchedEffect(controller.seq, controller.visible) {
        if (!controller.visible) return@LaunchedEffect
        val durationMs = if (controller.message.length > 24) 3200L else 2300L
        delay(durationMs)
        controller.dismiss()
    }

    val dotColor = when (controller.tone) {
        LuminousToastTone.SUCCESS -> JiyueColors.Emerald
        LuminousToastTone.WARN -> Color(0xFFF59E0B)
        LuminousToastTone.INFO -> JiyueColors.PurpleLight
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(horizontal = 16.dp, vertical = 10.dp),
        contentAlignment = Alignment.TopCenter
    ) {
        AnimatedVisibility(
            visible = controller.visible,
            enter = slideInVertically(
                initialOffsetY = { -it - 24 },
                animationSpec = spring(dampingRatio = 0.78f, stiffness = 460f)
            ) + fadeIn(),
            exit = slideOutVertically(
                targetOffsetY = { -it - 18 }
            ) + fadeOut()
        ) {
            Surface(
                modifier = Modifier
                    .widthIn(max = 460.dp)
                    .clickable { controller.dismiss() },
                shape = RoundedCornerShape(999.dp),
                color = if (palette.isDark) Color(0xF2151828) else Color(0xFAFFFFFF),
                shadowElevation = if (palette.isDark) 8.dp else 10.dp,
                border = BorderStroke(
                    width = 0.9.dp,
                    color = dotColor.copy(alpha = if (palette.isDark) 0.45f else 0.32f)
                )
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(9.dp)
                ) {
                    Box(
                        modifier = Modifier
                            .size(8.dp)
                            .clip(CircleShape)
                            .background(dotColor)
                    )
                    Text(
                        text = controller.message,
                        fontSize = 13.sp,
                        fontWeight = FontWeight.Medium,
                        color = palette.textPrimary,
                        maxLines = 2,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
        }
    }
}
