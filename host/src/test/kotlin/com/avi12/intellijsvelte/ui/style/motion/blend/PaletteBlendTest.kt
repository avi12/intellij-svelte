package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.text.FontPalette
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private val DARK = JsonString("dark")

internal class PaletteBlendTest {
  @Test
  fun `one palette moves to another as a mix of both`() {
    val half = JsonBlend.blend(StyleKey.FONT_PALETTE, JsonString("light"), DARK, Mix(HALF_WAY))
    val mix = FontPalette.of(checkNotNull(half))?.mix
    assertEquals(listOf(false, true), listOf(mix?.from?.isForDark, mix?.to?.isForDark))
    assertEquals(HALF_WAY, mix?.mix?.share)
    assertEquals(DARK, JsonBlend.blend(StyleKey.FONT_PALETTE, JsonString("light"), DARK, Mix(1.0)))
  }

  @Test
  fun `a style with no palette starts from the one of the font`() {
    assertEquals(PaletteBlend.USUAL, Resting().of(StyleKey.FONT_PALETTE, DARK))
  }
}
