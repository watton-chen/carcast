package com.carcast.carlink

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream

class H264RtpPacketizerTest {

    @Test
    fun idrPrependsSpsPpsAndFragmentsLargeNalUnderMtu() {
        val sent = mutableListOf<ByteArray>()
        var pliCount = 0
        val packetizer = H264RtpPacketizer(
            ssrc = 0x12345678,
            initialSequence = 100,
            sink = object : H264RtpPacketizer.Sink {
                override fun send(packet: ByteArray) {
                    sent.add(packet)
                }

                override fun onPliRequested() {
                    pliCount++
                }
            },
        )

        val sps = byteArrayOf(0x67, 0x42, 0xE0.toByte(), 0x1F, 0x01, 0x02)
        val pps = byteArrayOf(0x68, 0xCE.toByte(), 0x3C, 0x80.toByte())
        val bigIdr = ByteArray(3000) { idx -> if (idx == 0) 0x65.toByte() else (idx and 0xFF).toByte() }

        packetizer.sendAccessUnit(
            nals = listOf(bigIdr),
            sps = sps,
            pps = pps,
            isKeyFrame = true,
            rtpTimestamp90k = 90000L,
        )

        // Expect SPS(1) + PPS(1) + 3 FU-A fragments = 5 packets
        assertEquals(5, sent.size)
        for (pkt in sent) {
            assertTrue("RTP packet must stay <= 1200B, got ${pkt.size}", pkt.size <= 1200)
        }
        // First two are SPS & PPS with M=0
        assertEquals(0x67.toByte(), sent[0][12])
        assertEquals(0, sent[0][1].toInt() and 0x80)
        assertEquals(0x68.toByte(), sent[1][12])
        assertEquals(0, sent[1][1].toInt() and 0x80)

        // Last packet has marker bit M=1 and FU-A End bit set
        val last = sent.last()
        assertEquals(0x80, last[1].toInt() and 0x80)
        assertEquals(28, last[12].toInt() and 0x1F)
        assertEquals(0x40, last[13].toInt() and 0x40)

        // Reassemble FU-A fragments and verify exact payload match with bigIdr
        val reassembled = ByteArrayOutputStream()
        val fNri = sent[2][12].toInt() and 0xE0
        val nalType = sent[2][13].toInt() and 0x1F
        reassembled.write(fNri or nalType)
        for (i in 2 until sent.size) {
            reassembled.write(sent[i], 14, sent[i].size - 14)
        }
        assertArrayEquals(bigIdr, reassembled.toByteArray())

        // Test RTCP Generic NACK (PT=205, FMT=1) for seq=102 + BLP bit 0 (seq=103)
        val beforeCount = sent.size
        val nack = ByteArray(16)
        nack[0] = (0x80 or 1).toByte()
        nack[1] = 205.toByte()
        H264RtpPacketizer.put16(nack, 2, 3)
        H264RtpPacketizer.put32(nack, 4, 0x11111111L)
        H264RtpPacketizer.put32(nack, 8, 0x12345678L)
        H264RtpPacketizer.put16(nack, 12, 102)
        H264RtpPacketizer.put16(nack, 14, 0x0001)
        packetizer.handleRtcpFeedback(nack)
        assertEquals(beforeCount + 2, sent.size)
        assertEquals(2L, packetizer.nackRetransmits)

        // Test RTCP PLI (PT=206, FMT=1)
        val pli = ByteArray(12)
        pli[0] = (0x80 or 1).toByte()
        pli[1] = 206.toByte()
        H264RtpPacketizer.put16(pli, 2, 2)
        packetizer.handleRtcpFeedback(pli)
        assertEquals(1, pliCount)
    }
}
