package com.carcast.oppo

import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import java.io.DataInputStream
import java.io.EOFException
import java.net.ServerSocket
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.CopyOnWriteArrayList

/**
 * Baidu CarLife 车机端本地协议实验探针（TCP 7240 Cmd / 7241 Video / 7242 Audio / 7245 Touch）。
 * 用于在免 Root 环境下实测验证 ColorOS OPPO Car+ / CarLife 组件能否与本机回环完成车机协议握手。
 */
object CarLifeHeadUnitProbe {

    const val PORT_CMD = 7240
    const val PORT_VIDEO = 7241
    const val PORT_AUDIO = 7242
    const val PORT_TOUCH = 7245

    // CarLife 标准 Cmd 协议号
    const val MSG_CMD_HU_PROTOCOL_VERSION = 0x00018001
    const val MSG_CMD_VIDEO_ENCODER_INIT = 0x00018007
    const val MSG_CMD_VIDEO_ENCODER_START = 0x00018008

    private val _running = MutableStateFlow(false)
    val running: StateFlow<Boolean> = _running

    private val _logs = MutableStateFlow<List<String>>(emptyList())
    val logs: StateFlow<List<String>> = _logs

    private val sockets = CopyOnWriteArrayList<ServerSocket>()
    private val clientSockets = CopyOnWriteArrayList<Socket>()

    data class CarLifeCmdHeader(val payloadLength: Int, val serviceType: Int)

    /**
     * CarLife 命令通道 8 字节大端帧头：[2B payloadLen][2B reserved=0][4B serviceType] + payload
     */
    fun encodeCmdFrame(serviceType: Int, payload: ByteArray = ByteArray(0)): ByteArray {
        val buf = ByteBuffer.allocate(8 + payload.size).order(ByteOrder.BIG_ENDIAN)
        buf.putShort(payload.size.toShort())
        buf.putShort(0)
        buf.putInt(serviceType)
        buf.put(payload)
        return buf.array()
    }

    fun decodeCmdHeader(header8Bytes: ByteArray): CarLifeCmdHeader {
        require(header8Bytes.size >= 8) { "Header must be 8 bytes" }
        val buf = ByteBuffer.wrap(header8Bytes, 0, 8).order(ByteOrder.BIG_ENDIAN)
        val len = buf.short.toInt() and 0xFFFF
        buf.short // reserved
        val type = buf.int
        return CarLifeCmdHeader(len, type)
    }

    /**
     * 最小 Protobuf 编码：CarlifeProtocolVersion { majorVersion = 2 (field 1), minorVersion = 0 (field 2) }
     */
    fun buildProtocolVersionPayload(major: Int = 2, minor: Int = 0): ByteArray {
        return byteArrayOf(0x08, major.toByte(), 0x10, minor.toByte())
    }

    @Synchronized
    fun start() {
        if (_running.value) return
        _running.value = true
        appendLog("启动本机 CarLife 车机协议实验监听 (TCP 7240/7241/7242/7245)...")

        listOf(
            PORT_CMD to "CMD",
            PORT_VIDEO to "VIDEO",
            PORT_AUDIO to "AUDIO",
            PORT_TOUCH to "TOUCH"
        ).forEach { (port, label) ->
            val t = Thread({ runAcceptLoop(port, label) }, "CarLifeProbe-$label")
            t.isDaemon = true
            t.start()
        }
    }

    @Synchronized
    fun stop() {
        if (!_running.value) return
        _running.value = false
        sockets.forEach { runCatching { it.close() } }
        sockets.clear()
        clientSockets.forEach { runCatching { it.close() } }
        clientSockets.clear()
        appendLog("已停止 CarLife 协议实验监听")
    }

    private fun runAcceptLoop(port: Int, label: String) {
        val server = runCatching { ServerSocket(port) }.onFailure {
            appendLog("[$label:$port] 监听失败: ${it.message}")
        }.getOrNull() ?: return

        sockets.add(server)
        appendLog("[$label:$port] 监听就绪，等待 Car+ / CarLife 连接...")

        while (_running.value && !server.isClosed) {
            val client = runCatching { server.accept() }.getOrNull() ?: break
            clientSockets.add(client)
            appendLog("✅ [$label:$port] 收到连接: ${client.inetAddress.hostAddress}:${client.port}")
            val handler = Thread({ handleClient(client, port, label) }, "CarLifeClient-$label")
            handler.isDaemon = true
            handler.start()
        }
    }

    private fun handleClient(client: Socket, port: Int, label: String) {
        try {
            if (port == PORT_CMD) {
                val out = client.getOutputStream()
                val hello = encodeCmdFrame(MSG_CMD_HU_PROTOCOL_VERSION, buildProtocolVersionPayload(2, 0))
                out.write(hello)
                out.flush()
                appendLog("[CMD] 已发送 HU_PROTOCOL_VERSION (v2.0) 握手包")

                val dis = DataInputStream(client.getInputStream())
                val hdr = ByteArray(8)
                while (_running.value && !client.isClosed) {
                    dis.readFully(hdr)
                    val parsed = decodeCmdHeader(hdr)
                    val payload = if (parsed.payloadLength in 1..65535) {
                        ByteArray(parsed.payloadLength).also { dis.readFully(it) }
                    } else ByteArray(0)
                    appendLog("[CMD] 收到消息 type=0x${parsed.serviceType.toUInt().toString(16)} len=${payload.size}")
                }
            } else {
                val input = client.getInputStream()
                val buf = ByteArray(16384)
                var totalBytes = 0L
                var packets = 0
                while (_running.value && !client.isClosed) {
                    val n = input.read(buf)
                    if (n <= 0) break
                    totalBytes += n
                    packets++
                    if (packets == 1 || packets % 50 == 0) {
                        appendLog("[$label] 已接收数据包 #$packets，累计 ${totalBytes / 1024} KB")
                    }
                }
            }
        } catch (_: EOFException) {
            appendLog("[$label] 对端断开连接")
        } catch (e: Exception) {
            if (_running.value) {
                appendLog("[$label] 连接结束: ${e.message}")
            }
        } finally {
            runCatching { client.close() }
            clientSockets.remove(client)
        }
    }

    private fun appendLog(line: String) {
        val ts = SimpleDateFormat("HH:mm:ss", Locale.CHINA).format(Date())
        val next = listOf("[$ts] $line") + _logs.value.take(39)
        _logs.value = next
    }
}
