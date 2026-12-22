package com.carcast.util

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import java.io.ByteArrayOutputStream
import java.net.DatagramPacket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.MulticastSocket
import java.net.NetworkInterface
import java.net.SocketTimeoutException
import java.util.concurrent.atomic.AtomicBoolean

/**
 * 纯局域网 RFC 6762 mDNS 固定域名应答器（零云端、免 Root / 免 Shizuku）：
 * - 车机浏览器只需收藏一次 `http://jycast.local:8889`，无论手机 Wi-Fi 或个人热点 IP 如何变动，始终自动解析到手机最新局域网 IP；
 * - 同时通过 Android NsdManager 注册 `_http._tcp` 服务并跨多网卡（热点 ap0/swlan0/wlan1 + Wi-Fi wlan0）响应 `jycast.local` A 记录查询。
 */
class MdnsResponder(private val context: Context) {

    data class DnsQuestion(
        val name: String,
        val qType: Int,
        val unicastPreferred: Boolean
    )

    companion object {
        const val MDNS_HOST = "jycast.local"
        const val MDNS_GROUP_IP = "224.0.0.251"
        const val MDNS_PORT = 5353
        const val DNS_TYPE_A = 1
        const val DNS_TYPE_ANY = 255

        fun encodeDomainName(hostname: String): ByteArray {
            val out = ByteArrayOutputStream()
            val labels = hostname.trim().trimEnd('.').split('.').filter { it.isNotEmpty() }
            for (label in labels) {
                val bytes = label.toByteArray(Charsets.UTF_8)
                if (bytes.size > 63) continue
                out.write(bytes.size)
                out.write(bytes)
            }
            out.write(0)
            return out.toByteArray()
        }

        /**
         * 解码 DNS 压缩指针域名，返回 (小写域名, 下一个读取偏移量)；格式非法返回 null。
         */
        fun decodeDomainName(packet: ByteArray, length: Int, startOffset: Int): Pair<String, Int>? {
            if (startOffset < 0 || startOffset >= length) return null
            val labels = mutableListOf<String>()
            var pos = startOffset
            var nextOffset = -1
            var jumps = 0
            while (pos < length && jumps < 16) {
                val len = packet[pos].toInt() and 0xFF
                if (len == 0) {
                    if (nextOffset == -1) nextOffset = pos + 1
                    break
                }
                if ((len and 0xC0) == 0xC0) {
                    if (pos + 1 >= length) return null
                    val ptr = ((len and 0x3F) shl 8) or (packet[pos + 1].toInt() and 0xFF)
                    if (ptr >= length) return null
                    if (nextOffset == -1) nextOffset = pos + 2
                    pos = ptr
                    jumps++
                } else {
                    pos++
                    if (pos + len > length) return null
                    labels += String(packet, pos, len, Charsets.UTF_8).lowercase()
                    pos += len
                }
            }
            if (nextOffset == -1) return null
            return labels.joinToString(".") to nextOffset
        }

        /**
         * 解析 DNS 查询包中的所有 Question（忽略 QR=1 的响应包）。
         */
        fun parseQueries(packet: ByteArray, length: Int): List<DnsQuestion> {
            if (length < 12) return emptyList()
            val flags = ((packet[2].toInt() and 0xFF) shl 8) or (packet[3].toInt() and 0xFF)
            val isResponse = (flags and 0x8000) != 0
            if (isResponse) return emptyList()
            val qdCount = ((packet[4].toInt() and 0xFF) shl 8) or (packet[5].toInt() and 0xFF)
            if (qdCount <= 0 || qdCount > 32) return emptyList()

            val result = ArrayList<DnsQuestion>(qdCount)
            var offset = 12
            repeat(qdCount) {
                val decoded = decodeDomainName(packet, length, offset) ?: return result
                val (name, afterName) = decoded
                if (afterName + 4 > length) return result
                val qType = ((packet[afterName].toInt() and 0xFF) shl 8) or (packet[afterName + 1].toInt() and 0xFF)
                val qClass = ((packet[afterName + 2].toInt() and 0xFF) shl 8) or (packet[afterName + 3].toInt() and 0xFF)
                val qu = (qClass and 0x8000) != 0
                result += DnsQuestion(name = name, qType = qType, unicastPreferred = qu)
                offset = afterName + 4
            }
            return result
        }

        /**
         * 构造标准 RFC 6762 mDNS A 记录响应包（含 Authoritative + Cache-Flush 位）。
         */
        fun buildAResponsePacket(hostname: String, ipv4: String, ttlSeconds: Int = 60): ByteArray? {
            val parts = ipv4.trim().split('.')
            if (parts.size != 4) return null
            val ipBytes = ByteArray(4)
            for (i in 0 until 4) {
                val n = parts[i].toIntOrNull() ?: return null
                if (n !in 0..255) return null
                ipBytes[i] = n.toByte()
            }
            val encodedName = encodeDomainName(hostname)
            val out = ByteArrayOutputStream(12 + encodedName.size + 14)
            // Header: ID=0, Flags=0x8400 (Response + Authoritative), QDCOUNT=0, ANCOUNT=1, NSCOUNT=0, ARCOUNT=0
            out.write(0x00); out.write(0x00)
            out.write(0x84); out.write(0x00)
            out.write(0x00); out.write(0x00)
            out.write(0x00); out.write(0x01)
            out.write(0x00); out.write(0x00)
            out.write(0x00); out.write(0x00)
            // Answer RR
            out.write(encodedName)
            // TYPE = A (1)
            out.write(0x00); out.write(0x01)
            // CLASS = IN (1) | Cache-Flush (0x8000)
            out.write(0x80); out.write(0x01)
            // TTL (32-bit big endian)
            out.write((ttlSeconds ushr 24) and 0xFF)
            out.write((ttlSeconds ushr 16) and 0xFF)
            out.write((ttlSeconds ushr 8) and 0xFF)
            out.write(ttlSeconds and 0xFF)
            // RDLENGTH = 4
            out.write(0x00); out.write(0x04)
            // RDATA = IPv4
            out.write(ipBytes)
            return out.toByteArray()
        }

        fun pickBestIpForSender(senderIp: String?, candidateIps: List<String>): String? {
            if (candidateIps.isEmpty()) return null
            if (!senderIp.isNullOrBlank()) {
                val sameSubnet = candidateIps.firstOrNull { NetworkUtils.sameIpv4Prefix24(senderIp, it) }
                if (sameSubnet != null) return sameSubnet
            }
            return candidateIps.firstOrNull()
        }
    }

