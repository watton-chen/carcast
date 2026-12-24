package com.carcast.carlink

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.nio.charset.StandardCharsets
import java.security.KeyFactory
import java.security.spec.X509EncodedKeySpec
import java.util.Base64
import javax.crypto.Cipher

class CarLifeCryptoTest {

    @Test
    fun peerProofMatchesCarLifeMd5Rule() {
        val mdInfo = CarLifeProtocol.join(
            CarLifeProtocol.textField(4, "OPPO-PKU110"),
            CarLifeProtocol.textField(14, "OP5DD2L1-token"),
            CarLifeProtocol.textField(20, "37"),
        )
        val nonce = "0123456789abcdef0123456789abcdef"
        val proof = CarLifePeerProof(mdInfo, nonce)
        val expected = proof.computeExpectedHex()
        assertTrue(proof.verify(expected))
        assertFalse(proof.verify("ffffffffffffffffffffffffffffffff"))
        assertFalse(proof.verify("not-hex"))
    }

    @Test
    fun sessionCryptoNegotiatesRsa2048AndRoundTripsAes128() {
        val crypto = CarLifeSessionCrypto()
        val pubB64 = crypto.generateRsaPublicKeyBase64()
        val pubBytes = Base64.getDecoder().decode(pubB64)
        val pubKey = KeyFactory.getInstance("RSA").generatePublic(X509EncodedKeySpec(pubBytes))

        val seed = "01234567-89ab-cd".toByteArray(StandardCharsets.US_ASCII)
        val rsaEnc = Cipher.getInstance("RSA/ECB/PKCS1Padding").apply {
            init(Cipher.ENCRYPT_MODE, pubKey)
        }.doFinal(seed)

        crypto.acceptEncryptedSeed(Base64.getEncoder().encodeToString(rsaEnc))
        crypto.enable()
        assertTrue(crypto.isEnabled)

        val payload = "JY Cast CarLife 4.0 AES-128 test payload".toByteArray(StandardCharsets.UTF_8)
        val encrypted = crypto.outbound(payload)
        val decrypted = crypto.inbound(encrypted)
        assertArrayEquals(payload, decrypted)
    }

    @Test
    fun statisticInfoAndFeatureConfigMatchCarModeWireFormat() {
        val statBytes = CarLifeLoopbackSession.buildStatisticInfo("com.carcast.android-test", "2.1.1")
        val stat = CarLifeProtocol.parseProto(statBytes)
        org.junit.Assert.assertEquals("com.carcast.android-test", CarLifeProtocol.protoString(stat, 1))
        org.junit.Assert.assertEquals("2.1.1", CarLifeProtocol.protoString(stat, 2))
        org.junit.Assert.assertEquals(9L, CarLifeProtocol.protoInt(stat, 3))
        org.junit.Assert.assertEquals("29316498", CarLifeProtocol.protoString(stat, 4))
        org.junit.Assert.assertEquals(1L, CarLifeProtocol.protoInt(stat, 5))
        org.junit.Assert.assertEquals(0L, CarLifeProtocol.protoInt(stat, 6))
        org.junit.Assert.assertEquals(0L, CarLifeProtocol.protoInt(stat, 7))

        val featBytes = CarLifeLoopbackSession.buildFeatureConfigResponse()
        val feat = CarLifeProtocol.parseProto(featBytes)
        org.junit.Assert.assertEquals(2L, CarLifeProtocol.protoInt(feat, 1))
        org.junit.Assert.assertNotNull(feat[2]?.bytes)
    }
}
