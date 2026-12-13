package com.avi12.intellijsvelte.language.images

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage

class SvgCurrentColorTest {
  private val square =
    """<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4" fill="currentColor"/></svg>"""

  private fun middle(drawing: VectorDrawing): Color {
    val image = BufferedImage(4, 4, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    try {
      drawing.draw(null, graphics, 4f, 4f)
    } finally {
      graphics.dispose()
    }
    return Color(image.getRGB(2, 2), true)
  }

  private fun brightness(color: Color) = color.red + color.green + color.blue

  @Test
  fun `currentColor is light under a dark scheme and dark under a light one`() {
    var foreground = Color(0xDF, 0xE1, 0xE5)
    val drawing = VectorDrawing(square, requireNotNull(parsedSvg(square))) { foreground }
    assertTrue(brightness(middle(drawing)) > 600, "light ink on a dark scheme")
    foreground = Color(0x08, 0x08, 0x08)
    assertTrue(brightness(middle(drawing)) < 60, "a scheme switch draws the cached icon again in the new colour")
  }

  @Test
  fun `a root that names its own color keeps it`() {
    val own = """<svg color="red" width="1"/>"""
    assertEquals(own, svgWithCurrentColor(own, Color.WHITE))
    assertEquals("""<svg color="#ffffff" width="1"/>""", svgWithCurrentColor("""<svg width="1"/>""", Color.WHITE))
  }
}
