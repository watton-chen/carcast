package com.carcast.ui

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class Pixel3DIconMappingTest {

    @Test
    fun mobileQuickAndMainGlyphsMapToStrictlyUnique3DAssets() {
        val coreGlyphs = listOf(
            JiyueGlyph.CAR,
            JiyueGlyph.VIRTUAL_SCREEN,
            JiyueGlyph.MIRROR_CAST,
            JiyueGlyph.MEDIA,
            JiyueGlyph.QUALITY,
            JiyueGlyph.SPEAKER,
            JiyueGlyph.MOON,
            JiyueGlyph.PORTAL,
        )
        val mapped = coreGlyphs.map { glyph ->
            val asset = glyphToPixel3DAsset(glyph)
            assertNotNull("Expected dedicated 3D asset for $glyph", asset)
            assertTrue("Expected .webp asset for $glyph, got $asset", asset!!.endsWith(".webp"))
            asset
        }
        assertEquals(
            "Every mobile 3D theme glyph must map to a unique asset (no duplicates)",
            coreGlyphs.size,
            mapped.toSet().size,
        )
    }
}
