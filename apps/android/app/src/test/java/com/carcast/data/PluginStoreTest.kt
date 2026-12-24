package com.carcast.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.file.Files
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

class PluginStoreTest {

    @Test
    fun installsManifestJsonPluginCleanly() {
        val dir = Files.createTempDirectory("jycast_plugin_json").toFile()
        try {
            val store = PluginStore(dir)
            val raw = """
                {
                  "id": "home-jellyfin",
                  "name": "家庭影院",
                  "subtitle": "NAS Jellyfin",
                  "url": "http://192.168.1.2:8096",
                  "openMode": "embed",
                  "color": "#6b21d9",
                  "icon": "film"
                }
            """.trimIndent()
            val widget = store.installFromJson(raw, nextOrder = 3)
            assertEquals("home-jellyfin", widget.id)
            assertEquals("link", widget.type)
            assertEquals("家庭影院", widget.title)
            assertEquals("embed", widget.openMode)
            assertEquals("film", widget.icon)
            assertEquals(3, widget.order)
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test
    fun installsZipPluginWithManifestAndUninstallsCleanly() {
        val dir = Files.createTempDirectory("jycast_plugin_zip").toFile()
        try {
            val store = PluginStore(dir)
            val baos = ByteArrayOutputStream()
            ZipOutputStream(baos).use { zos ->
                zos.putNextEntry(ZipEntry("manifest.json"))
                zos.write("""{"name":"车机仪表盘","subtitle":"本地离线","entry":"app.html","color":"#10b981","icon":"code"}""".toByteArray())
                zos.closeEntry()
                zos.putNextEntry(ZipEntry("app.html"))
                zos.write("<html><body>Hello Plugin</body></html>".toByteArray())
                zos.closeEntry()
            }

            val widget = store.installFromZip(ByteArrayInputStream(baos.toByteArray()), "dash.zip", nextOrder = 2)
            assertEquals("plugin", widget.type)
            assertEquals("车机仪表盘", widget.title)
            assertEquals("app.html", widget.url)
            assertNotNull(widget.pluginId)
            val pluginFolder = store.pluginDir(widget.pluginId!!)!!
            assertTrue(File(pluginFolder, "app.html").exists())

            assertTrue(store.uninstallPlugin(widget.pluginId!!))
            assertFalse(pluginFolder.exists())
        } finally {
            dir.deleteRecursively()
        }
    }

    @Test(expected = SecurityException::class)
    fun rejectsZipSlipPathTraversal() {
        val dir = Files.createTempDirectory("jycast_plugin_slip").toFile()
        try {
            val store = PluginStore(dir)
            val baos = ByteArrayOutputStream()
            ZipOutputStream(baos).use { zos ->
                zos.putNextEntry(ZipEntry("../../evil.txt"))
                zos.write("pwned".toByteArray())
                zos.closeEntry()
            }
            store.installFromZip(ByteArrayInputStream(baos.toByteArray()), "evil.zip", nextOrder = 1)
        } finally {
            dir.deleteRecursively()
        }
    }
}
