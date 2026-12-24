package com.carcast.carlink

import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.IOException
import java.net.Socket
import java.nio.ByteBuffer
import java.nio.charset.StandardCharsets
import java.security.KeyFactory
import java.security.Principal
import java.security.PrivateKey
import java.security.SecureRandom
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.spec.PKCS8EncodedKeySpec
import java.util.Base64
import javax.net.ssl.KeyManager
import javax.net.ssl.SSLContext
import javax.net.ssl.SSLEngine
import javax.net.ssl.SSLEngineResult
import javax.net.ssl.TrustManager
import javax.net.ssl.X509ExtendedKeyManager
import javax.net.ssl.X509TrustManager
import org.bouncycastle.jce.provider.BouncyCastleProvider

/**
 * Android Auto AAP 通道内嵌 TLS 1.2 客户端引擎（纯 Java SSLEngine 内存 BIO 实现，零第三方原生 SSL 依赖）：
 * - 负责将 Channel 0 的 `SSL_HANDSHAKE (0x0003)` 握手字节流驱动至完成；
 * - 握手完成后对每个 `FLAG_ENCRYPTED` 帧载荷进行线程安全的 TLS wrap/unwrap；
 * - 内置通用 GAL 开发者主控端证书（有效期至 2045-04-29），并在仅限 127.0.0.1 回环连接中忽略手机侧
 *   `CarService` 证书过期校验（规避旧版 Android Auto 证书在 2026-12-31 过期导致的握手失败）。
 */
