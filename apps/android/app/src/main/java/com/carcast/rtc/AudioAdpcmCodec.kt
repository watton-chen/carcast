package com.carcast.rtc

/**
 * 立体声 IMA-ADPCM 4:1 低延迟音频编解码器（线协议 "JYA1"）：
 * - [0..3]  ASCII 'J','Y','A','1'
 * - [4..5]  int16 LE 左声道首采样 / 初始预测值
 * - [6]     uint8 左声道步长索引 (0..88)
 * - [7]     uint8 保留 (0)
 * - [8..9]  int16 LE 右声道首采样 / 初始预测值
 * - [10]    uint8 右声道步长索引 (0..88)
 * - [11]    uint8 保留 (0)
 * - [12..]  每 1 字节存 1 组立体声差分（低 4 位左声道，高 4 位右声道）
 *
 * 将 48kHz 立体声 20ms 帧从 3840 B (1.54 Mbps) 压缩至 971 B (~388 kbps)，
 * 节省 75% 局域网带宽，且每帧独立自包含，丢包不累积爆音。
 */
object AudioAdpcmCodec {
    private const val MAGIC_0: Byte = 0x4A // 'J'
    private const val MAGIC_1: Byte = 0x59 // 'Y'
    private const val MAGIC_2: Byte = 0x41 // 'A'
    private const val MAGIC_3: Byte = 0x31 // '1'
    const val HEADER_BYTES = 12

    private val INDEX_TABLE = intArrayOf(
        -1, -1, -1, -1, 2, 4, 6, 8,
        -1, -1, -1, -1, 2, 4, 6, 8
    )

    private val STEP_TABLE = intArrayOf(
        7, 8, 9, 10, 11, 12, 13, 14, 16, 17,
        19, 21, 23, 25, 28, 31, 34, 37, 41, 45,
        50, 55, 60, 66, 73, 80, 88, 97, 107, 118,
        130, 143, 157, 173, 190, 209, 230, 253, 279, 307,
        337, 371, 408, 449, 494, 544, 598, 658, 724, 796,
        876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066,
        2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358,
        5894, 6484, 7132, 7845, 8630, 9493, 10442, 11487, 12635, 13899,
        15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767
    )

    private fun clampInt16(v: Int): Int = when {
        v > 32767 -> 32767
        v < -32768 -> -32768
        else -> v
    }

    private fun clampIndex(v: Int): Int = when {
        v < 0 -> 0
        v > 88 -> 88
        else -> v
    }

    private fun readInt16Le(buf: ByteArray, offset: Int): Int {
        val lo = buf[offset].toInt() and 0xFF
        val hi = buf[offset + 1].toInt()
        return (hi shl 8) or lo
    }

    private fun writeInt16Le(buf: ByteArray, offset: Int, value: Int) {
        buf[offset] = (value and 0xFF).toByte()
        buf[offset + 1] = ((value ushr 8) and 0xFF).toByte()
    }

    fun isAdpcmPacket(buf: ByteArray): Boolean {
        return buf.size >= HEADER_BYTES &&
            buf[0] == MAGIC_0 &&
            buf[1] == MAGIC_1 &&
            buf[2] == MAGIC_2 &&
            buf[3] == MAGIC_3
    }

