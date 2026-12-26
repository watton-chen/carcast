package com.carcast

import com.carcast.util.MdnsResponder
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayOutputStream

class MdnsResponderTest {

    @Test
    fun `encode and decode domain name round-trips jycast local`() {
        val encoded = MdnsResponder.encodeDomainName("jycast.local")
        assertArrayEquals(
            byteArrayOf(6, 'j'.code.toByte(), 'y'.code.toByte(), 'c'.code.toByte(), 'a'.code.toByte(), 's'.code.toByte(), 't'.code.toByte(), 5, 'l'.code.toByte(), 'o'.code.toByte(), 'c'.code.toByte(), 'a'.code.toByte(), 'l'.code.toByte(), 0),
            encoded
        )
        val decoded = MdnsResponder.decodeDomainName(encoded, encoded.size, 0)
        assertNotNull(decoded)
        assertEquals("jycast.local", decoded!!.first)
        assertEquals(encoded.size, decoded.second)
    }

    @Test
    fun `parseQueries parses standard A query with unicast flag`() {
        val out = ByteArrayOutputStream()
        // Header: ID=0, Flags=0 (query), QDCOUNT=1, AN/NS/AR=0
        out.write(byteArrayOf(0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0))
        out.write(MdnsResponder.encodeDomainName("JYCAST.LOCAL"))
        // QTYPE=A(1), QCLASS=IN(1)|QU(0x8000)
        out.write(byteArrayOf(0, 1, 0x80.toByte(), 1))
        val pkt = out.toByteArray()

        val queries = MdnsResponder.parseQueries(pkt, pkt.size)
        assertEquals(1, queries.size)
        assertEquals("jycast.local", queries[0].name)
        assertEquals(MdnsResponder.DNS_TYPE_A, queries[0].qType)
        assertTrue(queries[0].unicastPreferred)
    }

    @Test
    fun `buildAResponsePacket encodes valid mDNS A record and rejects invalid ip`() {
        val pkt = MdnsResponder.buildAResponsePacket("jycast.local", "10.119.57.177", ttlSeconds = 60)
        assertNotNull(pkt)
        val bytes = pkt!!
        // Authoritative Response flags 0x8400 & ANCOUNT=1
        assertEquals(0x84, bytes[2].toInt() and 0xFF)
        assertEquals(0x00, bytes[3].toInt() and 0xFF)
        assertEquals(1, bytes[7].toInt() and 0xFF)
        // Last 4 bytes must match IPv4 octets
        assertEquals(10, bytes[bytes.size - 4].toInt() and 0xFF)
        assertEquals(119, bytes[bytes.size - 3].toInt() and 0xFF)
        assertEquals(57, bytes[bytes.size - 2].toInt() and 0xFF)
        assertEquals(177, bytes[bytes.size - 1].toInt() and 0xFF)

        assertNull(MdnsResponder.buildAResponsePacket("jycast.local", "999.0.0.1"))
    }

    @Test
    fun `pickBestIpForSender matches sender subnet before fallback`() {
        val ips = listOf("192.168.31.53", "10.119.57.177")
        assertEquals("10.119.57.177", MdnsResponder.pickBestIpForSender("10.119.57.159", ips))
        assertEquals("192.168.31.53", MdnsResponder.pickBestIpForSender("172.16.0.5", ips))
    }

