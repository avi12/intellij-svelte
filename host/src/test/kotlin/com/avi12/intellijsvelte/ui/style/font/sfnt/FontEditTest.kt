package com.avi12.intellijsvelte.ui.style.font.sfnt

import com.avi12.intellijsvelte.ui.style.font.AxisLook
import com.avi12.intellijsvelte.ui.style.font.FontEdit
import com.avi12.intellijsvelte.ui.style.motion.blend.HALF_WAY
import com.avi12.intellijsvelte.ui.style.motion.blend.Mix
import com.avi12.intellijsvelte.ui.style.text.FontPalette
import com.avi12.intellijsvelte.ui.style.text.FontSettings
import com.avi12.intellijsvelte.ui.style.text.PaletteMix
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Canvas
import java.awt.Color
import java.awt.Font
import java.awt.RenderingHints
import java.awt.font.FontRenderContext
import java.awt.image.BufferedImage
import java.util.Base64

private const val SIZE = 100f

// A variable font of one bar (A), and of the same bar moved (B). At the weight 900 two of the four corners say they move,
// which takes the others along, and at 100 the bar is half as wide
private const val MOVING =
  "AAEAAAAMAIAAAwBAT1MvMkUgRCUAAAFIAAAAYGNtYXAADACVAAABtAAAADRmdmFyfPFpkgAAAyAAAAAkZ2x5ZjtHyX4AAAHwAAAA" +
    "KGd2YXJHEHlRAAADRAAAAFpoZWFkLxh2BgAAAMwAAAA2aGhlYQSAAZQAAAEEAAAAJGhtdHgEfgD6AAABqAAAAAxsb2NhAAwAFAAA" +
    "AegAAAAIbWF4cAAHAAsAAAEoAAAAIG5hbWXRkYyuAAACGAAAAOdwb3N0AAMAAAAAAwAAAAAgAAEAAAABAAA7QeNwXw889QADA+gA" +
    "AAAA51IZNQAAAADnUhk1AGQAAAD6ArwAAAADAAIAAAAAAAAAAQAAAyD/OAAAAfQAZABkAPoAAQAAAAAAAAAAAAAAAAAAAAMAAQAA" +
    "AAMABAABAAQAAQACAAAAAAAAAAAAAAAAAAEAAQADAX8BkAAFAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEA" +
    "AAAAAAAAAAAAAAA/Pz8/AAAAQQBCAyAAAAAAAyAAyAAAAAAAAAAAAAAAAAAAACAAAAH0AAABLABkAV4AlgAAAAIAAAADAAAAFAAD" +
    "AAEAAAAUAAQAIAAAAAQABAABAAAAQv//AAAAQf///8AAAQAAAAAAAAAAAAwAFAABAGQAAADIArwAAwAAMxEzEWRkArz9RP//AJYA" +
    "AAD6ArwABgABMgAAAAAOAK4AAQAAAAAAAQAEAAAAAQAAAAAAAgAHAAQAAQAAAAAAAwABAAsAAQAAAAAABAAEAAAAAQAAAAAABQAB" +
    "AAwAAQAAAAAABgAEAAAAAQAAAAABAAAGAA0AAwABBAkAAQAIABMAAwABBAkAAgAOABsAAwABBAkAAwACACkAAwABBAkABAAIABMA" +
    "AwABBAkABQACACsAAwABBAkABgAIABMAAwABBAkBAAAMAC1Nb3ZlUmVndWxhcm0xV2VpZ2h0AE0AbwB2AGUAUgBlAGcAdQBsAGEA" +
    "cgBtADEAVwBlAGkAZwBoAHQAAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAABAAAgABABQAAAAId2dodABkAAAB" +
    "kAAAA4QAAAAAAQAAAQAAAAEAAQAAABwAAwAAAAAAHgAAAAAAFQAeQACAAgAOAAsAAAAJoADAAAYFAgEBAQEBQQEsASyAQAEsgYUA" +
    "gQPOzgDOgYeAAQAIAAgAAAABZABAAZCBhAAAAA=="

