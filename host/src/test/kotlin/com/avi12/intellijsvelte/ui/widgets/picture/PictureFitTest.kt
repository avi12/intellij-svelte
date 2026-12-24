package com.avi12.intellijsvelte.ui.widgets.picture

import com.avi12.intellijsvelte.language.images.ImageSource
import com.avi12.intellijsvelte.ui.paint.BLUE
import com.avi12.intellijsvelte.ui.paint.RED
import com.avi12.intellijsvelte.ui.paint.pictureOf
import com.avi12.intellijsvelte.ui.paint.styleOf
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.image.BufferedImage

private const val CLEAR = 0

// Red on its left half and blue on its right
private const val HALVES =
  """<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="20" height="20" fill="red"/>""" +
    """<rect x="20" width="20" height="20" fill="blue"/></svg>"""

class PictureFitTest {
  private fun drawn(
    json: String,
    svg: String = HALVES
  ): BufferedImage {
    val picture = ScaledPicture()
    picture.source = ImageSource.Svg(svg)
    picture.picture = picture.picture.paintedAs(styleOf(json))
    picture.setSize(40, 40)
    return pictureOf(picture)
  }

  @Test
  fun `a picture fills, fits in, covers or keeps its size in the box`() {
    val filled = drawn("""{"objectFit":"fill"}""")
    assertEquals(RED, filled.getRGB(5, 38))
    val contained = drawn("""{"objectFit":"contain"}""")
    assertEquals(CLEAR, contained.getRGB(5, 5))
    assertEquals(RED, contained.getRGB(5, 20))
    val covering = drawn("""{"objectFit":"cover"}""")
    assertEquals(RED, covering.getRGB(1, 1))
    assertEquals(BLUE, covering.getRGB(38, 38))
  }

  @Test
  fun `the position moves the picture and the view box shows a part of it`() {
    val corner = """{"x":{"amount":0,"isShare":true},"y":{"amount":0,"isShare":true}}"""
    val top = drawn("""{"objectFit":"contain","objectPosition":$corner}""")
    assertEquals(RED, top.getRGB(5, 5))
    assertEquals(CLEAR, top.getRGB(5, 25))
    val zero = """{"amount":0,"isShare":false}"""
    val half = """{"amount":0.5,"isShare":true}"""
    val view = """{"kind":"inset","top":$zero,"right":$zero,"bottom":$zero,"left":$half,"corners":null}"""
    val part = drawn("""{"objectFit":"fill","objectViewBox":$view}""")
    assertEquals(BLUE, part.getRGB(1, 1))
    assertEquals(BLUE, part.getRGB(38, 38))
  }

  @Test
  fun `the padding is around the picture`() {
    val picture = ScaledPicture()
    picture.source = ImageSource.Svg(HALVES)
    picture.border = javax.swing.border.EmptyBorder(4, 10, 4, 10)
    picture.setSize(40, 40)
    val image = pictureOf(picture)
    assertEquals(CLEAR, image.getRGB(5, 8))
    assertEquals(RED, image.getRGB(12, 8))
    assertEquals(18, picture.preferredSize.height)
  }

  @Test
  fun `a stylesheet paints what the SVG leaves open`() {
    val open = """<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40"/></svg>"""
    assertEquals(BLUE, drawn("""{"fill":"#0000ff"}""", open).getRGB(20, 20))
    val said = open.replace("<rect", """<rect fill="red"""")
    assertEquals(RED, drawn("""{"fill":"#0000ff"}""", said).getRGB(20, 20))
    val text = drawn("""{"fill":"currentcolor","color":"#ff0000"}""", open)
    assertEquals(RED, text.getRGB(20, 20))
    val lined = drawn("""{"fill":"none","stroke":"#ff0000","strokeWidth":"8"}""", open)
    assertEquals(RED, lined.getRGB(2, 20))
    assertEquals(CLEAR, lined.getRGB(20, 20))
  }
}
