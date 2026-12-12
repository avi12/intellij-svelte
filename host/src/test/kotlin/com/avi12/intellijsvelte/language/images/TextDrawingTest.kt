package com.avi12.intellijsvelte.language.images

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.image.BufferedImage

class TextDrawingTest {
  private fun painted(
    source: ImageSource,
    size: Int
  ): BufferedImage {
    val image = BufferedImage(size, size, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    try {
      ImageIcons.icon(source, size.toFloat(), size.toFloat()).paintIcon(null, graphics, 0, 0)
    } finally {
      graphics.dispose()
    }
    return image
  }

  private fun inked(image: BufferedImage): List<Int> =
    (0 until image.width).flatMap { x -> (0 until image.height).map { y -> image.getRGB(x, y) } }.filter {
      it ushr 24 !=
        0
    }

  @Test
  fun `a glyph draws ink at the height of an inlay, in the color it names`() {
    val glyph = ImageSource.Text("W", ImageSource.Typeset("Dialog", null, "#ff0000", null))
    val ink = inked(painted(glyph, 16))
    assertTrue(ink.isNotEmpty(), "the glyph left the picture empty")
    assertTrue(ink.all { (it shr 16) and 0xff == 0xff && (it shr 8) and 0xff == 0 }, "every inked pixel is red")
  }

  @Test
  fun `a font file that cannot be read falls back to the family`() {
    val typeset = ImageSource.Typeset("Dialog", "C:/does/not/exist.ttf", "#00ff00", null)
    assertTrue(inked(painted(ImageSource.Text("W", typeset), 16)).isNotEmpty())
  }

  @Test
  fun `a label is as wide as its text and a glyph is square`() {
    val glyph = ImageIcons.natural(ImageSource.Text("W", ImageSource.Typeset("Dialog", null, "#000000", null)))
    val label =
      ImageIcons.natural(
        ImageSource.Text("4.5:1 contrast", ImageSource.Typeset("Dialog", null, "#000000", null))
      )
    assertEquals(glyph?.iconWidth, glyph?.iconHeight)
    assertTrue((label?.iconWidth ?: 0) > (label?.iconHeight ?: 0))
  }
}