// A color font whose A is red, then blue, and in its palette for the dark green, then yellow
private const val COLORED =
  "AAEAAAAMAIAAAwBAQ09MUgAHACcAAAM8AAAAHENQQUwBAwJPAAADWAAAADRPUy8yRSBGKQAAAUgAAABgY21hcAAMAJQAAAG0AAAA" +
    "NGdseWbOekgOAAAB9AAAAE5oZWFkMT51eAAAAMwAAAA2aGhlYQamAvAAAAEEAAAAJGhtdHgFeAAyAAABqAAAAApsb2NhADQAGgAA" +
    "AegAAAAKbWF4cAAGAAYAAAEoAAAAIG5hbWULzlj8AAACRAAAAMNwb3N0XY4HhAAAAwgAAAAyAAEAAAABAACnsDBqXw889QADA+gA" +
    "AAAA51IY7gAAAADnUhjuADIAAANSArwAAAADAAIAAAAAAAAAAQAAAyD/OAAAA4QAMgAyA1IAAQAAAAAAAAAAAAAAAAAAAAEAAQAA" +
    "AAQABAABAAAAAAACAAAAAAAAAAAAAAAAAAAAAAADA4QBkAAFAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEA" +
    "AAAAAAAAAAAAAAA/Pz8/AAAAQQBBAyAAAAAAAyAAyAAAAAAAAAAAAAAAAAAAACAAAAOEAAAAMgAyAcIAAAAAAAIAAAADAAAAFAAD" +
    "AAEAAAAUAAQAIAAAAAQABAABAAAAQf//AAAAQf///8AAAQAAAAAAAAAAAA0AGgAnAAAAAQAyAAADUgK8AAMAADMRIREyAyACvP1E" +
    "AAABADIAAAHCArwAAwAAMxEhETIBkAK8/UQAAAEBwgAAA1ICvAADAAAhESERAcIBkAK8/UQAAAAAAAwAlgABAAAAAAABAAUAAAAB" +
    "AAAAAAACAAcABQABAAAAAAADAAIADAABAAAAAAAEAAUAAAABAAAAAAAFAAEADgABAAAAAAAGAAUAAAADAAEECQABAAoADwADAAEE" +
    "CQACAA4AGQADAAEECQADAAQAJwADAAEECQAEAAoADwADAAEECQAFAAIAKwADAAEECQAGAAoAD1RpbnQwUmVndWxhcnQwMQBUAGkA" +
    "bgB0ADAAUgBlAGcAdQBsAGEAcgB0ADAAMQAAAgAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAJAECAQMDQS4wA0Eu" +
    "MQAAAAAAAQAAAA4AAAAUAAIAAQAAAAIAAgAAAAMAAQABAAIAAgAEAAAAHAAAAAIAAAAsAAAAAAAAAAAAAP///wAA/wD/AP8A////" +
    "AAAAAQAAAAI="

internal class FontEditTest {
  private val context = FontRenderContext(null, true, true)

  private fun font(
    written: String,
    edit: FontEdit
  ): Font {
    val bytes = edit.apply(Base64.getDecoder().decode(written), "Font $edit")
    return Font.createFont(Font.TRUETYPE_FONT, bytes.inputStream()).deriveFont(SIZE)
  }

  /** Where the letter starts, how wide it is and how far the next one is, in hundredths of its size. */
  private fun measures(
    letter: String,
    weight: Double
  ): List<Int> {
    val glyphs = font(MOVING, FontEdit(mapOf("wght" to weight))).createGlyphVector(context, letter)
    val bounds = glyphs.getGlyphOutline(0).bounds2D
    return listOf(bounds.x, bounds.width, glyphs.getGlyphPosition(1).x).map { Math.round(it).toInt() }
  }

  @Test
  fun `a weight moves the outline and the width of a letter`() {
    assertEquals(listOf(10, 10, 30), measures("A", 400.0))
    assertEquals(listOf(40, 10, 60), measures("A", 900.0))
    assertEquals(listOf(25, 10, 45), measures("A", 650.0))
    assertEquals(listOf(10, 5, 25), measures("A", 100.0))
    assertEquals(listOf(40, 10, 60), measures("A", 5000.0))
  }

  @Test
  fun `one font at two weights is measured as two`() {
    val widths =
      listOf(400.0, 900.0).map { weight ->
        Canvas().getFontMetrics(font(MOVING, FontEdit(mapOf("wght" to weight)))).stringWidth("A")
      }
    assertEquals(listOf(30, 60), widths)
  }

  @Test
  fun `a letter made of another moves with it`() {
    assertEquals(listOf(15, 10, 35), measures("B", 400.0))
    assertEquals(listOf(55, 10, 75), measures("B", 900.0))
  }

  @Test
  fun `only the axes a font has are asked for`() {
    val settings = FontSettings(variations = mapOf("wght" to 300.0, "GRAD" to 5.0), width = 75.0)
    val edit = FontEdit.of(settings, AxisLook(700.0, 13.0), setOf("wght", "opsz"))
    assertEquals(mapOf("wght" to 300.0, "opsz" to 13.0), edit.axes)
  }

  private fun colorsOf(palette: FontPalette?): List<Color> {
    val image = BufferedImage(SIZE.toInt(), SIZE.toInt(), BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    pen.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON)
    pen.font = font(COLORED, FontEdit(palette = palette))
    pen.drawString("A", 0, SIZE.toInt() - 1)
    pen.dispose()
    return listOf(25, 65).map { Color(image.getRGB(it, SIZE.toInt() / 2 + 10)) }
  }

  @Test
  fun `a palette of a color font is its first one`() {
    assertEquals(listOf(Color.RED, Color.BLUE), colorsOf(null))
    assertEquals(listOf(Color.GREEN, Color.YELLOW), colorsOf(FontPalette(index = 1)))
    assertEquals(listOf(Color.GREEN, Color.YELLOW), colorsOf(FontPalette(index = null, isForDark = true)))
    val changed = FontPalette(index = 0, colors = mapOf(1 to Color.MAGENTA.rgb))
    assertEquals(listOf(Color.RED, Color.MAGENTA), colorsOf(changed))
  }

  @Test
  fun `two palettes are mixed`() {
    val mixed = PaletteMix(FontPalette(index = 0), FontPalette(index = 1), Mix(HALF_WAY))
    assertEquals(listOf(Color(128, 128, 0), Color(128, 128, 128)), colorsOf(FontPalette(index = null, mix = mixed)))
  }
}
