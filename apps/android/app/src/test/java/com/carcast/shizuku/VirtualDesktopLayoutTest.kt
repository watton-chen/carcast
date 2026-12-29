package com.carcast.shizuku

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class VirtualDesktopLayoutTest {

    @Test
    fun computeSplitBounds_respectsRatiosAndGutterWithoutOverlap() {
        val b60 = VirtualDesktopLayout.computeSplitBounds(1920, 960, "60_40", gutterPx = 8)
        assertEquals(0, b60.left.left)
        assertEquals(960, b60.left.bottom)
        assertEquals(1920, b60.right.right)
        assertTrue(b60.left.right < b60.right.left)
        assertEquals(8, b60.right.left - b60.left.right)
        assertTrue(b60.left.width > b60.right.width)

        val b50 = VirtualDesktopLayout.computeSplitBounds(1600, 800, "5:5", gutterPx = 8)
        assertEquals(b50.left.width, b50.right.width)

        val b70 = VirtualDesktopLayout.computeSplitBounds(2000, 960, "70_30", gutterPx = 8)
        assertTrue(b70.left.width > b70.right.width * 2 - 40)
    }

    @Test
    fun parseDumpsysRunningTasks_extractsMainAndVirtualTasksAcrossOems() {
        val sample = """
            ACTIVITY MANAGER ACTIVITIES (dumpsys activity activities)
            Display #0 (activities from top to bottom):
              * Task{a1b2c3 #42 type=standard A=10245:com.tencent.mm U=0 visible=true mode=fullscreen}
                mBounds=Rect(0, 0 - 1080, 2400)
                realActivity=com.tencent.mm/.ui.LauncherUI
              * Task{d4e5f6 #12 type=home A=10001:com.oppo.launcher U=0}
                realActivity=com.oppo.launcher/.Launcher
              * Task{778899 #55 type=standard A=10301:com.carcast.android U=0}
                realActivity=com.carcast.android/.MainActivity

            Display #4 (activities from top to bottom):
              * Task{112233 #88 type=standard A=10210:com.autonavi.amapauto U=0 visible=true mode=freeform}
                mBounds=Rect(0, 0 - 1148, 960)
                realActivity=com.autonavi.amapauto/.MainMapActivity
              * Task{445566 #91 type=standard A=10220:com.luna.music.car U=0 visible=true mode=freeform}
                mBounds=Rect(1156, 0 - 1920, 960)
                realActivity=com.luna.music.car/.MainActivity
        """.trimIndent()

        val parsed = VirtualDesktopLayout.parseDumpsysRunningTasks(sample)
        assertEquals(3, parsed.size)

        val wx = parsed.firstOrNull { it.packageName == "com.tencent.mm" }
        assertNotNull(wx)
        assertEquals(0, wx!!.displayId)
        assertEquals(42, wx.taskId)
        assertEquals(VirtualDesktopLayout.WINDOWING_MODE_FULLSCREEN, wx.windowingMode)

        val amap = parsed.firstOrNull { it.packageName == "com.autonavi.amapauto" }
        assertNotNull(amap)
        assertEquals(4, amap!!.displayId)
        assertEquals(88, amap.taskId)
        assertEquals(VirtualDesktopLayout.WINDOWING_MODE_FREEFORM, amap.windowingMode)
        assertEquals(1148, amap.bounds?.right)

        // 系统桌面和 JY Cast 自身被自动过滤
        assertFalse(parsed.any { it.packageName == "com.oppo.launcher" })
        assertFalse(parsed.any { it.packageName == "com.carcast.android" })
    }

    @Test
    fun encodeAndDecodeRoundTripPreservesAllFields() {
        val entries = listOf(
            VirtualDesktopLayout.RunningTaskEntry(0, 42, "com.tencent.mm", 1, null),
            VirtualDesktopLayout.RunningTaskEntry(4, 88, "com.autonavi.amapauto", 5, VirtualDesktopLayout.Bounds(0, 0, 1148, 960))
        )
        val encoded = VirtualDesktopLayout.encodeTaskEntries(entries)
        val decoded = VirtualDesktopLayout.decodeTaskEntries(encoded)
        assertEquals(entries, decoded)
    }
}
