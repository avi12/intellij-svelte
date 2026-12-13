package com.avi12.intellijsvelte.gutter

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotNull
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.Icon

class GutterSwatchTest {
  private fun swatch(json: String) = swatchOf(JsonReader(json).readDocument())

  private fun painted(
    icon: Icon,
    scale: Double = 1.0
  ): BufferedImage {
    val side = (icon.iconWidth * scale).toInt()
    val image = BufferedImage(side, side, BufferedImage.TYPE_INT_ARGB)
    val graphics = image.createGraphics()
    try {
      graphics.scale(scale, scale)
      icon.paintIcon(null, graphics, 0, 0)
    } finally {
      graphics.dispose()
    }
    return image
  }

  @Test
  fun `two colours split one square, the first on the left`() {
    val icon = swatch("""{"colors":["#ff0000","#0000ffff"]}""")
    assertNotNull(icon)
    val square = requireNotNull(icon)
    assertEquals(square.iconWidth, square.iconHeight)
    assertEquals(swatchIcon(listOf(Color.RED))?.iconWidth, square.iconWidth)
    val image = painted(square)
    val middle = square.iconHeight / 2
    assertEquals(0xff0000, image.getRGB(square.iconWidth / 4, middle) and RGB)
    assertEquals(0x0000ff, image.getRGB(square.iconWidth * 3 / 4, middle) and RGB)
  }

  @Test
  fun `one colour is a plain swatch, and a colour that is not hex is none`() {
    val one = requireNotNull(swatch("""{"colors":["#00ff00"]}"""))
    val image = painted(one)
    assertEquals(0x00ff00, image.getRGB(one.iconWidth / 2, one.iconHeight / 2) and RGB)
    assertNull(swatch("""{"colors":["green"]}"""))
    assertNull(swatch("""{"colors":[]}"""))
    assertNull(swatch(""""AllIcons.General.Web""""))
  }

  @Test
  fun `the columns meet on whole device pixels at any scale`() {
    for (scale in listOf(1.0, 1.25, 1.5, 2.0)) {
      for (count in listOf(2, 3)) {
        val columns = (0 until count).map { swatchColumn(it, count, SIDE, scale) }
        assertEquals(0.0, columns.first().start)
        assertEquals(SIDE.toDouble(), columns.last().endInclusive, 1e-9)
        columns.zipWithNext().forEach { (left, right) -> assertEquals(left.endInclusive, right.start) }
        columns.forEach { column ->
          val device = column.start * scale
          assertTrue(device == Math.rint(device), "$scale $count ${column.start}")
        }
      }
    }
  }

  private companion object {
    const val RGB = 0xffffff
    const val SIDE = 12
  }
}