    @Test
    fun `parsePacket preserves transactionId and builds RFC 6762 legacy unicast A response`() {
        val out = ByteArrayOutputStream()
        // Header: ID=0x4A2B, Flags=0 (query), QDCOUNT=1
        out.write(byteArrayOf(0x4A, 0x2B, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0))
        out.write(MdnsResponder.encodeDomainName("jycast.local"))
        out.write(byteArrayOf(0, 1, 0, 1))
        val query = out.toByteArray()

        val parsed = MdnsResponder.parsePacket(query, query.size)
        assertNotNull(parsed)
        assertEquals(0x4A2B, parsed!!.transactionId)
        assertEquals(1, parsed.questions.size)

        val resp = MdnsResponder.buildResponsePacket(
            hostname = "jycast.local",
            qType = MdnsResponder.DNS_TYPE_A,
            ipv4 = "10.119.57.177",
            transactionId = parsed.transactionId,
            legacyUnicast = true,
            ttlSeconds = 120
        )!!
        // Transaction ID preserved, Flags=0x8400, QDCOUNT=1, ANCOUNT=1
        assertEquals(0x4A, resp[0].toInt() and 0xFF)
        assertEquals(0x2B, resp[1].toInt() and 0xFF)
        assertEquals(0x84, resp[2].toInt() and 0xFF)
        assertEquals(1, resp[5].toInt() and 0xFF)
        assertEquals(1, resp[7].toInt() and 0xFF)
        // Last 4 bytes are IPv4; TTL is clamped to 10s (bytes size-10..size-7)
        assertEquals(10, resp[resp.size - 7].toInt() and 0xFF)
        // CLASS has no cache-flush bit (0x0001) in legacy unicast mode
        assertEquals(0x00, resp[resp.size - 12].toInt() and 0xFF)
        assertEquals(0x01, resp[resp.size - 11].toInt() and 0xFF)
    }

    @Test
    fun `buildResponsePacket returns authoritative NODATA for AAAA queries`() {
        val resp = MdnsResponder.buildResponsePacket(
            hostname = "jycast.local",
            qType = MdnsResponder.DNS_TYPE_AAAA,
            ipv4 = null,
            transactionId = 0x1234,
            legacyUnicast = true
        )!!
        assertEquals(0x12, resp[0].toInt() and 0xFF)
        assertEquals(0x34, resp[1].toInt() and 0xFF)
        assertEquals(0x84, resp[2].toInt() and 0xFF)
        assertEquals(1, resp[5].toInt() and 0xFF) // QDCOUNT=1
        assertEquals(0, resp[7].toInt() and 0xFF) // ANCOUNT=0 (NODATA)
    }

    @Test
    fun `resolvePreferredCarUrl switches cleanly between mdns, hotspot, and wifi endpoints`() {
        val endpoints = listOf(
            com.carcast.util.NetworkUtils.NetworkEndpoint("ap0", "10.119.57.177", com.carcast.util.NetworkUtils.EndpointKind.HOTSPOT, "手机热点"),
            com.carcast.util.NetworkUtils.NetworkEndpoint("wlan0", "192.168.43.88", com.carcast.util.NetworkUtils.EndpointKind.WIFI, "Wi-Fi / 车机热点")
        )
        assertEquals(
            "http://jycast.local:8889" to "http://10.119.57.177:8889",
            com.carcast.util.NetworkUtils.resolvePreferredCarUrl("mdns", 8889, "jycast.local", endpoints)
        )
        assertEquals(
            "http://10.119.57.177:8080" to "http://jycast.local:8080",
            com.carcast.util.NetworkUtils.resolvePreferredCarUrl("hotspot", 8080, "jycast.local", endpoints)
        )
        assertEquals(
            "http://192.168.43.88:8889" to "http://jycast.local:8889",
            com.carcast.util.NetworkUtils.resolvePreferredCarUrl("wifi", 8889, "jycast.local", endpoints)
        )
    }

    @Test
    fun `buildGoodbyePacket emits TTL 0 to flush stale car browser cache on network switch`() {
        val goodbye = MdnsResponder.buildGoodbyePacket("jycast.local", "10.79.1.25")
        assertNotNull(goodbye)
        val bytes = goodbye!!
        // TTL bytes (4 bytes before RDLENGTH + IPv4 = size-10..size-7) must be 0
        assertEquals(0, bytes[bytes.size - 10].toInt() and 0xFF)
        assertEquals(0, bytes[bytes.size - 9].toInt() and 0xFF)
        assertEquals(0, bytes[bytes.size - 8].toInt() and 0xFF)
        assertEquals(0, bytes[bytes.size - 7].toInt() and 0xFF)
        assertEquals(25, bytes[bytes.size - 1].toInt() and 0xFF)

        val shortTtl = MdnsResponder.buildAResponsePacket("jycast.local", "192.168.43.1")!!
        assertEquals(MdnsResponder.DEFAULT_ANNOUNCE_TTL_SECONDS, shortTtl[shortTtl.size - 7].toInt() and 0xFF)
    }
}
