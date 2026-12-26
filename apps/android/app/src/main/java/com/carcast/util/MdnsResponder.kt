package com.carcast.util

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.net.wifi.WifiManager
import java.io.ByteArrayOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.Inet4Address
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.MulticastSocket
import java.net.NetworkInterface
import java.net.SocketTimeoutException
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong

/**
 * 纯局域网 RFC 6762 mDNS 固定域名应答器（零云端、免 Root / 免 Shizuku）：
 * - 车机浏览器只需收藏一次 `http://jycast.local:8889`，无论手机 Wi-Fi 或个人热点 IP 如何变动，始终自动解析到手机最新局域网 IP；
 * - 完整支持 RFC 6762 §6.7 传统单播应答（保留 Transaction ID 与 Question 段直回临时源端口，适配 Android 车机 DnsResolver）、
 *   按来包网卡匹配出站接口、AAAA 权威空应答（NODATA）与后开个人热点动态加组广播。
 */
class MdnsResponder(private val context: Context) {

    data class DnsQuestion(
        val name: String,
        val qType: Int,
        val unicastPreferred: Boolean
    )

    data class ParsedDnsPacket(
        val transactionId: Int,
        val questions: List<DnsQuestion>
    )

    data class MdnsDiagnostics(
        val active: Boolean = false,
        val joinedInterfaces: List<String> = emptyList(),
        val queryCount: Long = 0L,
        val lastQueryFrom: String = "",
        val lastQueryAtMs: Long = 0L
    )

