package tel.schich.libdatachannel

import java.io.Closeable
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Package-scoped SRTP raw RTP/RTCP track wrapper over LibDataChannelNative
 * (mirrors CarMode's EncodedVideoTrack design without patching upstream C/JNI code).
 */
class EncodedMediaTrack(
    peer: PeerConnection,
    mediaSdp: String,
    bufferCapacity: Int = 65536,
) : Closeable {

    private val handle: Int = Util.wrapError(
        "rtcAddTrack",
        LibDataChannelNative.rtcAddTrack(peer.peerHandle, mediaSdp),
    )
    private val sendLock = Any()
    private val recvLock = Any()
    private val closed = AtomicBoolean(false)
    private val outputBuf: ByteBuffer = ByteBuffer.allocateDirect(bufferCapacity)
    private val inputBuf: ByteBuffer = ByteBuffer.allocateDirect(bufferCapacity)

    fun isOpen(): Boolean {
        if (closed.get()) return false
        return try {
            LibDataChannelNative.rtcIsOpen(handle)
        } catch (_: Throwable) {
            false
        }
    }

    fun send(packet: ByteArray): Boolean {
        if (closed.get() || packet.isEmpty() || packet.size > outputBuf.capacity()) return false
        synchronized(sendLock) {
            if (closed.get()) return false
            outputBuf.clear()
            outputBuf.put(packet)
            outputBuf.flip()
            val rc = LibDataChannelNative.rtcSendMessage(handle, outputBuf, 0, packet.size)
            return rc >= 0
        }
    }

    fun receive(): ByteArray? {
        if (closed.get()) return null
        synchronized(recvLock) {
            if (closed.get()) return null
            inputBuf.clear()
            val n = LibDataChannelNative.rtcReceiveMessageInto(handle, inputBuf, 0, inputBuf.capacity())
            if (n <= 0) return null
            val out = ByteArray(n)
            inputBuf.position(0)
            inputBuf.get(out, 0, n)
            return out
        }
    }

    override fun close() {
        if (!closed.compareAndSet(false, true)) return
        synchronized(sendLock) {
            synchronized(recvLock) {
                try {
                    LibDataChannelNative.rtcClose(handle)
                } catch (_: Throwable) {
                }
                try {
                    LibDataChannelNative.rtcDeleteTrack(handle)
                } catch (_: Throwable) {
                }
            }
        }
    }
}