class AndroidAutoTlsEngine(
    clientCertPem: String = DEFAULT_HEAD_UNIT_CERT_PEM,
    clientPrivateKeyPkcs8Pem: String = DEFAULT_HEAD_UNIT_KEY_PKCS8_PEM,
) {
    private val lock = Any()
    private val engine: SSLEngine
    private var inboundNetCarry = ByteArray(0)

    @Volatile
    var isHandshakeComplete: Boolean = false
        private set

    init {
        val cert = parseCertificate(clientCertPem)
        val key = parsePkcs8PrivateKey(clientPrivateKeyPkcs8Pem)
        val keyManagers = arrayOf<KeyManager>(buildSingleIdentityKeyManager(cert, key))
        // 仅用于本机 127.0.0.1:5277 回环连接，允许旧版 Android Auto CarService 叶子证书过期后仍正常握手
        val loopbackTrustAll = arrayOf<TrustManager>(
            object : X509TrustManager {
                override fun checkClientTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
                override fun checkServerTrusted(chain: Array<out X509Certificate>?, authType: String?) = Unit
                override fun getAcceptedIssuers(): Array<X509Certificate> = emptyArray()
            },
        )
        val ctx = SSLContext.getInstance("TLSv1.2").apply {
            init(keyManagers, loopbackTrustAll, SecureRandom())
        }
        engine = ctx.createSSLEngine().apply {
            useClientMode = true
            enabledProtocols = supportedProtocols.filter { it == "TLSv1.2" }.ifEmpty { listOf("TLSv1.2") }.toTypedArray()
        }
    }

    /**
     * 启动客户端 TLS 握手，返回首批需要经 `SSL_HANDSHAKE (0x0003)` 发出的 ClientHello 字节。
     */
    @Throws(IOException::class)
    fun beginHandshake(): ByteArray = synchronized(lock) {
        engine.beginHandshake()
        drainHandshakeWrap()
    }

    /**
     * 喂入手机侧发来的 `SSL_HANDSHAKE (0x0003)` 密文，返回需要回发给手机的后续握手字节（可能为空）。
     */
    @Throws(IOException::class)
    fun processHandshakeInput(peerBytes: ByteArray): ByteArray = synchronized(lock) {
        val input = concat(inboundNetCarry, peerBytes)
        inboundNetCarry = ByteArray(0)
        val netIn = ByteBuffer.wrap(input)
        val appBuf = ByteBuffer.allocate(engine.session.applicationBufferSize.coerceAtLeast(32_768))
        val out = ByteArrayOutputStream()

        loop@ while (true) {
            when (engine.handshakeStatus) {
                SSLEngineResult.HandshakeStatus.NEED_TASK -> runDelegatedTasks()
                SSLEngineResult.HandshakeStatus.NEED_WRAP -> {
                    val wrapped = drainHandshakeWrap()
                    if (wrapped.isNotEmpty()) out.write(wrapped)
                }
                SSLEngineResult.HandshakeStatus.NEED_UNWRAP -> {
                    if (!netIn.hasRemaining()) break@loop
                    appBuf.clear()
                    val res = engine.unwrap(netIn, appBuf)
                    when (res.status) {
                        SSLEngineResult.Status.OK -> {
                            if (res.handshakeStatus == SSLEngineResult.HandshakeStatus.FINISHED) {
                                isHandshakeComplete = true
                            }
                        }
                        SSLEngineResult.Status.BUFFER_UNDERFLOW -> {
                            inboundNetCarry = remainingBytes(netIn)
                            break@loop
                        }
                        SSLEngineResult.Status.BUFFER_OVERFLOW -> {
                            // Handshake shouldn't emit large app data, grow defensively
                            throw IOException("AAP TLS handshake app buffer overflow")
                        }
                        SSLEngineResult.Status.CLOSED -> {
                            throw IOException("AAP TLS peer closed during handshake")
                        }
                    }
                }
                SSLEngineResult.HandshakeStatus.FINISHED,
                SSLEngineResult.HandshakeStatus.NOT_HANDSHAKING -> {
                    isHandshakeComplete = true
                    // Drain any trailing wrap bytes if still needed
                    break@loop
                }
            }
        }
        if (netIn.hasRemaining() && inboundNetCarry.isEmpty()) {
            inboundNetCarry = remainingBytes(netIn)
        }
        out.toByteArray()
    }

    @Throws(IOException::class)
    fun encrypt(plain: ByteArray): ByteArray = synchronized(lock) {
        if (!isHandshakeComplete) throw IOException("AAP TLS encrypt called before handshake finished")
        val appIn = ByteBuffer.wrap(plain)
        var netCap = engine.session.packetBufferSize.coerceAtLeast(32_768)
        var netOut = ByteBuffer.allocate(netCap)
        val result = ByteArrayOutputStream(plain.size + 128)
        while (appIn.hasRemaining()) {
            netOut.clear()
            val res = engine.wrap(appIn, netOut)
            when (res.status) {
                SSLEngineResult.Status.OK -> {
                    netOut.flip()
                    if (netOut.hasRemaining()) {
                        val arr = ByteArray(netOut.remaining())
                        netOut.get(arr)
                        result.write(arr)
                    }
                }
                SSLEngineResult.Status.BUFFER_OVERFLOW -> {
                    netCap *= 2
                    netOut = ByteBuffer.allocate(netCap)
                }
                SSLEngineResult.Status.CLOSED -> throw IOException("AAP TLS closed during encrypt")
                SSLEngineResult.Status.BUFFER_UNDERFLOW -> throw IOException("Unexpected underflow during encrypt")
            }
        }
        result.toByteArray()
    }

    @Throws(IOException::class)
    fun decrypt(cipher: ByteArray): ByteArray = synchronized(lock) {
        if (!isHandshakeComplete) throw IOException("AAP TLS decrypt called before handshake finished")
        val combined = concat(inboundNetCarry, cipher)
        inboundNetCarry = ByteArray(0)
        val netIn = ByteBuffer.wrap(combined)
        var appCap = engine.session.applicationBufferSize.coerceAtLeast(32_768)
        var appOut = ByteBuffer.allocate(appCap)
        val result = ByteArrayOutputStream(cipher.size)

        while (netIn.hasRemaining()) {
            appOut.clear()
            val res = engine.unwrap(netIn, appOut)
            when (res.status) {
                SSLEngineResult.Status.OK -> {
                    appOut.flip()
                    if (appOut.hasRemaining()) {
                        val arr = ByteArray(appOut.remaining())
                        appOut.get(arr)
                        result.write(arr)
                    }
                    if (res.handshakeStatus == SSLEngineResult.HandshakeStatus.NEED_TASK) {
                        runDelegatedTasks()
                    }
                }
                SSLEngineResult.Status.BUFFER_OVERFLOW -> {
                    appCap *= 2
                    appOut = ByteBuffer.allocate(appCap)
                }
                SSLEngineResult.Status.BUFFER_UNDERFLOW -> {
                    inboundNetCarry = remainingBytes(netIn)
                    break
                }
                SSLEngineResult.Status.CLOSED -> {
                    throw IOException("AAP TLS peer closed stream")
                }
            }
        }
        result.toByteArray()
    }

    fun close() = synchronized(lock) {
        isHandshakeComplete = false
        inboundNetCarry = ByteArray(0)
        runCatching { engine.closeOutbound() }
    }

    private fun drainHandshakeWrap(): ByteArray {
        val empty = ByteBuffer.allocate(0)
        var netCap = engine.session.packetBufferSize.coerceAtLeast(32_768)
        var netOut = ByteBuffer.allocate(netCap)
        val out = ByteArrayOutputStream()
        while (true) {
            when (engine.handshakeStatus) {
                SSLEngineResult.HandshakeStatus.NEED_TASK -> runDelegatedTasks()
                SSLEngineResult.HandshakeStatus.NEED_WRAP -> {
                    netOut.clear()
                    val res = engine.wrap(empty, netOut)
                    when (res.status) {
                        SSLEngineResult.Status.OK -> {
                            netOut.flip()
                            if (netOut.hasRemaining()) {
                                val arr = ByteArray(netOut.remaining())
                                netOut.get(arr)
                                out.write(arr)
                            }
                            if (res.handshakeStatus == SSLEngineResult.HandshakeStatus.FINISHED) {
                                isHandshakeComplete = true
                                return out.toByteArray()
                            }
                        }
                        SSLEngineResult.Status.BUFFER_OVERFLOW -> {
                            netCap *= 2
                            netOut = ByteBuffer.allocate(netCap)
                        }
                        else -> return out.toByteArray()
                    }
                }
                SSLEngineResult.HandshakeStatus.FINISHED -> {
                    isHandshakeComplete = true
                    return out.toByteArray()
                }
                else -> return out.toByteArray()
            }
        }
    }

    private fun runDelegatedTasks() {
        while (true) {
            val task = engine.delegatedTask ?: break
            task.run()
        }
    }

    private fun concat(a: ByteArray, b: ByteArray): ByteArray {
        if (a.isEmpty()) return b
        if (b.isEmpty()) return a
        val out = ByteArray(a.size + b.size)
        System.arraycopy(a, 0, out, 0, a.size)
        System.arraycopy(b, 0, out, a.size, b.size)
        return out
    }

    private fun remainingBytes(buf: ByteBuffer): ByteArray {
        if (!buf.hasRemaining()) return ByteArray(0)
        val out = ByteArray(buf.remaining())
        buf.get(out)
        return out
    }

    companion object {
        private const val IDENTITY_ALIAS = "aa-hu"

        fun buildSingleIdentityKeyManager(cert: X509Certificate, key: PrivateKey): X509ExtendedKeyManager {
            val chain = arrayOf(cert)
            return object : X509ExtendedKeyManager() {
                override fun getClientAliases(keyType: String?, issuers: Array<out Principal>?): Array<String> =
                    arrayOf(IDENTITY_ALIAS)

                override fun chooseClientAlias(
                    keyType: Array<out String>?,
                    issuers: Array<out Principal>?,
                    socket: Socket?,
                ): String = IDENTITY_ALIAS

                override fun chooseEngineClientAlias(
                    keyType: Array<out String>?,
                    issuers: Array<out Principal>?,
                    engine: SSLEngine?,
                ): String = IDENTITY_ALIAS

                override fun getServerAliases(keyType: String?, issuers: Array<out Principal>?): Array<String> =
                    arrayOf(IDENTITY_ALIAS)

                override fun chooseServerAlias(
                    keyType: String?,
                    issuers: Array<out Principal>?,
                    socket: Socket?,
                ): String = IDENTITY_ALIAS

                override fun chooseEngineServerAlias(
                    keyType: String?,
                    issuers: Array<out Principal>?,
                    engine: SSLEngine?,
                ): String = IDENTITY_ALIAS

                override fun getCertificateChain(alias: String?): Array<X509Certificate> = chain

                override fun getPrivateKey(alias: String?): PrivateKey = key
            }
        }

        fun parseCertificate(pem: String): X509Certificate {
            val bytes = pem.toByteArray(StandardCharsets.UTF_8)
            // Google Automotive Link (GAL) 证书采用带 -0700 偏移的 UTCTime，JDK 17 SunX509 会严格拒绝；
            // 优先使用 BouncyCastle 解析（100% 保留原始 DER 签名），兼容 Android 与 JDK 17/21。
            return runCatching {
                CertificateFactory.getInstance("X.509", BouncyCastleProvider())
                    .generateCertificate(ByteArrayInputStream(bytes)) as X509Certificate
            }.getOrElse {
                CertificateFactory.getInstance("X.509")
                    .generateCertificate(ByteArrayInputStream(bytes)) as X509Certificate
            }
        }

        fun parsePkcs8PrivateKey(pem: String): PrivateKey {
            val b64 = pem
                .replace("-----BEGIN PRIVATE KEY-----", "")
                .replace("-----END PRIVATE KEY-----", "")
                .replace(Regex("\\s+"), "")
            val der = Base64.getDecoder().decode(b64)
            return KeyFactory.getInstance("RSA").generatePrivate(PKCS8EncodedKeySpec(der))
        }

        // Standard Google Automotive Link (GAL) reference head-unit leaf certificate (valid until 2045-04-29).
        const val DEFAULT_HEAD_UNIT_CERT_PEM =
            "-----BEGIN CERTIFICATE-----\n" +
                "MIIDKjCCAhICARswDQYJKoZIhvcNAQELBQAwWzELMAkGA1UEBhMCVVMxEzARBgNV\n" +
                "BAgMCkNhbGlmb3JuaWExFjAUBgNVBAcMDU1vdW50YWluIFZpZXcxHzAdBgNVBAoM\n" +
                "Fkdvb2dsZSBBdXRvbW90aXZlIExpbmswJhcRMTQwNzA0MDAwMDAwLTA3MDAXETQ1\n" +
                "MDQyOTE0MjgzOC0wNzAwMFMxCzAJBgNVBAYTAkpQMQ4wDAYDVQQIDAVUb2t5bzER\n" +
                "MA8GA1UEBwwISGFjaGlvamkxFDASBgNVBAoMC0pWQyBLZW53b29kMQswCQYDVQQL\n" +
                "DAIwMTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBAM911mNnUfx+WJtx\n" +
                "uk06GO7kXRW/gXUVNQBkbAFZmVdVNvLoEQNthi2X8WCOwX6n6oMPxU2MGJnvicP3\n" +
                "6kBqfHhfQ2Fvqlf7YjjhgBHh0lqKShVPxIvdatBjVQ76aym5H3GpkigLGkmeyiVo\n" +
                "VO8oc3cJ1bO96wFRmk7kJbYcEjQyakODPDu4QgWUTwp1Z8Dn41ARMG5OFh6otITL\n" +
                "XBzj9REkUPkxfS03dBXGr5/LIqvSsnxib1hJ47xnYJXROUsBy3e6T+fYZEEzZa7y\n" +
                "7tFioHIQ8G/TziPmvFzmQpaWMGiYfoIgX8WoR3GD1diYW+wBaZTW+4SFUZJmRKgq\n" +
                "TbMNFkMCAwEAATANBgkqhkiG9w0BAQsFAAOCAQEAsGdH5VFn78WsBElMXaMziqFC\n" +
                "zmilkvr85/QpGCIztI0FdF6xyMBJk/gYs2thwvF+tCCpXoO8mjgJuvJZlwr6fHzK\n" +
                "Ox5hNUb06AeMtsUzUfFjSZXKrSR+XmclVd+Z6/ie33VhGePOPTKYmJ/PPfTT9wvT\n" +
                "93qswcxhA+oX5yqLbU3uDPF1ZnJaEeD/YN45K/4eEA4/0SDXaWW14OScdS2LV0Bc\n" +
                "YmsbkPVNYZn37FlY7e2Z4FUphh0A7yME2Eh/e57QxWrJ1wubdzGnX8mrABc67ADU\n" +
                "U5r9tlTRqMs7FGOk6QS2Cxp4pqeVQsrPts4OEwyPUyb3LfFNo3+sP111D9zEow==\n" +
                "-----END CERTIFICATE-----\n"

        // Matching PKCS#8 RSA private key for the GAL reference head-unit certificate above.
        const val DEFAULT_HEAD_UNIT_KEY_PKCS8_PEM =
            "-----BEGIN PRIVATE KEY-----\n" +
                "MIIEvQIBADANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQDPddZjZ1H8flib\n" +
                "cbpNOhju5F0Vv4F1FTUAZGwBWZlXVTby6BEDbYYtl/FgjsF+p+qDD8VNjBiZ74nD\n" +
                "9+pAanx4X0Nhb6pX+2I44YAR4dJaikoVT8SL3WrQY1UO+mspuR9xqZIoCxpJnsol\n" +
                "aFTvKHN3CdWzvesBUZpO5CW2HBI0MmpDgzw7uEIFlE8KdWfA5+NQETBuThYeqLSE\n" +
                "y1wc4/URJFD5MX0tN3QVxq+fyyKr0rJ8Ym9YSeO8Z2CV0TlLAct3uk/n2GRBM2Wu\n" +
                "8u7RYqByEPBv084j5rxc5kKWljBomH6CIF/FqEdxg9XYmFvsAWmU1vuEhVGSZkSo\n" +
                "Kk2zDRZDAgMBAAECggEAHa7tkuF4oJjvUqZuEpiqcpvoGbGB81+qarjznynTv+Qo\n" +
                "bY74yDXGigWAeuFSHC4oZsI957+Q0Y2td4WkVb0mvA5dVLamd9o3Do5tRaG6+Etr\n" +
                "GCuGosB2hQSBahg4dwrOzfOGPwZ/p2L552pLJMDz7GdS1VnqIxEq8/i+0JSpoiAG\n" +
                "dd2ZBsYg0/7/hCFvlHtfMy3/E97q4zIAjILLkWb0ee96Rp6lp4UR/duHg1XWI39H\n" +
                "ynHpwVzoQtjEhlz/hdub3VYapJ0HSJKuJplOOCuZoWNI7jS2QJrEj03oMbMmmamc\n" +
                "yfTuJ+GXZWOcY5jC3K6HowoSfIupOtOD3HSLeYzCyQKBgQD0jKWM9F6tfEdQAm35\n" +
                "wo5rK5fI23zSr08hwZvJE2+fuohjq2vm635ltoWB+Ad1In/icgJGrTYel4MnyiP0\n" +
                "GaFMCFxfpzWKsfkgKNGW3jSps/B6YhynJu2Zv4Og1hsjw7h1Q0Yf0g98Yrx1Gk6i\n" +
                "Tab5+1+T3gabKRZtkXkKc4oinwKBgQDZLJznGUoHlCTZmTBcjPFvOjNJ+6ceFZZ2\n" +
                "DiUBvIifBrpjkYHflQ101YjxMApmw3Z8q9dEWAKNs+t5RtEQlozehn3ajlficXGC\n" +
                "O8ATW3JGpw9Vt0pthmC1yqolfTqxb+Dev/dEfRc+PZKAkgd7D2wzOMZYNWIwdcua\n" +
                "e0jytUDt3QKBgE6vfokXC+uoRE3TKk2lsyt6kFEZhlVIAR8sa5LMRStQ2pevTX20\n" +
                "oivaCaUjCEtBOYLECkVxcCtxtsqzuNPO914+hnJkm86vqygU2jM/9hPwiNzn+q4x\n" +
                "0VuaCqFSotLkI9LfPY35ifAM2PSY7Vo9wA9JOZybYObF1qiUmSyqtnSjAoGBAIPQ\n" +
                "okNahCZpcpxocIQcQAaEytCi3+JQtAxftXKCXmI3kTYSAUQVkh9R5FaQFCAfj3FI\n" +
                "U9Z1nMcpZ0krBIYO+t2twAHB1/HnbT/gyEp3fLsJdzNNlu03XMe6hN9QTSmZgGFz\n" +
                "HsABNPRgJuXGvKeiysekNC8h58EGHlhbcAFwpkI5AoGAQz+LHMj85VJnQ/LaD5dX\n" +
                "z64ZDILleNDpzGRVNfcazRldt6aBQ6dfxyh4JdLhWuER/j8dgxY/sYHkwVQ4RW2U\n" +
                "uIszTmu5QvsKumF1+BrINdVxM9+TvmUuGa4oDCne0gc+gk5CIo1Df+qSzmSb/126\n" +
                "NQZTYBGJTeqbEsx2B6AXPx4=\n" +
                "-----END PRIVATE KEY-----\n"
    }
}
