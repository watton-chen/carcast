package com.carcast.carlink

import java.io.IOException
import java.nio.charset.StandardCharsets
import java.security.KeyPair
import java.security.KeyPairGenerator
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Arrays
import java.util.Base64
import java.util.Locale
import javax.crypto.Cipher
import javax.crypto.spec.SecretKeySpec

/**
 * CarLife 4.0 对端挑战验证（与 CarMode PeerProof 1:1 一致：
 * MD5("CARLIFE" + MD_INFO.field4 + MD_INFO.field14 + MD_INFO.field20 + nonce32Hex)）。
 */
class CarLifePeerProof(mdInfoBody: ByteArray, nonce: String) {

    private val expectedInput: String

    init {
        val parsed = CarLifeProtocol.parseProto(mdInfoBody)
        val f4 = CarLifeProtocol.protoString(parsed, 4)
        val f14 = CarLifeProtocol.protoString(parsed, 14)
        val f20 = CarLifeProtocol.protoString(parsed, 20)
        if (f4.isEmpty() || f14.isEmpty() || f20.isEmpty() ||
            f4.length > 128 || f14.length > 256 || f20.length > 32 ||
            !HEX32_REGEX.matches(nonce)
        ) {
            throw IOException("Unsupported MD_INFO or nonce shape (f4=${f4.length}, f14=${f14.length}, f20=${f20.length})")
        }
        expectedInput = "CARLIFE$f4$f14$f20$nonce"
    }

    fun computeExpectedHex(): String {
        val digest = MessageDigest.getInstance("MD5")
            .digest(expectedInput.toByteArray(StandardCharsets.UTF_8))
        val sb = StringBuilder(32)
        for (b in digest) {
            sb.append(String.format(Locale.ROOT, "%02x", b.toInt() and 0xFF))
        }
        return sb.toString()
    }

    fun verify(responseHex: String): Boolean {
        if (!HEX32_REGEX.matches(responseHex)) return false
        val expected = computeExpectedHex()
        return MessageDigest.isEqual(
            expected.toByteArray(StandardCharsets.US_ASCII),
            responseHex.toByteArray(StandardCharsets.US_ASCII),
        )
    }

    companion object {
        private val HEX32_REGEX = Regex("^[0-9a-f]{32}$")

        fun randomNonce32Hex(): String {
            val bytes = ByteArray(16)
            SecureRandom().nextBytes(bytes)
            val sb = StringBuilder(32)
            for (b in bytes) {
                sb.append(String.format(Locale.ROOT, "%02x", b.toInt() and 0xFF))
            }
            return sb.toString()
        }
    }
}

/**
 * CarLife 4.0 会话密钥协商与 AES-128-ECB-PKCS5Padding 加解密（与 CarMode SessionCrypto 1:1 一致）。
 */
class CarLifeSessionCrypto {
    private var rsaKeyPair: KeyPair? = null
    private var aesKey: ByteArray? = null
    @Volatile
    var isEnabled: Boolean = false
        private set

    @Throws(IOException::class)
    fun generateRsaPublicKeyBase64(): String {
        if (rsaKeyPair != null) throw IOException("Repeated RSA key request")
        return try {
            val kpg = KeyPairGenerator.getInstance("RSA")
            kpg.initialize(2048, SecureRandom())
            val kp = kpg.generateKeyPair()
            rsaKeyPair = kp
            Base64.getEncoder().encodeToString(kp.public.encoded)
        } catch (e: Throwable) {
            throw IOException("Ephemeral RSA-2048 generation failed: ${e.message}", e)
        }
    }

    @Throws(IOException::class)
    fun acceptEncryptedSeed(seedBase64: String) {
        val kp = rsaKeyPair ?: throw IOException("Unexpected AES seed before RSA key generation")
        if (aesKey != null) throw IOException("Repeated AES seed")
        val cipherBytes = try {
            Base64.getDecoder().decode(seedBase64.trim())
        } catch (e: Throwable) {
            throw IOException("Invalid Base64 AES seed", e)
        }
        if (cipherBytes.size != 256) {
            throw IOException("RSA seed length mismatch (${cipherBytes.size})")
        }
        val plain = try {
            val cipher = Cipher.getInstance("RSA/ECB/PKCS1Padding")
            cipher.init(Cipher.DECRYPT_MODE, kp.private)
            cipher.doFinal(cipherBytes)
        } catch (e: Throwable) {
            throw IOException("RSA seed decryption failed: ${e.message}", e)
        }
        if (plain.size != 16) {
            throw IOException("AES seed must be 16 ASCII bytes (got ${plain.size})")
        }
        for (b in plain) {
            val c = b.toInt() and 0xFF
            val ok = (c in '0'.code..'9'.code) || (c in 'a'.code..'f'.code) || (c in 'A'.code..'F'.code) || c == '-'.code
            if (!ok) throw IOException("AES seed shape mismatch")
        }
        aesKey = plain
        rsaKeyPair = null
    }

    @Throws(IOException::class)
    fun enable() {
        if (aesKey == null) throw IOException("No negotiated AES session key")
        isEnabled = true
    }

    @Throws(IOException::class)
    fun inbound(data: ByteArray): ByteArray {
        if (!isEnabled || data.isEmpty()) return data
        return crypt(data, Cipher.DECRYPT_MODE)
    }

    @Throws(IOException::class)
    fun outbound(data: ByteArray): ByteArray {
        if (!isEnabled || data.isEmpty()) return data
        return crypt(data, Cipher.ENCRYPT_MODE)
    }

    fun clear() {
        isEnabled = false
        rsaKeyPair = null
        aesKey?.let { Arrays.fill(it, 0.toByte()) }
        aesKey = null
    }

    @Throws(IOException::class)
    private fun crypt(input: ByteArray, mode: Int): ByteArray {
        val key = aesKey ?: throw IOException("AES key unavailable")
        return try {
            val cipher = Cipher.getInstance("AES/ECB/PKCS5Padding")
            cipher.init(mode, SecretKeySpec(key, "AES"))
            cipher.doFinal(input)
        } catch (e: Throwable) {
            throw IOException("Session AES failed (mode=$mode bytes=${input.size}): ${e.javaClass.simpleName}", e)
        }
    }
}
