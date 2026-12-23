package com.carcast.carlink

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class OpusRtpPacketizerTest {

    @Test
    fun parsesRedAcceptanceFromAnswerSdp() {
        val withRed = """
            v=0
            m=audio 9 UDP/TLS/RTP/SAVPF 112 111
            a=rtpmap:112 red/48000/2
            a=rtpmap:111 opus/48000/2
        """.trimIndent()
        val withoutRed = """
            v=0
            m=audio 9 UDP/TLS/RTP/SAVPF 111
            a=rtpmap:111 opus/48000/2
        """.trimIndent()
        assertTrue(OpusRtpPacketizer.acceptsRed(withRed))
        assertFalse(OpusRtpPacketizer.acceptsRed(withoutRed))
    }

    @Test
    fun emitsPlainOpusFirstThenRfc2198RedPayloadWithPreviousFrame() {
        val sent = mutableListOf<ByteArray>()
        val opus = OpusRtpPacketizer(ssrc = 0x55AA1234, initialSequence = 10) { sent.add(it) }
        opus.setRedundancy(true)

        val f1 = byteArrayOf(0x01, 0x02, 0x03, 0x04)
        val f2 = byteArrayOf(0x11, 0x12, 0x13, 0x14, 0x15)
        opus.sendFrame(f1, 0L)
        opus.sendFrame(f2, 960L)

        assertEquals(2, sent.size)
        // First packet: plain Opus PT=111 with marker bit set (0x80 | 111)
        assertEquals(0x80 or 111, sent[0][1].toInt() and 0xFF)
        assertArrayEquals(f1, sent[0].copyOfRange(12, sent[0].size))

        // Second packet: RFC 2198 RED PT=112, 5-byte RED header + f1 + f2
        val p2 = sent[1]
        assertEquals(112, p2[1].toInt() and 0x7F)
        assertEquals(0x80 or 111, p2[12].toInt() and 0xFF) // F=1 | PT=111
        val tsOffset = ((p2[13].toInt() and 0xFF) shl 6) or ((p2[14].toInt() and 0xFC) ushr 2)
        val prevLen = ((p2[14].toInt() and 0x03) shl 8) or (p2[15].toInt() and 0xFF)
        assertEquals(960, tsOffset)
        assertEquals(f1.size, prevLen)
        assertEquals(111, p2[16].toInt() and 0xFF) // F=0 | PT=111
        assertArrayEquals(f1, p2.copyOfRange(17, 17 + f1.size))
        assertArrayEquals(f2, p2.copyOfRange(17 + f1.size, p2.size))
    }
}
