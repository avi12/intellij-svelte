package com.avi12.intellijsvelte.ui.paint.gaps

import com.avi12.intellijsvelte.ui.layout.boxes
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage

private const val WIDTH = 60
private const val HEIGHT = 20

class GapPainterTest {
  private fun painted(style: String): BufferedImage {
    val grid =
      laidOut(""""display":"grid","gridColumns":["20px","20px"],"gridRows":["20px"],"columnGap":20,$style""", *boxes(2))
    grid.at(WIDTH, HEIGHT)
    grid.panel.foreground = Color.BLUE
    val image = BufferedImage(WIDTH, HEIGHT, BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    GapPainter.paint(grid.panel, pen)
    pen.dispose()
    return image
  }

  private fun BufferedImage.colors(
    row: Int,
    vararg columns: Int
  ) = columns.map { Color(getRGB(it, row), true) }

  private val none = Color(0, 0, 0, 0)

  @Test
  fun `a line fills its width in the middle of the gap`() {
    val image = painted(""""columnRuleWidth":[4],"columnRuleStyle":["solid"],"columnRuleColor":["#ff0000"]""")
    assertEquals(listOf(none, Color.RED, Color.RED, none), image.colors(5, 27, 28, 31, 32))
  }

  @Test
  fun `a line with no color of its own is the text's, and a double one is hollow`() {
    val image = painted(""""columnRuleWidth":[6],"columnRuleStyle":["double"]""")
    assertEquals(listOf(Color.BLUE, none, Color.BLUE), image.colors(5, 27, 30, 32))
  }

  @Test
  fun `dashes leave holes`() {
    val image = painted(""""columnRuleWidth":[2],"columnRuleStyle":["dashed"]""")
    val seen = (0 until HEIGHT).map { image.colors(it, 30).single().alpha > 0 }.toSet()
    assertEquals(setOf(true, false), seen)
  }

  @Test
  fun `a panel with no rule draws nothing`() {
    assertEquals(listOf(none), painted(""""columnRuleWidth":[4]""").colors(5, 30))
  }
}