    private val running = AtomicBoolean(false)
    @Volatile
    private var socket: MulticastSocket? = null
    @Volatile
    private var workerThread: Thread? = null
    @Volatile
    private var multicastLock: WifiManager.MulticastLock? = null
    @Volatile
    private var nsdManager: NsdManager? = null
    @Volatile
    private var nsdListener: NsdManager.RegistrationListener? = null
    private val joinedInterfaces = HashSet<String>()

    fun start(port: Int) {
        if (!running.compareAndSet(false, true)) {
            announceNow()
            return
        }
        acquireMulticastLock()
        registerNsdService(port)

        val t = Thread({
            runResponderLoop()
        }, "jycast-mdns-responder")
        t.isDaemon = true
        workerThread = t
        t.start()
    }

    fun stop() {
        if (!running.compareAndSet(true, false)) return
        runCatching { socket?.close() }
        socket = null
        workerThread?.interrupt()
        workerThread = null
        synchronized(joinedInterfaces) { joinedInterfaces.clear() }
        unregisterNsdService()
        releaseMulticastLock()
        LogBook.i("MDNS", "Stopped mDNS responder ($MDNS_HOST)")
    }

    fun announceNow() {
        if (!running.get()) return
        Thread({
            runCatching {
                val sock = socket ?: return@runCatching
                val group = InetAddress.getByName(MDNS_GROUP_IP)
                refreshMulticastMemberships(sock, group)
                sendGratuitousAnnouncements(sock, group)
            }
        }, "jycast-mdns-announce").apply { isDaemon = true }.start()
    }

    private fun runResponderLoop() {
        val group = runCatching { InetAddress.getByName(MDNS_GROUP_IP) }.getOrNull() ?: return
        val sock = runCatching {
            MulticastSocket(null).apply {
                reuseAddress = true
                bind(InetSocketAddress(MDNS_PORT))
                timeToLive = 255
                soTimeout = 2000
            }
        }.getOrElse { err ->
            LogBook.w("MDNS", "Unable to bind UDP $MDNS_PORT (${err.javaClass.simpleName}: ${err.message}); fallback to NsdManager only")
            return
        }
        socket = sock
        refreshMulticastMemberships(sock, group)
        LogBook.i("MDNS", "mDNS responder active for $MDNS_HOST on UDP $MDNS_PORT")

        // 启动后连续公告两次，让车机端 DNS 缓存迅速学习到最新 IP
        sendGratuitousAnnouncements(sock, group)
        runCatching { Thread.sleep(600) }
        if (running.get()) {
            sendGratuitousAnnouncements(sock, group)
        }

        val buf = ByteArray(1500)
        while (running.get()) {
            try {
                val pkt = DatagramPacket(buf, buf.size)
                sock.receive(pkt)
                val questions = parseQueries(pkt.data, pkt.length)
                if (questions.isEmpty()) continue
                val matched = questions.firstOrNull {
                    it.name.equals(MDNS_HOST, ignoreCase = true) &&
                        (it.qType == DNS_TYPE_A || it.qType == DNS_TYPE_ANY)
                } ?: continue

                val senderIp = pkt.address?.hostAddress
                val localIps = NetworkUtils.localIPv4Addresses()
                val targetIp = pickBestIpForSender(senderIp, localIps) ?: continue
                val response = buildAResponsePacket(MDNS_HOST, targetIp, ttlSeconds = 60) ?: continue

                if (matched.unicastPreferred && pkt.address != null && pkt.port > 0) {
                    runCatching {
                        sock.send(DatagramPacket(response, response.size, pkt.address, pkt.port))
                    }
                }
                runCatching {
                    sock.send(DatagramPacket(response, response.size, group, MDNS_PORT))
                }
            } catch (_: SocketTimeoutException) {
                // 正常超时用于检查 running 标志
            } catch (e: Exception) {
                if (running.get()) {
                    LogBook.w("MDNS", "Receive loop warning: ${e.javaClass.simpleName}")
                }
            }
        }
        runCatching { sock.close() }
    }

