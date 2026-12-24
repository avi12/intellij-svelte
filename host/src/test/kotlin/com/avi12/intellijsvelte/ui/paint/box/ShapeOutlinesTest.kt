package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.paint.GREEN
import com.avi12.intellijsvelte.ui.paint.RED
import com.avi12.intellijsvelte.ui.paint.WHITE
import com.avi12.intellijsvelte.ui.paint.painted
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

private fun px(amount: Int) = """{"amount":$amount,"isShare":false}"""

private fun share(amount: Double) = """{"amount":$amount,"isShare":true}"""

private fun point(
  x: String,
  y: String
) = """{"x":$x,"y":$y}"""

class ShapeOutlinesTest {
  private fun cut(
    shape: String,
    box: String = ""
  ) = painted("""{"clipPath":{"shape":$shape$box},"backgroundColor":"#00ff00"}""")

  @Test
  fun `an inset leaves what is inside its sides`() {
    val image =
      cut("""{"kind":"inset","top":${px(5)},"right":${px(0)},"bottom":${share(0.25)},"left":${px(5)},"corners":null}""")
    assertEquals(WHITE, image.getRGB(14, 20))
    assertEquals(GREEN, image.getRGB(15, 15))
    assertEquals(GREEN, image.getRGB(29, 24))
    assertEquals(WHITE, image.getRGB(20, 26))
  }

  @Test
  fun `a circle reaches to the nearest side and an ellipse to each`() {
    val center = point(share(0.5), share(0.5))
    val circle = cut("""{"kind":"circle","radii":["closest-side"],"center":$center}""")
    assertEquals(GREEN, circle.getRGB(20, 11))
    assertEquals(WHITE, circle.getRGB(11, 11))
    val ellipse = cut("""{"kind":"ellipse","radii":[${px(10)},${px(4)}],"center":$center}""")
    assertEquals(GREEN, ellipse.getRGB(12, 20))
    assertEquals(WHITE, ellipse.getRGB(20, 14))
  }

  @Test
  fun `a polygon keeps its points and a hole its rule`() {
    val corners = listOf(point(px(0), px(0)), point(share(1.0), px(0)), point(px(0), share(1.0)))
    val triangle = cut("""{"kind":"polygon","isEvenOdd":false,"round":0,"points":$corners}""")
    assertEquals(GREEN, triangle.getRGB(12, 12))
    assertEquals(WHITE, triangle.getRGB(27, 27))
  }

  @Test
  fun `a path has lines, curves and arcs`() {
    fun command(
      op: String,
      to: String,
      more: String = ""
    ) = """{"op":"$op","to":$to$more}"""

    val half =
      listOf(
        command("move", point(px(0), px(10))),
        command(
          "arc",
          point(px(20), px(10)),
          ""","radii":${point(px(10), px(10))},"rotation":0,"isLarge":false,"isClockwise":true"""
        ),
        """{"op":"close"}"""
      )
    val image = cut("""{"kind":"path","isEvenOdd":false,"commands":$half}""")
    assertEquals(GREEN, image.getRGB(20, 12))
    assertEquals(WHITE, image.getRGB(20, 25))
    assertEquals(WHITE, image.getRGB(11, 11))
  }

  @Test
  fun `a box alone cuts to it, and a border can follow a shape`() {
    val image =
      painted(
        """{"clipPath":{"box":"padding-box"},"borderWidth":4,"borderColor":"#ff0000","backgroundColor":"#00ff00"}"""
      )
    assertEquals(WHITE, image.getRGB(12, 20))
    assertEquals(GREEN, image.getRGB(15, 20))
    val center = point(share(0.5), share(0.5))
    val shape = """{"shape":{"kind":"circle","radii":["closest-side"],"center":$center},"box":"half-border-box"}"""
    val round =
      painted("""{"borderShape":[$shape],"borderWidth":4,"borderColor":"#ff0000","backgroundColor":"#00ff00"}""")
    assertEquals(RED, round.getRGB(20, 11))
    assertEquals(GREEN, round.getRGB(20, 20))
    assertEquals(WHITE, round.getRGB(11, 11))
  }
}
