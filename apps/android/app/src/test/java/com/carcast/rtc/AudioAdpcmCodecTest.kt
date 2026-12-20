package com.carcast.rtc

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.sin
import kotlin.math.sqrt

class AudioAdpcmCodecTest {
    @Test
    fun compressesAndRestores20msStereoFrame() {
        val frames = 960 // 20ms @ 48kHz
        val pcm = ByteArray(frames * 4)
        for (i in 0 until frames) {
            val l = (sin(2.0 * PI * 440.0 * i / 48000.0) * 18000.0).toInt()
            val r = (sin(2.0 * PI * 660.0 * i / 48000.0) * 14000.0).toInt()
            pcm[i * 4] = (l and 0xFF).toByte()
            pcm[i * 4 + 1] = ((l ushr 8) and 0xFF).toByte()
            pcm[i * 4 + 2] = (r and 0xFF).toByte()
            pcm[i * 4 + 3] = ((r ushr 8) and 0xFF).toByte()
        }

        val encoded = AudioAdpcmCodec.encodeStereoInt16Le(pcm)
        assertTrue(AudioAdpcmCodec.isAdpcmPacket(encoded))
        assertEquals(AudioAdpcmCodec.HEADER_BYTES + frames - 1, encoded.size)
        assertTrue("Expected >73% bandwidth savings", encoded.size < pcm.size * 0.27)

        val decoded = AudioAdpcmCodec.decodeToStereoInt16Le(encoded)
        assertNotNull(decoded)
        assertEquals(pcm.size, decoded!!.size)

        var sqErr = 0.0
        for (i in 0 until frames * 2) {
            val orig = ((pcm[i * 2 + 1].toInt() shl 8) or (pcm[i * 2].toInt() and 0xFF)) / 32768.0
            val rec = ((decoded[i * 2 + 1].toInt() shl 8) or (decoded[i * 2].toInt() and 0xFF)) / 32768.0
            val d = orig - rec
            sqErr += d * d
        }
        val rms = sqrt(sqErr / (frames * 2))
        assertTrue("RMS quantization error too high: $rms", rms < 0.015)
    }

    @Test
    fun rejectsRawPcmMagic() {
        assertFalse(AudioAdpcmCodec.isAdpcmPacket(ByteArray(3840)))
    }
}
