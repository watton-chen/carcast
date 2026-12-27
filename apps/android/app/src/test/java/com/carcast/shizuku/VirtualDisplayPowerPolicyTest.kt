package com.carcast.shizuku

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class VirtualDisplayPowerPolicyTest {

    @Test
    fun buildFlagCandidates_android14Plus_prioritizesFullDeviceGroupIsolation() {
        val candidates = VirtualDisplayPowerPolicy.buildFlagCandidates(35)
        assertTrue(candidates.size >= 6)

        val top = candidates.first()
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_TRUSTED) != 0)
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_OWN_DISPLAY_GROUP) != 0)
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_ALWAYS_UNLOCKED) != 0)
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_TOUCH_FEEDBACK_DISABLED) != 0)
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_OWN_FOCUS) != 0)
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_DEVICE_DISPLAY_GROUP) != 0)

        // 末尾保留基础兜底，确保所有 OEM ROM 均可创建副屏
        val fallback = candidates.last()
        assertEquals(
            VirtualDisplayPowerPolicy.FLAG_PUBLIC or VirtualDisplayPowerPolicy.FLAG_PRESENTATION,
            fallback
        )
        // 无重复项
        assertEquals(candidates.size, candidates.toSet().size)
    }

    @Test
    fun buildFlagCandidates_android13_omitsDeviceDisplayGroup() {
        val candidates = VirtualDisplayPowerPolicy.buildFlagCandidates(33)
        val top = candidates.first()
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_OWN_DISPLAY_GROUP) != 0)
        assertTrue((top and VirtualDisplayPowerPolicy.FLAG_ALWAYS_UNLOCKED) != 0)
        assertEquals(0, top and VirtualDisplayPowerPolicy.FLAG_DEVICE_DISPLAY_GROUP)
    }

    @Test
    fun shouldWakeIsolatedDisplay_wakesOnlyWhenIsolatedAndSleeping() {
        val isolatedCaps = VirtualDisplayPowerPolicy.Capabilities(
            requestedFlags = VirtualDisplayPowerPolicy.FLAG_OWN_DISPLAY_GROUP or
                VirtualDisplayPowerPolicy.FLAG_ALWAYS_UNLOCKED,
            actualDisplayFlags = VirtualDisplayPowerPolicy.DISPLAY_FLAG_OWN_DISPLAY_GROUP or
                VirtualDisplayPowerPolicy.DISPLAY_FLAG_ALWAYS_UNLOCKED,
            displayGroupId = 2,
            displayState = VirtualDisplayPowerPolicy.DISPLAY_STATE_ON
        )
        assertTrue(isolatedCaps.canSafelyWakeIndependently)
        // STATE_ON + interactive=true 无需重复唤醒
        assertFalse(
            VirtualDisplayPowerPolicy.shouldWakeIsolatedDisplay(
                displayId = 5,
                capabilities = isolatedCaps,
                displayState = VirtualDisplayPowerPolicy.DISPLAY_STATE_ON,
                isInteractive = true
            )
        )
        // 物理电源键导致副屏进入 STATE_OFF -> 必须定向唤醒
        assertTrue(
            VirtualDisplayPowerPolicy.shouldWakeIsolatedDisplay(
                displayId = 5,
                capabilities = isolatedCaps,
                displayState = 1, // Display.STATE_OFF
                isInteractive = false
            )
        )
        // 即使 displayState 暂未刷成 OFF，只要 PowerManager 报告非交互态也应唤醒
        assertTrue(
            VirtualDisplayPowerPolicy.shouldWakeIsolatedDisplay(
                displayId = 5,
                capabilities = isolatedCaps,
                displayState = VirtualDisplayPowerPolicy.DISPLAY_STATE_ON,
                isInteractive = false
            )
        )
    }

    @Test
    fun shouldWakeIsolatedDisplay_neverWakesWhenCoupledToDefaultGroupZero() {
        val coupledCaps = VirtualDisplayPowerPolicy.Capabilities(
            requestedFlags = VirtualDisplayPowerPolicy.FLAG_PUBLIC or
                VirtualDisplayPowerPolicy.FLAG_PRESENTATION,
            actualDisplayFlags = 0,
            displayGroupId = 0,
            displayState = 1
        )
        assertFalse(coupledCaps.ownGroupGranted)
        assertFalse(coupledCaps.canSafelyWakeIndependently)
        assertFalse(
            VirtualDisplayPowerPolicy.shouldWakeIsolatedDisplay(
                displayId = 5,
                capabilities = coupledCaps,
                displayState = 1,
                isInteractive = false
            )
        )
    }

    @Test
    fun isLockIsolatedFromSummary_parsesGroupAndFlagsAccurately() {
        assertTrue(
            VirtualDisplayPowerPolicy.isLockIsolatedFromSummary(
                "reqFlags=65535 actualFlags=896 groupId=3 state=2 ownGroup=true alwaysUnlocked=true"
            )
        )
        assertFalse(
            VirtualDisplayPowerPolicy.isLockIsolatedFromSummary(
                "reqFlags=459 actualFlags=0 groupId=0 state=2 ownGroup=false alwaysUnlocked=false"
            )
        )
        assertFalse(
            VirtualDisplayPowerPolicy.isLockIsolatedFromSummary(
                "reqFlags=65535 actualFlags=0 groupId=0 state=2 ownGroup=true alwaysUnlocked=true"
            )
        )
    }
}
