package com.carcast.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LogBookAndViewportTest {
    @Test
    fun redactsSensitivePinAndTokenValues() {
        LogBook.clear()
        LogBook.i("AUTH", "GET /ws?pin=654321 header X-CarCast-Pin: 999888 token=abc123")
        val text = LogBook.snapshotText("JY Cast Diag")
        assertFalse(text.contains("654321"))
        assertFalse(text.contains("999888"))
        assertFalse(text.contains("abc123"))
        assertTrue(text.contains("[REDACTED]"))
    }

    @Test
    fun computesZeroBlackBar16AlignedSizeFor2032x960CarScreen() {
        val (w, h) = ViewportScaler.computeAdaptiveVirtualSize(2032, 960)
        assertEquals(0, w % 16)
        assertEquals(0, h % 16)
        assertTrue("Expected pixel budget <= 1.95M, got ${w * h}", w * h <= 1_950_000)
        val origRatio = 2032.0 / 960.0
        val outRatio = w.toDouble() / h.toDouble()
        assertTrue("Aspect ratio mismatch: $origRatio vs $outRatio", kotlin.math.abs(origRatio - outRatio) < 0.04)
    }
}
