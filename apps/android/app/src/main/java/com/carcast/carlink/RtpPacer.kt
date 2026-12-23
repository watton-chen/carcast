package com.carcast.carlink

/**
 * RTP 突发平滑发送器（与 CarMode RtpPacer 对齐）：
 * 防止大 IDR 帧在 1ms 内连发数十个 UDP 包导致车机热点缓冲区丢包卡顿。
 */
class RtpPacer(
    private val sink: (ByteArray) -> Unit,
    private val maxQueuedBytes: Int = 512 * 1024,
    private val targetBytesPerSec: Long = 2_500_000L, // ~20 Mbps pacing ceiling
) {
    private val queue = ArrayDeque<ByteArray>(128)
    private var queuedBytes = 0
    private var nextSendNs = 0L

    var sentPackets: Long = 0L
        private set
    var droppedPackets: Long = 0L
        private set

    @Synchronized
    fun offer(packet: ByteArray) {
        while (queuedBytes + packet.size > maxQueuedBytes && queue.isNotEmpty()) {
            val evicted = queue.removeFirst()
            queuedBytes -= evicted.size
            droppedPackets++
        }
        queue.addLast(packet)
        queuedBytes += packet.size
    }

    @Synchronized
    fun drain(nowNs: Long, maxBurst: Int = 12): Int {
        var emitted = 0
        while (queue.isNotEmpty() && emitted < maxBurst) {
            if (nextSendNs != 0L && nowNs < nextSendNs) break
            val pkt = queue.removeFirst()
            queuedBytes -= pkt.size
            sink(pkt)
            sentPackets++
            emitted++
            val paceNs = ((pkt.size.toLong() * 1_000_000_000L) / targetBytesPerSec).coerceAtLeast(80_000L)
            nextSendNs = if (nextSendNs == 0L || nowNs - nextSendNs > 10_000_000L) {
                nowNs + paceNs
            } else {
                nextSendNs + paceNs
            }
        }
        return emitted
    }

    @Synchronized
    fun isEmpty(): Boolean = queue.isEmpty()

    @Synchronized
    fun queuedPacketCount(): Int = queue.size

    @Synchronized
    fun clear() {
        queue.clear()
        queuedBytes = 0
        nextSendNs = 0L
    }
}
