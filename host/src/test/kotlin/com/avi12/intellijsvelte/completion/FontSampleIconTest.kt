package com.avi12.intellijsvelte.completion

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Font
import java.awt.geom.AffineTransform
import java.awt.geom.Rectangle2D

class FontSampleIconTest {
  private val box = Rectangle2D.Double(0.0, 3.0, 16.0, 10.0)

  @Test
  fun `fonts of very different metrics are drawn to the same box, centred on their ink`() {
    val plain = Font(Font.SERIF, Font.PLAIN, 12)
    val heavyAndTall =
      Font(Font.SANS_SERIF, Font.BOLD, 40).deriveFont(AffineTransform.getScaleInstance(1.0, 3.0))
    val wide = Font(Font.MONOSPACED, Font.PLAIN, 7).deriveFont(AffineTransform.getScaleInstance(4.0, 0.5))
    for (font in listOf(plain, heavyAndTall, wide)) {
      val ink = fontSampleShape(font, box).bounds2D
      assertEquals(box.centerX, ink.centerX, EPSILON, font.toString())
      assertEquals(box.centerY, ink.centerY, EPSILON, font.toString())
      val isFilling = Math.abs(ink.width - box.width) < EPSILON || Math.abs(ink.height - box.height) < EPSILON
      assertTrue(isFilling && ink.width <= box.width + EPSILON && ink.height <= box.height + EPSILON, "$font $ink")
    }
  }

  @Test
  fun `a font the machine lacks falls back to the default and still fills the box`() {
    val ink = fontSampleShape(Font("No Such Font Family 0xF00", Font.PLAIN, 1), box).bounds2D
    assertEquals(box.centerY, ink.centerY, EPSILON)
    assertTrue(ink.height > box.height / 2)
  }

  private companion object {
    const val EPSILON = 0.01
  }
}
