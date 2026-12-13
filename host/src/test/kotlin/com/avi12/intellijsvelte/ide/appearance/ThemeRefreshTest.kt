package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.language.images.VectorDrawing
import com.avi12.intellijsvelte.language.images.parsedSvg
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage

class ThemeRefreshTest {
  private val light = Color(0xDF, 0xE1, 0xE5)
  private val dark = Color(0x08, 0x08, 0x08)

  // One of each kind of picture the plugin sends as SVG: an unstamped currentColor icon and a stamped one
  private val unstamped =
    """<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="currentColor"/></svg>"""
  private val stamped =
    """<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" color="#dfe1e5"><rect width="8" height="8" fill="currentColor"/></svg>"""

  private fun inkOf(
    svg: String,
    scheme: Color
  ): Int {
    val drawing = VectorDrawing(svg, requireNotNull(parsedSvg(svg))) { scheme }
    val image = BufferedImage(8, 8, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    try {
      drawing.draw(null, graphics, 8f, 8f)
    } finally {
      graphics.dispose()
    }
    val pixel = Color(image.getRGB(4, 4), true)
    return pixel.red + pixel.green + pixel.blue
  }

  @Test
  fun `an unstamped svg follows the active scheme and a stamped one keeps the colour the app resolved`() {
    assertTrue(inkOf(unstamped, light) > 600)
    assertTrue(inkOf(unstamped, dark) < 60)
    assertTrue(inkOf(stamped, dark) > 600, "stamped by the app for the scheme it asked about")
  }

  @Test
  fun `every kind of source the app sends is listed here, so a new one fails this test until it is routed`() {
    val kinds = ImageSource::class.sealedSubclasses.map { it.simpleName }.toSet()
    assertEquals(setOf("Svg", "Png", "Text"), kinds)
  }

  @Test
  fun `a theme change drops the drawings and asks every open project again`() {
    var forgotten = 0
    val asked = mutableListOf<String>()
    refreshPreviewsForTheme(projects = emptyList(), forgetDrawings = { forgotten++ }, askAgain = { asked += "x" })
    assertEquals(1, forgotten)
    assertTrue(asked.isEmpty())
  }

  @Test
  fun `the cursor move picture the app sends for the inline preview draws in its stamped colour`() {
    val vertical = "M12 2 V22 M12 2 L8 6 M12 2 L16 6 M12 22 L8 18 M12 22 L16 18"
    val svg =
      """<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" color="#dfe1e5" """ +
        """fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">""" +
        """<path d="$vertical M2 12 H22 M2 12 L6 8 M2 12 L6 16 M22 12 L18 8 M22 12 L18 16"/></svg>"""
    val drawing = VectorDrawing(svg, requireNotNull(parsedSvg(svg))) { dark }
    val image = BufferedImage(14, 14, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    try {
      drawing.draw(null, graphics, 14f, 14f)
    } finally {
      graphics.dispose()
    }
    val drawn =
      (0 until 14)
        .flatMap { row -> (0 until 14).map { column -> Color(image.getRGB(column, row), true) } }
        .filter { it.alpha > 0x80 }
    assertTrue(drawn.isNotEmpty(), "the cursor is drawn")
    assertTrue(drawn.all { it.red + it.green + it.blue > 600 }, "ink is ${drawn.firstOrNull()}")
  }
}
