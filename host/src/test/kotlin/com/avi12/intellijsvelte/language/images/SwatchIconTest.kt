package com.avi12.intellijsvelte.language.images

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Test
import java.awt.image.BufferedImage

class SwatchIconTest {
  private val splitSwatch =
    """<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16">""" +
      """<rect x="2" y="2" width="6" height="12" fill="#ff0000" fill-opacity="0.50"/>""" +
      """<rect x="8" y="2" width="6" height="12" fill="#0000ff"/></svg>"""

  @Test
  fun `a split light and dark swatch is an icon of its own size that paints each half in its colour`() {
    val icon = ImageIcons.natural(ImageSource.Svg(splitSwatch))
    assertNotNull(icon)
    assertEquals(16, icon?.iconWidth)
    val image = BufferedImage(16, 16, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    try {
      icon?.paintIcon(null, graphics, 0, 0)
    } finally {
      graphics.dispose()
    }
    assertEquals(0, image.getRGB(0, 8) ushr 24)
    val left = image.getRGB(4, 8)
    val right = image.getRGB(11, 8)
    assertEquals(0xff0000, left and 0xffffff)
    assertEquals(true, (left ushr 24) in 0x7e..0x82)
    assertEquals(0x0000ff, right and 0xffffff)
    assertEquals(0xff, right ushr 24)
  }
}