    fun encodeStereoInt16Le(pcmBytes: ByteArray, length: Int = pcmBytes.size): ByteArray {
        val frameCount = length / 4
        if (frameCount <= 0) return ByteArray(0)

        val out = ByteArray(HEADER_BYTES + (frameCount - 1))
        var predL = readInt16Le(pcmBytes, 0)
        var idxL = 0
        var predR = readInt16Le(pcmBytes, 2)
        var idxR = 0

        out[0] = MAGIC_0
        out[1] = MAGIC_1
        out[2] = MAGIC_2
        out[3] = MAGIC_3
        writeInt16Le(out, 4, predL)
        out[6] = idxL.toByte()
        out[7] = 0
        writeInt16Le(out, 8, predR)
        out[10] = idxR.toByte()
        out[11] = 0

        for (i in 1 until frameCount) {
            val sL = readInt16Le(pcmBytes, i * 4)
            val stepL = STEP_TABLE[idxL]
            var diffL = sL - predL
            var nibL = 0
            if (diffL < 0) {
                nibL = 8
                diffL = -diffL
            }
            var vpL = stepL shr 3
            if (diffL >= stepL) {
                nibL = nibL or 4
                diffL -= stepL
                vpL += stepL
            }
            if (diffL >= (stepL shr 1)) {
                nibL = nibL or 2
                diffL -= (stepL shr 1)
                vpL += (stepL shr 1)
            }
            if (diffL >= (stepL shr 2)) {
                nibL = nibL or 1
                vpL += (stepL shr 2)
            }
            predL = clampInt16(if ((nibL and 8) != 0) predL - vpL else predL + vpL)
            idxL = clampIndex(idxL + INDEX_TABLE[nibL])

            val sR = readInt16Le(pcmBytes, i * 4 + 2)
            val stepR = STEP_TABLE[idxR]
            var diffR = sR - predR
            var nibR = 0
            if (diffR < 0) {
                nibR = 8
                diffR = -diffR
            }
            var vpR = stepR shr 3
            if (diffR >= stepR) {
                nibR = nibR or 4
                diffR -= stepR
                vpR += stepR
            }
            if (diffR >= (stepR shr 1)) {
                nibR = nibR or 2
                diffR -= (stepR shr 1)
                vpR += (stepR shr 1)
            }
            if (diffR >= (stepR shr 2)) {
                nibR = nibR or 1
                vpR += (stepR shr 2)
            }
            predR = clampInt16(if ((nibR and 8) != 0) predR - vpR else predR + vpR)
            idxR = clampIndex(idxR + INDEX_TABLE[nibR])

            out[HEADER_BYTES + i - 1] = ((nibL and 0x0F) or ((nibR and 0x0F) shl 4)).toByte()
        }
        return out
    }

    fun decodeToStereoInt16Le(adpcm: ByteArray): ByteArray? {
        if (!isAdpcmPacket(adpcm)) return null
        val payloadLen = adpcm.size - HEADER_BYTES
        val frameCount = payloadLen + 1
        val out = ByteArray(frameCount * 4)

        var predL = readInt16Le(adpcm, 4)
        var idxL = clampIndex(adpcm[6].toInt() and 0xFF)
        var predR = readInt16Le(adpcm, 8)
        var idxR = clampIndex(adpcm[10].toInt() and 0xFF)

        writeInt16Le(out, 0, predL)
        writeInt16Le(out, 2, predR)

        for (i in 0 until payloadLen) {
            val packed = adpcm[HEADER_BYTES + i].toInt() and 0xFF

            val nibL = packed and 0x0F
            val stepL = STEP_TABLE[idxL]
            var diffL = stepL shr 3
            if ((nibL and 4) != 0) diffL += stepL
            if ((nibL and 2) != 0) diffL += (stepL shr 1)
            if ((nibL and 1) != 0) diffL += (stepL shr 2)
            predL = clampInt16(if ((nibL and 8) != 0) predL - diffL else predL + diffL)
            idxL = clampIndex(idxL + INDEX_TABLE[nibL])

            val nibR = (packed ushr 4) and 0x0F
            val stepR = STEP_TABLE[idxR]
            var diffR = stepR shr 3
            if ((nibR and 4) != 0) diffR += stepR
            if ((nibR and 2) != 0) diffR += (stepR shr 1)
            if ((nibR and 1) != 0) diffR += (stepR shr 2)
            predR = clampInt16(if ((nibR and 8) != 0) predR - diffR else predR + diffR)
            idxR = clampIndex(idxR + INDEX_TABLE[nibR])

            writeInt16Le(out, (i + 1) * 4, predL)
            writeInt16Le(out, (i + 1) * 4 + 2, predR)
        }
        return out
    }
}
