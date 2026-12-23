package com.carcast.carlink

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import com.carcast.util.LogBook
import java.io.ByteArrayOutputStream
import java.io.OutputStream
import java.net.InetSocketAddress
import java.net.Socket
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.concurrent.thread

/**
 * 轻量纯 Kotlin 原车亿连（EasyConn）可选输出桥接（零原生依赖，默认关闭，收纳在手车互联高级设置中）。
 * 支持 `_EasyConn._tcp` 局域网发现与手动 IP 直连，将 CarLife 原始 H.264 帧转发至亿连车机。
 */
class EasyConnBridge(
    private val context: Context,
    private val onTouch: (action: String, x: Float, y: Float) -> Unit,
) {
    companion object {
        private const val SERVICE_TYPE = "_EasyConn._tcp."
        private const val DEFAULT_PORT = 41955
    }

    private val running = AtomicBoolean(false)
    @Volatile var receiverAddress: String = ""
        private set
    @Volatile var stateLabel: String = "未启用"
        private set

    private var socket: Socket? = null
    private val writeLock = Any()
    private var nsdManager: NsdManager? = null
    private var discoveryListener: NsdManager.DiscoveryListener? = null

    fun start(manualHost: String = "") {
        if (!running.compareAndSet(false, true)) return
        val host = manualHost.trim()
        if (host.isNotEmpty()) {
            stateLabel = "正在连接亿连 $host…"
            thread(name = "EasyConn-Direct", isDaemon = true) {
                connect(host, DEFAULT_PORT)
            }
        } else {
            stateLabel = "正在搜索局域网亿连车机…"
            startDiscovery()
        }
    }

    fun offerVideo(unit: AvcAccessUnitParser.ParsedUnit) {
        val sock = socket ?: return
        if (!running.get() || sock.isClosed) return
        val out = ByteArrayOutputStream(24_000)
        fun appendNal(nal: ByteArray) {
            out.write(0); out.write(0); out.write(0); out.write(1)
            out.write(nal)
        }
        if (unit.isKeyFrame) {
            unit.sps?.let { appendNal(it) }
            unit.pps?.let { appendNal(it) }
        }
        for (n in unit.nals) appendNal(n)
        val payload = out.toByteArray()
        val packet = ByteArray(8 + payload.size)
        // EasyConn framing: 4B magic/type + 4B big-endian length + H.264 Annex-B
        packet[0] = 0x45; packet[1] = 0x43; packet[2] = 0x00; packet[3] = 0x01
        packet[4] = ((payload.size ushr 24) and 0xFF).toByte()
        packet[5] = ((payload.size ushr 16) and 0xFF).toByte()
        packet[6] = ((payload.size ushr 8) and 0xFF).toByte()
        packet[7] = (payload.size and 0xFF).toByte()
        System.arraycopy(payload, 0, packet, 8, payload.size)
        synchronized(writeLock) {
            try {
                val os: OutputStream = sock.getOutputStream()
                os.write(packet)
            } catch (e: Throwable) {
                LogBook.w("CARLINK-EC", "EasyConn write failed: ${e.message}")
                closeSocket()
                stateLabel = "亿连连接已断开"
            }
        }
    }

    fun stop() {
        if (!running.compareAndSet(true, false)) return
        stopDiscovery()
        closeSocket()
        receiverAddress = ""
        stateLabel = "未启用"
    }

    private fun startDiscovery() {
        try {
            val mgr = context.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
            nsdManager = mgr
            val listener = object : NsdManager.DiscoveryListener {
                override fun onDiscoveryStarted(serviceType: String) {
                    LogBook.i("CARLINK-EC", "EasyConn NSD discovery started")
                }

                override fun onServiceFound(serviceInfo: NsdServiceInfo) {
                    if (!running.get()) return
                    @Suppress("DEPRECATION")
                    mgr.resolveService(
                        serviceInfo,
                        object : NsdManager.ResolveListener {
                            override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) = Unit
                            override fun onServiceResolved(resolved: NsdServiceInfo) {
                                val host = resolved.host?.hostAddress ?: return
                                val port = resolved.port.takeIf { it > 0 } ?: DEFAULT_PORT
                                LogBook.i("CARLINK-EC", "Discovered EasyConn receiver $host:$port")
                                thread(name = "EasyConn-Conn", isDaemon = true) {
                                    connect(host, port)
                                }
                            }
                        },
                    )
                }

                override fun onServiceLost(serviceInfo: NsdServiceInfo) = Unit
                override fun onDiscoveryStopped(serviceType: String) = Unit
                override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
                    stateLabel = "亿连搜索启动失败 ($errorCode)"
                }

                override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) = Unit
            }
            discoveryListener = listener
            mgr.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
        } catch (e: Throwable) {
            stateLabel = "亿连发现不可用"
            LogBook.w("CARLINK-EC", "NSD discovery failed: ${e.message}")
        }
    }

    private fun stopDiscovery() {
        val l = discoveryListener ?: return
        discoveryListener = null
        try {
            nsdManager?.stopServiceDiscovery(l)
        } catch (_: Throwable) {
        }
    }

    private fun connect(host: String, port: Int) {
        try {
            val s = Socket()
            s.tcpNoDelay = true
            s.connect(InetSocketAddress(host, port), 3000)
            socket = s
            receiverAddress = "$host:$port"
            stateLabel = "已连接亿连 $receiverAddress"
            LogBook.i("CARLINK-EC", "Connected to EasyConn $receiverAddress")
        } catch (e: Throwable) {
            stateLabel = "亿连连接失败：${e.message}"
            LogBook.w("CARLINK-EC", "Connect failed ($host:$port): ${e.message}")
        }
    }

    private fun closeSocket() {
        try {
            socket?.close()
        } catch (_: Throwable) {
        }
        socket = null
    }
}
