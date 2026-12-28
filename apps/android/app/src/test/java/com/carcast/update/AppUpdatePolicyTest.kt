package com.carcast.update

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AppUpdatePolicyTest {

    private val validHash = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"

    private fun sampleManifestJson(
        versionCode: Int = 2504,
        versionName: String = "2.5.4",
        sha256: String = validHash,
        forceUpdate: Boolean = false
    ): String = """
        {
          "schemaVersion": 1,
          "channel": "stable",
          "versionCode": $versionCode,
          "versionName": "$versionName",
          "tag": "v$versionName",
          "publishedAt": "2026-12-28T13:00:00Z",
          "forceUpdate": $forceUpdate,
          "releaseNotes": "1. 优化连接速度\n2. 新增应用内更新",
          "unknownFutureField": { "nested": true },
          "android": {
            "apkName": "JYCast-v$versionName-release.apk",
            "apkUrl": "https://github.com/watton-chen/carcast/releases/download/v$versionName/JYCast-v$versionName-release.apk",
            "mirrorUrls": [
              "https://ghfast.top/https://github.com/watton-chen/carcast/releases/download/v$versionName/JYCast-v$versionName-release.apk"
            ],
            "sha256": "$sha256",
            "sizeBytes": 16500000,
            "abi": "arm64-v8a"
          }
        }
    """.trimIndent()

    @Test
    fun parseManifestJson_parsesValidManifestWithUnknownFields() {
        val m = AppUpdatePolicy.parseManifestJson(sampleManifestJson())
        assertNotNull(m)
        assertEquals(2504, m!!.versionCode)
        assertEquals("2.5.4", m.versionName)
        assertEquals(validHash, m.android!!.sha256)
    }

    @Test
    fun parseManifestJson_rejectsMissingOrInvalidSha256() {
        assertNull(AppUpdatePolicy.parseManifestJson(sampleManifestJson(sha256 = "")))
        assertNull(AppUpdatePolicy.parseManifestJson(sampleManifestJson(sha256 = "not-a-valid-hash")))
        assertNull(AppUpdatePolicy.parseManifestJson("{}"))
    }

    @Test
    fun hasUpdate_respectsVersionCodeIgnoredAndForceFlags() {
        val manifest = AppUpdatePolicy.parseManifestJson(sampleManifestJson(versionCode = 2504))!!
        assertTrue(AppUpdatePolicy.hasUpdate(2503, manifest, ignoredVersionCode = 0, manualCheck = false))
        assertFalse(AppUpdatePolicy.hasUpdate(2504, manifest, ignoredVersionCode = 0, manualCheck = true))
        assertFalse(AppUpdatePolicy.hasUpdate(2505, manifest, ignoredVersionCode = 0, manualCheck = true))

        // 自动检测尊重忽略版本；手动点击仍允许展示更新
        assertFalse(AppUpdatePolicy.hasUpdate(2503, manifest, ignoredVersionCode = 2504, manualCheck = false))
        assertTrue(AppUpdatePolicy.hasUpdate(2503, manifest, ignoredVersionCode = 2504, manualCheck = true))

        val forced = AppUpdatePolicy.parseManifestJson(sampleManifestJson(versionCode = 2504, forceUpdate = true))!!
        assertTrue(AppUpdatePolicy.hasUpdate(2503, forced, ignoredVersionCode = 2504, manualCheck = false))
    }

    @Test
    fun shouldAutoCheck_enforces12HourWindow() {
        val now = 1_700_000_000_000L
        assertTrue(AppUpdatePolicy.shouldAutoCheck(0L, now))
        assertFalse(AppUpdatePolicy.shouldAutoCheck(now - 3600_000L, now))
        assertTrue(AppUpdatePolicy.shouldAutoCheck(now - AppUpdatePolicy.AUTO_CHECK_INTERVAL_MS, now))
    }

    @Test
    fun urlChains_prioritizeCustomMirrorBeforeBuiltinsAndDirect() {
        val manifest = AppUpdatePolicy.parseManifestJson(sampleManifestJson())!!

        val manifestUrls = AppUpdatePolicy.buildManifestUrlChain("https://cdn.example.com/jycast")
        assertEquals("https://cdn.example.com/jycast/update.json", manifestUrls.first())
        assertEquals(AppUpdatePolicy.DIRECT_MANIFEST_URL, manifestUrls.last())

        val apkUrls = AppUpdatePolicy.buildApkUrlChain(manifest, "https://cdn.example.com/jycast/update.json")
        assertEquals("https://cdn.example.com/jycast/JYCast-v2.5.4-release.apk", apkUrls.first())
        assertEquals(manifest.android!!.apkUrl, apkUrls.last())
        assertTrue(apkUrls.size >= 3)
    }

    @Test
    fun verifySha256Hex_isCaseInsensitiveAndRejectsTampering() {
        assertTrue(AppUpdatePolicy.verifySha256Hex(validHash, validHash.uppercase()))
        assertFalse(AppUpdatePolicy.verifySha256Hex(validHash, validHash.replace('0', '1')))
        assertFalse(AppUpdatePolicy.verifySha256Hex("", validHash))
    }

    @Test
    fun isStaleApkFile_identifiesOldApksAndPartsOnly() {
        assertTrue(AppUpdatePolicy.isStaleApkFile("jycast-2503.apk", 2503))
        assertTrue(AppUpdatePolicy.isStaleApkFile("jycast-2501.apk", 2503))
        assertTrue(AppUpdatePolicy.isStaleApkFile("jycast-2504.apk.part", 2503))
        assertFalse(AppUpdatePolicy.isStaleApkFile("jycast-2504.apk", 2503))
    }
}