    private fun refreshMulticastMemberships(sock: MulticastSocket, group: InetAddress) {
        val groupSockAddr = InetSocketAddress(group, MDNS_PORT)
        val intfs = activeLanInterfaces()
        synchronized(joinedInterfaces) {
            for ((intf, _) in intfs) {
                if (joinedInterfaces.add(intf.name)) {
                    runCatching { sock.joinGroup(groupSockAddr, intf) }
                }
            }
        }
        if (intfs.isEmpty()) {
            @Suppress("DEPRECATION")
            runCatching { sock.joinGroup(group) }
        }
    }

    private fun sendGratuitousAnnouncements(sock: MulticastSocket, group: InetAddress) {
        val intfs = activeLanInterfaces()
        if (intfs.isEmpty()) {
            val ip = NetworkUtils.localIPv4Addresses().firstOrNull() ?: return
            val response = buildAResponsePacket(MDNS_HOST, ip, ttlSeconds = 60) ?: return
            runCatching { sock.send(DatagramPacket(response, response.size, group, MDNS_PORT)) }
            return
        }
        for ((intf, ip) in intfs) {
            val response = buildAResponsePacket(MDNS_HOST, ip, ttlSeconds = 60) ?: continue
            runCatching {
                sock.networkInterface = intf
                sock.send(DatagramPacket(response, response.size, group, MDNS_PORT))
            }
        }
    }

    private fun activeLanInterfaces(): List<Pair<NetworkInterface, String>> {
        val result = mutableListOf<Pair<NetworkInterface, String>>()
        val all = runCatching { NetworkInterface.getNetworkInterfaces().toList() }.getOrDefault(emptyList())
        for (intf in all) {
            if (!intf.isUp || intf.isLoopback || !intf.supportsMulticast()) continue
            val name = intf.name.lowercase()
            if (NetworkUtils.isExcludedInterfaceName(name)) continue
            val ipv4 = intf.inetAddresses.toList()
                .filterIsInstance<Inet4Address>()
                .mapNotNull { it.hostAddress }
                .firstOrNull { !it.startsWith("169.254.") && it != "127.0.0.1" }
                ?: continue
            result += intf to ipv4
        }
        return result
    }

    private fun acquireMulticastLock() {
        runCatching {
            val wm = context.applicationContext.getSystemService(Context.WIFI_SERVICE) as? WifiManager ?: return
            val lock = wm.createMulticastLock("jycast-mdns-lock").apply {
                setReferenceCounted(false)
                acquire()
            }
            multicastLock = lock
        }
    }

    private fun releaseMulticastLock() {
        runCatching {
            multicastLock?.let { if (it.isHeld) it.release() }
        }
        multicastLock = null
    }

    private fun registerNsdService(port: Int) {
        runCatching {
            val mgr = context.getSystemService(Context.NSD_SERVICE) as? NsdManager ?: return
            val info = NsdServiceInfo().apply {
                serviceName = "JYCast"
                serviceType = "_http._tcp."
                setPort(port)
            }
            val listener = object : NsdManager.RegistrationListener {
                override fun onServiceRegistered(serviceInfo: NsdServiceInfo) {
                    LogBook.i("MDNS", "NSD registered: ${serviceInfo.serviceName}._http._tcp:$port")
                }
                override fun onRegistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
                    LogBook.w("MDNS", "NSD registration failed code=$errorCode")
                }
                override fun onServiceUnregistered(serviceInfo: NsdServiceInfo) {}
                override fun onUnregistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {}
            }
            nsdManager = mgr
            nsdListener = listener
            mgr.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener)
        }
    }

    private fun unregisterNsdService() {
        runCatching {
            val mgr = nsdManager
            val listener = nsdListener
            if (mgr != null && listener != null) {
                mgr.unregisterService(listener)
            }
        }
        nsdListener = null
        nsdManager = null
    }
}
