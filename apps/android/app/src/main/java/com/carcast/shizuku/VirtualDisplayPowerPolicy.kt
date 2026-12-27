package com.carcast.shizuku

/**
 * 独立虚拟副屏（VirtualDisplay）权限标志组合与锁屏电源组隔离策略（纯 Kotlin，支持 JVM 单测）。
 *
 * 背景：
 * 1. Android 13–17（含 OPPO ColorOS）需声明 TRUSTED + OWN_DISPLAY_GROUP + ALWAYS_UNLOCKED +
 *    TOUCH_FEEDBACK_DISABLED + OWN_FOCUS + DEVICE_DISPLAY_GROUP，才能脱离手机默认 DisplayGroup 0。
 * 2. 即便拥有独立 DisplayGroup，按下手机物理电源键时 PowerManagerService.goToSleepInternal()
 *    仍会遍历所有 PowerGroup 使其进入 STATE_OFF，导致副屏黑屏；此时必须仅对虚拟副屏的 displayId
 *    定向唤醒（绝不唤醒 Display 0 手机主屏）。
 */
object VirtualDisplayPowerPolicy {
    const val FLAG_PUBLIC = 1 shl 0
    const val FLAG_PRESENTATION = 1 shl 1
    const val FLAG_OWN_CONTENT_ONLY = 1 shl 3
    const val FLAG_SUPPORTS_TOUCH = 1 shl 6
    const val FLAG_ROTATES_WITH_CONTENT = 1 shl 7
    const val FLAG_DESTROY_CONTENT_ON_REMOVAL = 1 shl 8
    const val FLAG_TRUSTED = 1 shl 10
    const val FLAG_OWN_DISPLAY_GROUP = 1 shl 11
    const val FLAG_ALWAYS_UNLOCKED = 1 shl 12
    const val FLAG_TOUCH_FEEDBACK_DISABLED = 1 shl 13
    const val FLAG_OWN_FOCUS = 1 shl 14
    const val FLAG_DEVICE_DISPLAY_GROUP = 1 shl 15

    // android.view.Display.* 实际运行时标志位
    const val DISPLAY_FLAG_TRUSTED = 1 shl 7
    const val DISPLAY_FLAG_OWN_DISPLAY_GROUP = 1 shl 8
    const val DISPLAY_FLAG_ALWAYS_UNLOCKED = 1 shl 9

    const val DISPLAY_STATE_ON = 2

    data class Capabilities(
        val requestedFlags: Int,
        val actualDisplayFlags: Int,
        val displayGroupId: Int,
        val displayState: Int
    ) {
        val ownGroupGranted: Boolean
            get() = displayGroupId > 0 ||
                (actualDisplayFlags and DISPLAY_FLAG_OWN_DISPLAY_GROUP) != 0 ||
                (displayGroupId < 0 && (requestedFlags and FLAG_OWN_DISPLAY_GROUP) != 0)

        val alwaysUnlockedGranted: Boolean
            get() = (actualDisplayFlags and DISPLAY_FLAG_ALWAYS_UNLOCKED) != 0 ||
                (actualDisplayFlags == 0 && (requestedFlags and FLAG_ALWAYS_UNLOCKED) != 0)

        /**
         * 仅当副屏确切拥有独立 DisplayGroup（不与 Display 0 共享组 0）时，才允许在手机锁屏后定向唤醒副屏。
         */
        val canSafelyWakeIndependently: Boolean
            get() = displayGroupId > 0 || (displayGroupId < 0 && ownGroupGranted)

        fun formatSummary(): String =
            "reqFlags=$requestedFlags actualFlags=$actualDisplayFlags groupId=$displayGroupId " +
                "state=$displayState ownGroup=$ownGroupGranted alwaysUnlocked=$alwaysUnlockedGranted"
    }

    /**
     * 按 Android API 版本构建从最高隔离度到基础兼容的 VirtualDisplay flags 降级阶梯。
     */
    fun buildFlagCandidates(sdkInt: Int): IntArray {
        val basePublic = FLAG_PUBLIC or FLAG_PRESENTATION or FLAG_OWN_CONTENT_ONLY or
            FLAG_SUPPORTS_TOUCH or FLAG_ROTATES_WITH_CONTENT or FLAG_DESTROY_CONTENT_ON_REMOVAL
        val baseTrusted = basePublic or FLAG_TRUSTED
        val list = ArrayList<Int>(10)

        if (sdkInt >= 34) {
            list += baseTrusted or FLAG_OWN_DISPLAY_GROUP or FLAG_ALWAYS_UNLOCKED or
                FLAG_TOUCH_FEEDBACK_DISABLED or FLAG_OWN_FOCUS or FLAG_DEVICE_DISPLAY_GROUP
        }
        if (sdkInt >= 33) {
            list += baseTrusted or FLAG_OWN_DISPLAY_GROUP or FLAG_ALWAYS_UNLOCKED or
                FLAG_TOUCH_FEEDBACK_DISABLED or FLAG_OWN_FOCUS
            list += baseTrusted or FLAG_OWN_DISPLAY_GROUP or FLAG_ALWAYS_UNLOCKED or FLAG_OWN_FOCUS
            list += baseTrusted or FLAG_OWN_DISPLAY_GROUP or FLAG_ALWAYS_UNLOCKED
        }
        list += baseTrusted or FLAG_OWN_DISPLAY_GROUP or FLAG_OWN_FOCUS
        list += baseTrusted or FLAG_OWN_DISPLAY_GROUP
        list += baseTrusted
        list += basePublic
        list += FLAG_PUBLIC or FLAG_OWN_CONTENT_ONLY or FLAG_SUPPORTS_TOUCH
        list += FLAG_PUBLIC or FLAG_PRESENTATION
        return list.distinct().toIntArray()
    }

    /**
     * 判断当前是否需要触发“独立副屏定向唤醒”：
     * - 副屏必须有效且处于独立 DisplayGroup（避免误点亮手机物理主屏 Display 0）
     * - 副屏当前处于非 STATE_ON 或非交互态
     */
    fun shouldWakeIsolatedDisplay(
        displayId: Int,
        capabilities: Capabilities?,
        displayState: Int,
        isInteractive: Boolean?
    ): Boolean {
        if (displayId <= 0) return false
        val caps = capabilities ?: return false
        if (!caps.canSafelyWakeIndependently) return false
        val stateSleeping = displayState != DISPLAY_STATE_ON
        val interactiveSleeping = isInteractive == false
        return stateSleeping || interactiveSleeping
    }

    /**
     * 从 capabilities 字符串解析是否具备独立锁屏隔离能力（供 App 进程零反射判断）。
     */
    fun isLockIsolatedFromSummary(summary: String): Boolean {
        if (summary.isBlank()) return true
        val groupMatch = Regex("""groupId=(-?\d+)""").find(summary)
        val groupId = groupMatch?.groupValues?.getOrNull(1)?.toIntOrNull()
        if (groupId != null && groupId == 0) return false
        if (summary.contains("ownGroup=false")) return false
        return true
    }

    /**
     * 锁屏后分阶段唤醒延迟（毫秒）：覆盖 PhoneWindowManager 异步完成 goToSleepInternal 的 100~900ms 窗口。
     */
    val SCREEN_OFF_RECOVERY_DELAYS_MS: LongArray = longArrayOf(120L, 420L, 900L)
}
