package com.carcast.carlink

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class RtpPacerTest {

    @Test
    fun pacesBurstAndBoundsMemoryOnOverflow() {
        val sent = mutableListOf<ByteArray>()
        val pacer = RtpPacer(
            sink = { sent.add(it) },
            maxQueuedBytes = 4096,
            targetBytesPerSec = 1_000_000L,
        )
        repeat(6) { idx ->
            pacer.offer(ByteArray(1000) { idx.toByte() })
        }
        // 6000B offered into 4096B queue -> at least 2 oldest packets evicted
        assertTrue(pacer.droppedPackets >= 2L)
        assertEquals(4, pacer.queuedPacketCount())

        var now = 1_000_000_000L
        var totalDrained = 0
        repeat(10) {
            totalDrained += pacer.drain(now, maxBurst = 2)
            now += 5_000_000L
        }
        assertEquals(4, totalDrained)
        assertTrue(pacer.isEmpty())
    }
}