    companion object {
        const val MDNS_HOST = "jycast.local"
        const val MDNS_GROUP_IP = "224.0.0.251"
        const val MDNS_PORT = 5353
        const val DNS_TYPE_A = 1
        const val DNS_TYPE_AAAA = 28
        const val DNS_TYPE_ANY = 255

        @Volatile
        var latestDiagnostics: MdnsDiagnostics = MdnsDiagnostics()
            private set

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
         * 解析 DNS 查询包头 Transaction ID 及全部 Question（忽略 QR=1 的响应包）。
         */
        fun parsePacket(packet: ByteArray, length: Int): ParsedDnsPacket? {
            if (length < 12) return null
            val txId = ((packet[0].toInt() and 0xFF) shl 8) or (packet[1].toInt() and 0xFF)
            val flags = ((packet[2].toInt() and 0xFF) shl 8) or (packet[3].toInt() and 0xFF)
            val isResponse = (flags and 0x8000) != 0
            if (isResponse) return null
            val qdCount = ((packet[4].toInt() and 0xFF) shl 8) or (packet[5].toInt() and 0xFF)
            if (qdCount <= 0 || qdCount > 32) return null

            val result = ArrayList<DnsQuestion>(qdCount)
            var offset = 12
            repeat(qdCount) {
                val decoded = decodeDomainName(packet, length, offset) ?: return ParsedDnsPacket(txId, result)
                val (name, afterName) = decoded
                if (afterName + 4 > length) return ParsedDnsPacket(txId, result)
                val qType = ((packet[afterName].toInt() and 0xFF) shl 8) or (packet[afterName + 1].toInt() and 0xFF)
                val qClass = ((packet[afterName + 2].toInt() and 0xFF) shl 8) or (packet[afterName + 3].toInt() and 0xFF)
                val qu = (qClass and 0x8000) != 0
                result += DnsQuestion(name = name, qType = qType, unicastPreferred = qu)
                offset = afterName + 4
            }
            return ParsedDnsPacket(txId, result)
        }

        /**
         * 解析 DNS 查询包中的所有 Question（忽略 QR=1 的响应包）。
         */
        fun parseQueries(packet: ByteArray, length: Int): List<DnsQuestion> =
            parsePacket(packet, length)?.questions ?: emptyList()

        const val DEFAULT_ANNOUNCE_TTL_SECONDS = 15

        /**
         * 构造标准 RFC 6762 mDNS 响应包（兼容标准 5353 组播应答、§6.7 传统单播应答与 TTL=0 Goodbye 清缓存包，支持 A / ANY 与 AAAA NODATA）。
         */
        fun buildResponsePacket(
            hostname: String,
            qType: Int,
            ipv4: String?,
            transactionId: Int = 0,
            legacyUnicast: Boolean = false,
            ttlSeconds: Int = DEFAULT_ANNOUNCE_TTL_SECONDS
        ): ByteArray? {
            val encodedName = encodeDomainName(hostname)
            val isAaaa = qType == DNS_TYPE_AAAA
            val ipBytes: ByteArray? = if (!isAaaa) {
                val parts = ipv4?.trim()?.split('.') ?: return null
                if (parts.size != 4) return null
                ByteArray(4).also { arr ->
                    for (i in 0 until 4) {
                        val n = parts[i].toIntOrNull() ?: return null
                        if (n !in 0..255) return null
                        arr[i] = n.toByte()
                    }
                }
            } else {
                null
            }

            val id = if (legacyUnicast) (transactionId and 0xFFFF) else 0
            val qdCount = if (legacyUnicast) 1 else 0
            val anCount = if (isAaaa) 0 else 1
            val effectiveTtl = if (legacyUnicast) ttlSeconds.coerceIn(0, 10) else ttlSeconds.coerceAtLeast(0)

            val out = ByteArrayOutputStream(64)
            // Header: ID, Flags=0x8400 (QR=1 Authoritative), QDCOUNT, ANCOUNT, NSCOUNT=0, ARCOUNT=0
            out.write((id ushr 8) and 0xFF); out.write(id and 0xFF)
            out.write(0x84); out.write(0x00)
            out.write((qdCount ushr 8) and 0xFF); out.write(qdCount and 0xFF)
            out.write((anCount ushr 8) and 0xFF); out.write(anCount and 0xFF)
            out.write(0x00); out.write(0x00)
            out.write(0x00); out.write(0x00)

            // RFC 6762 §6.7: legacy unicast responses MUST echo the Question section
            if (legacyUnicast) {
                out.write(encodedName)
                out.write((qType ushr 8) and 0xFF); out.write(qType and 0xFF)
                out.write(0x00); out.write(0x01) // QCLASS = IN
            }

            if (!isAaaa && ipBytes != null) {
                out.write(encodedName)
                // TYPE = A (1)
                out.write(0x00); out.write(0x01)
                // CLASS = IN (0x0001) for legacy unicast; IN | Cache-Flush (0x8001) for standard mDNS
                out.write(if (legacyUnicast) 0x00 else 0x80); out.write(0x01)
                // TTL (32-bit big endian)
                out.write((effectiveTtl ushr 24) and 0xFF)
                out.write((effectiveTtl ushr 16) and 0xFF)
                out.write((effectiveTtl ushr 8) and 0xFF)
                out.write(effectiveTtl and 0xFF)
                // RDLENGTH = 4 + IPv4
                out.write(0x00); out.write(0x04)
                out.write(ipBytes)
            }
            return out.toByteArray()
        }

        /**
         * 构造标准 RFC 6762 mDNS A 记录响应包（含 Authoritative + Cache-Flush 位）。
         */
        fun buildAResponsePacket(hostname: String, ipv4: String, ttlSeconds: Int = DEFAULT_ANNOUNCE_TTL_SECONDS): ByteArray? =
            buildResponsePacket(
                hostname = hostname,
                qType = DNS_TYPE_A,
                ipv4 = ipv4,
                transactionId = 0,
                legacyUnicast = false,
                ttlSeconds = ttlSeconds
            )

        /**
         * 构造 RFC 6762 §10.1 Goodbye 清缓存包（TTL=0），切网时主动驱逐车机 Chromium 遗留的旧 IP 缓存。
         */
        fun buildGoodbyePacket(hostname: String, oldIpv4: String): ByteArray? =
            buildResponsePacket(
                hostname = hostname,
                qType = DNS_TYPE_A,
                ipv4 = oldIpv4,
                transactionId = 0,
                legacyUnicast = false,
                ttlSeconds = 0
            )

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
    private val sendLock = Any()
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
    @Volatile
    private var connectivityManager: ConnectivityManager? = null
    @Volatile
    private var networkCallback: ConnectivityManager.NetworkCallback? = null
    @Volatile
    private var wifiNetworkCallback: ConnectivityManager.NetworkCallback? = null
    @Volatile
    private var activeWifiNetwork: Network? = null
    private val joinedInterfaces = HashMap<String, String>() // intfName -> lastIp
    private val queryCounter = AtomicLong(0L)
    @Volatile
    private var lastQueryLogAtMs: Long = 0L

    fun start(port: Int) {
        if (!running.compareAndSet(false, true)) {
            announceNow()
            return
        }
        acquireMulticastLock()
        registerNsdService(port)
        registerNetworkCallback()

        val t = Thread({
            runResponderLoop()
        }, "jycast-mdns-responder")
        t.isDaemon = true
        workerThread = t
        t.start()
    }

    fun stop() {
        if (!running.compareAndSet(true, false)) return
        unregisterNetworkCallback()
        runCatching { socket?.close() }
        socket = null
        workerThread?.interrupt()
        workerThread = null
        synchronized(joinedInterfaces) { joinedInterfaces.clear() }
        latestDiagnostics = MdnsDiagnostics(active = false)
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
                val staleIps = refreshMulticastMemberships(sock, group)
                if (staleIps.isNotEmpty()) {
                    sendGoodbyeForIps(sock, group, staleIps)
                }
                sendGratuitousAnnouncements(sock, group)
                Thread.sleep(300)
                if (running.get()) sendGratuitousAnnouncements(sock, group)
                Thread.sleep(600)
                if (running.get()) sendGratuitousAnnouncements(sock, group)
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
        var lastRefreshMs = System.currentTimeMillis()
        while (running.get()) {
            try {
                val pkt = DatagramPacket(buf, buf.size)
                sock.receive(pkt)
                val parsed = parsePacket(pkt.data, pkt.length) ?: continue
                if (parsed.questions.isEmpty()) continue

                val matched = parsed.questions.filter {
                    it.name.equals(MDNS_HOST, ignoreCase = true) &&
                        (it.qType == DNS_TYPE_A || it.qType == DNS_TYPE_ANY || it.qType == DNS_TYPE_AAAA)
                }
                if (matched.isEmpty()) continue

                val senderIp = pkt.address?.hostAddress
                val intfs = activeLanInterfaces()
                val matchedEntry = pickInterfaceForSender(senderIp, intfs)
                val targetIp = matchedEntry?.second ?: pickBestIpForSender(senderIp, NetworkUtils.localIPv4Addresses())
                val isLegacyUnicast = pkt.port != MDNS_PORT && pkt.port > 0

                for (q in matched) {
                    val response = buildResponsePacket(
                        hostname = MDNS_HOST,
                        qType = q.qType,
                        ipv4 = targetIp,
                        transactionId = parsed.transactionId,
                        legacyUnicast = isLegacyUnicast,
                        ttlSeconds = if (isLegacyUnicast) 10 else DEFAULT_ANNOUNCE_TTL_SECONDS
                    ) ?: continue

                    synchronized(sendLock) {
                        if (isLegacyUnicast && pkt.address != null) {
                            sendUnicastReply(sock, response, pkt.address, pkt.port, matchedEntry)
                        } else {
                            if (q.unicastPreferred && pkt.address != null && pkt.port > 0) {
                                sendUnicastReply(sock, response, pkt.address, pkt.port, matchedEntry)
                            }
                            runCatching {
                                if (matchedEntry != null) {
                                    sock.networkInterface = matchedEntry.first
                                }
                                sock.send(DatagramPacket(response, response.size, group, MDNS_PORT))
                            }
                        }
                    }

                    val totalQueries = queryCounter.incrementAndGet()
                    val now = System.currentTimeMillis()
                    latestDiagnostics = latestDiagnostics.copy(
                        active = true,
                        queryCount = totalQueries,
                        lastQueryFrom = senderIp ?: "",
                        lastQueryAtMs = now
                    )
                    if (now - lastQueryLogAtMs >= 2000L) {
                        lastQueryLogAtMs = now
                        val qTypeName = when (q.qType) {
                            DNS_TYPE_A -> "A"
                            DNS_TYPE_AAAA -> "AAAA(NODATA)"
                            DNS_TYPE_ANY -> "ANY"
                            else -> q.qType.toString()
                        }
                        LogBook.i(
                            "MDNS",
                            "Query $MDNS_HOST $qTypeName from ${senderIp ?: "?"}:${pkt.port} -> " +
                                "${targetIp ?: "none"} via ${matchedEntry?.first?.name ?: "default"} (legacy=$isLegacyUnicast)"
                        )
                    }
                }
            } catch (_: SocketTimeoutException) {
                // 周期重扫网卡（处理服务启动后才打开个人热点 ap0/swlan0 的场景）
                val now = System.currentTimeMillis()
                if (now - lastRefreshMs >= 5000L) {
                    lastRefreshMs = now
                    val staleIps = refreshMulticastMemberships(sock, group)
                    if (staleIps.isNotEmpty()) {
                        sendGoodbyeForIps(sock, group, staleIps)
                        sendGratuitousAnnouncements(sock, group)
                    }
                }
            } catch (e: Exception) {
                if (running.get()) {
                    LogBook.w("MDNS", "Receive loop warning: ${e.javaClass.simpleName}")
                }
            }
        }
        runCatching { sock.close() }
    }

    private fun pickInterfaceForSender(
        senderIp: String?,
        intfs: List<Pair<NetworkInterface, String>>
    ): Pair<NetworkInterface, String>? {
        if (intfs.isEmpty()) return null
        if (!senderIp.isNullOrBlank()) {
            val same = intfs.firstOrNull { NetworkUtils.sameIpv4Prefix24(senderIp, it.second) }
            if (same != null) return same
        }
        return intfs.firstOrNull()
    }

    private fun refreshMulticastMemberships(sock: MulticastSocket, group: InetAddress): List<String> {
        val groupSockAddr = InetSocketAddress(group, MDNS_PORT)
        val intfs = activeLanInterfaces()
        val staleIps = mutableListOf<String>()
        var joinedNew = false
        synchronized(joinedInterfaces) {
            val activeNames = intfs.map { it.first.name }.toSet()
            val removed = joinedInterfaces.keys.filter { it !in activeNames }
            for (r in removed) {
                joinedInterfaces.remove(r)?.let { staleIps += it }
            }
            for ((intf, ip) in intfs) {
                val prevIp = joinedInterfaces[intf.name]
                if (prevIp == null || prevIp != ip) {
                    if (prevIp != null && prevIp != ip) {
                        staleIps += prevIp
                    }
                    runCatching { sock.joinGroup(groupSockAddr, intf) }
                    joinedInterfaces[intf.name] = ip
                    joinedNew = true
                    LogBook.i("MDNS", "Joined mDNS multicast on ${intf.name} ($ip)")
                }
            }
        }
        if (intfs.isEmpty()) {
            @Suppress("DEPRECATION")
            runCatching { sock.joinGroup(group) }
        }
        latestDiagnostics = latestDiagnostics.copy(
            active = running.get(),
            joinedInterfaces = intfs.map { "${it.first.name}(${it.second})" }
        )
        if (joinedNew && staleIps.isEmpty()) {
            sendGratuitousAnnouncements(sock, group)
        }
        return staleIps
    }

    private fun sendGoodbyeForIps(sock: MulticastSocket, group: InetAddress, oldIps: List<String>) {
        val intfs = activeLanInterfaces()
        synchronized(sendLock) {
            for (oldIp in oldIps.distinct()) {
                val goodbye = buildGoodbyePacket(MDNS_HOST, oldIp) ?: continue
                if (intfs.isEmpty()) {
                    runCatching { sock.send(DatagramPacket(goodbye, goodbye.size, group, MDNS_PORT)) }
                } else {
                    for ((intf, _) in intfs) {
                        runCatching {
                            sock.networkInterface = intf
                            sock.send(DatagramPacket(goodbye, goodbye.size, group, MDNS_PORT))
                        }
                    }
                }
                LogBook.i("MDNS", "Sent RFC 6762 Goodbye (TTL=0) for stale IP $oldIp")
            }
        }
    }

    /**
     * 当手机连接无外网车机热点且同时开启 5G 时，优先将单播回包 Socket 绑定到 Wi-Fi Network，
     * 防止 Android 默认策略路由把单播应答误发往蜂窝网卡。
     */
    private fun sendUnicastReply(
        mainSock: MulticastSocket,
        response: ByteArray,
        dstAddress: InetAddress,
        dstPort: Int,
        matchedEntry: Pair<NetworkInterface, String>?
    ) {
        val wifiNet = activeWifiNetwork
        val isWifiReply = matchedEntry != null &&
            NetworkUtils.classifyInterface(matchedEntry.first.name) == NetworkUtils.EndpointKind.WIFI
        if (isWifiReply && wifiNet != null) {
            val sentViaWifi = runCatching {
                DatagramSocket().use { ds ->
                    wifiNet.bindSocket(ds)
                    ds.send(DatagramPacket(response, response.size, dstAddress, dstPort))
                }
                true
            }.getOrDefault(false)
            if (sentViaWifi) return
        }
        runCatching {
            mainSock.send(DatagramPacket(response, response.size, dstAddress, dstPort))
        }
    }

    private fun sendGratuitousAnnouncements(sock: MulticastSocket, group: InetAddress) {
        val intfs = activeLanInterfaces()
        synchronized(sendLock) {
            if (intfs.isEmpty()) {
                val ip = NetworkUtils.localIPv4Addresses().firstOrNull() ?: return
                val response = buildAResponsePacket(MDNS_HOST, ip, ttlSeconds = DEFAULT_ANNOUNCE_TTL_SECONDS) ?: return
                runCatching { sock.send(DatagramPacket(response, response.size, group, MDNS_PORT)) }
                return
            }
            for ((intf, ip) in intfs) {
                val response = buildAResponsePacket(MDNS_HOST, ip, ttlSeconds = DEFAULT_ANNOUNCE_TTL_SECONDS) ?: continue
                runCatching {
                    sock.networkInterface = intf
                    sock.send(DatagramPacket(response, response.size, group, MDNS_PORT))
                }
            }
        }
    }

    private fun activeLanInterfaces(): List<Pair<NetworkInterface, String>> {
        val scored = mutableListOf<Triple<Int, NetworkInterface, String>>()
        val all = runCatching { NetworkInterface.getNetworkInterfaces().toList() }.getOrDefault(emptyList())
        for (intf in all) {
            if (!intf.isUp || intf.isLoopback || !intf.supportsMulticast()) continue
            val name = intf.name.lowercase()
            if (NetworkUtils.isExcludedInterfaceName(name)) continue
            val prio = when {
                name.startsWith("ap") || name.startsWith("swlan") || name == "wlan1" || name == "wlan2" -> 0
                name.startsWith("wlan") -> 1
                name.startsWith("eth") || name.startsWith("rndis") || name.startsWith("bridge") -> 2
                else -> 3
            }
            val ipv4 = intf.inetAddresses.toList()
                .filterIsInstance<Inet4Address>()
                .mapNotNull { it.hostAddress }
                .firstOrNull { !it.startsWith("169.254.") && it != "127.0.0.1" }
                ?: continue
            scored += Triple(prio, intf, ipv4)
        }
        return scored.sortedBy { it.first }.map { it.second to it.third }
    }

    private fun registerNetworkCallback() {
        runCatching {
            val cm = context.applicationContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return
            val cb = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) = announceNow()
                override fun onLinkPropertiesChanged(network: Network, linkProperties: android.net.LinkProperties) = announceNow()
            }
            cm.registerNetworkCallback(NetworkRequest.Builder().build(), cb)

            // 专门跟踪 Wi-Fi 网络句柄（含无外网的车机热点），用于单播回包绑定避免走 5G 路由
            val wifiReq = NetworkRequest.Builder()
                .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                .removeCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                .build()
            val wifiCb = object : ConnectivityManager.NetworkCallback() {
                override fun onAvailable(network: Network) {
                    activeWifiNetwork = network
                    announceNow()
                }

                override fun onLost(network: Network) {
                    if (activeWifiNetwork == network) activeWifiNetwork = null
                }
            }
            cm.registerNetworkCallback(wifiReq, wifiCb)

            connectivityManager = cm
            networkCallback = cb
            wifiNetworkCallback = wifiCb
        }
    }

    private fun unregisterNetworkCallback() {
        runCatching {
            val cm = connectivityManager
            val cb = networkCallback
            if (cm != null && cb != null) cm.unregisterNetworkCallback(cb)
            val wcb = wifiNetworkCallback
            if (cm != null && wcb != null) cm.unregisterNetworkCallback(wcb)
        }
        activeWifiNetwork = null
        wifiNetworkCallback = null
        networkCallback = null
        connectivityManager = null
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
