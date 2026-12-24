package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.paint.BLUE
import com.avi12.intellijsvelte.ui.paint.GREEN
import com.avi12.intellijsvelte.ui.paint.RED
import com.avi12.intellijsvelte.ui.paint.WHITE
import com.avi12.intellijsvelte.ui.paint.painted
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Rectangle
import java.awt.image.BufferedImage

class BorderPaintingTest {
  private fun border(
    style: String,
    width: Int = 6
  ) = painted("""{"borderWidth":$width,"borderStyle":"$style","borderColor":"#ff0000","backgroundColor":"#00ff00"}""")

  private fun colors(
    image: BufferedImage,
    y: Int,
    columns: IntRange = 10 until 30
  ) = columns.map { image.getRGB(it, y) }

  @Test
  fun `a solid border is as wide as it says and the background is inside it`() {
    val image = border("solid")
    assertEquals(WHITE, image.getRGB(9, 20))
    assertEquals(RED, image.getRGB(10, 20))
    assertEquals(RED, image.getRGB(15, 20))
    assertEquals(GREEN, image.getRGB(16, 20))
  }

  @Test
  fun `none and hidden take no room`() {
    for (style in listOf("none", "hidden")) {
      assertEquals(GREEN, border(style).getRGB(10, 10), style)
    }
  }

  @Test
  fun `a double border has a gap a third of it wide`() {
    val image = border("double")
    assertEquals(RED, image.getRGB(11, 20))
    assertEquals(GREEN, image.getRGB(12, 20))
    assertEquals(GREEN, image.getRGB(13, 20))
    assertEquals(RED, image.getRGB(14, 20))
  }

  @Test
  fun `dashes start and end with one, and the background shows between them`() {
    val image =
      painted(
        """{"borderTopWidth":4,"borderTopStyle":"dashed","borderColor":"#ff0000","backgroundColor":"#00ff00"}""",
        Rectangle(0, 10, 40, 20)
      )
    val top = colors(image, 12, 0 until 40)
    assertEquals(RED, top.first())
    assertEquals(RED, top.last())
    assertEquals(GREEN, top[9])
    assertEquals(GREEN, image.getRGB(2, 20))
  }

  @Test
  fun `dots are round and as wide as the border`() {
    val image =
      painted(
        """{"borderTopWidth":8,"borderTopStyle":"dotted","borderColor":"#ff0000"}""",
        Rectangle(0, 10, 40, 20)
      )
    assertEquals(RED, image.getRGB(4, 14))
    assertNotEquals(RED, image.getRGB(0, 10))
    assertEquals(WHITE, image.getRGB(12, 14))
  }

  @Test
  fun `an inset box is dark at the top left and an outset one at the bottom right`() {
    val inset = border("inset")
    val outset = border("outset")
    assertEquals(RED, inset.getRGB(28, 20))
    assertEquals(inset.getRGB(12, 20), outset.getRGB(28, 20))
    assertTrue((inset.getRGB(12, 20) shr 16 and 0xFF) < 200)
    assertEquals(RED, outset.getRGB(12, 20))
  }

  @Test
  fun `a groove is dark then light where a ridge is light then dark`() {
    val groove = border("groove")
    val ridge = border("ridge")
    assertEquals(RED, groove.getRGB(14, 20))
    assertEquals(RED, ridge.getRGB(11, 20))
    assertEquals(groove.getRGB(11, 20), ridge.getRGB(14, 20))
  }

  @Test
  fun `each side has its own width, style and color`() {
    val image =
      painted(
        """{"borderTopWidth":2,"borderTopColor":"#ff0000","borderLeftWidth":5,"borderLeftColor":"#0000ff",
          "borderLeftStyle":"solid","backgroundColor":"#00ff00"}"""
      )
    assertEquals(RED, image.getRGB(20, 11))
    assertEquals(GREEN, image.getRGB(20, 12))
    assertEquals(BLUE, image.getRGB(14, 25))
    assertEquals(GREEN, image.getRGB(29, 29))
  }

  @Test
  fun `rounded corners cut the background and the border alike`() {
    val image = painted("""{"borderWidth":3,"borderColor":"#ff0000","borderRadius":10,"backgroundColor":"#00ff00"}""")
    assertEquals(WHITE, image.getRGB(10, 10))
    assertEquals(RED, image.getRGB(20, 11))
    assertEquals(RED, image.getRGB(14, 14))
    assertEquals(GREEN, image.getRGB(20, 20))
  }

  @Test
  fun `a share of the box rounds it to an ellipse and one corner can be alone`() {
    val half = """{"x":{"amount":0.5,"isShare":true},"y":{"amount":0.5,"isShare":true}}"""
    val corners =
      listOf("TopLeft", "TopRight", "BottomRight", "BottomLeft").joinToString { """"border${it}Radius":$half""" }
    val round = painted("""{$corners,"backgroundColor":"#00ff00"}""")
    assertEquals(WHITE, round.getRGB(11, 11))
    assertEquals(WHITE, round.getRGB(28, 28))
    assertEquals(GREEN, round.getRGB(20, 12))
    val one = painted("""{"borderBottomRightRadius":$half,"backgroundColor":"#00ff00"}""")
    assertEquals(GREEN, one.getRGB(10, 10))
    assertEquals(WHITE, one.getRGB(29, 29))
  }

  @Test
  fun `a corner follows its shape`() {
    fun corner(shape: Double) =
      painted("""{"borderRadius":10,"cornerTopLeftShape":$shape,"backgroundColor":"#00ff00"}""")

    // On the straight line of a bevel, inside it for a curve that bends outward
    assertEquals(WHITE, corner(0.0).getRGB(13, 13))
    assertEquals(GREEN, corner(1.0).getRGB(14, 14))
    assertEquals(GREEN, corner(64.0).getRGB(10, 10))
    assertEquals(WHITE, corner(-64.0).getRGB(19, 19))
    assertEquals(WHITE, corner(-1.0).getRGB(16, 16))
    assertEquals(GREEN, corner(2.0).getRGB(12, 12))
  }

  @Test
  fun `a line along a bent corner stays as wide as it is`() {
    val image =
      painted(
        """{"borderRadius":10,"cornerTopLeftShape":0,"borderWidth":4,"borderColor":"#ff0000","backgroundColor":"#00ff00"}"""
      )
    // From the middle of the bevel five and a half pixels in along both sides are four across it
    assertEquals(RED, image.getRGB(16, 16))
    assertEquals(GREEN, image.getRGB(19, 19))
  }

  @Test
  fun `an outline goes round the box in the style of a border`() {
    val image =
      painted("""{"outlineWidth":6,"outlineStyle":"double","outlineColor":"#0000ff","backgroundColor":"#00ff00"}""")
    assertEquals(BLUE, image.getRGB(5, 20))
    assertEquals(WHITE, image.getRGB(7, 20))
    assertEquals(BLUE, image.getRGB(9, 20))
    assertEquals(GREEN, image.getRGB(10, 20))
  }

  @Test
  fun `currentcolor is the color of the text`() {
    val image = painted("""{"borderWidth":3,"borderColor":"currentcolor"}""")
    assertEquals(
      javax.swing
        .JPanel()
        .foreground.rgb,
      image.getRGB(11, 20)
    )
  }
}
