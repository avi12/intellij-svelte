package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.effects.ColorStop
import com.avi12.intellijsvelte.ui.style.effects.Effects
import com.avi12.intellijsvelte.ui.style.effects.Measure
import com.avi12.intellijsvelte.ui.style.effects.StopLine
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.JPanel

private const val SIDE = 40
private const val RED = 0xFFFF0000.toInt()
private const val BLUE = 0xFF0000FF.toInt()
private const val WHITE = 0xFFFFFFFF.toInt()

class VisualsTest {
  private fun effects(json: String): Effects = Style.parse(JsonReader(json).readDocument()).effects

  // A clear 20px square in the middle of a white panel
  private fun painted(json: String): BufferedImage {
    val panel = EffectsPanel(null)
    panel.background = Color.WHITE
    panel.setSize(SIDE, SIDE)
    val child = JPanel()
    child.isOpaque = false
    child.setBounds(10, 10, 20, 20)
    panel.add(child)
    EffectsPainter.set(child, ElementPaint(effects(json), radius = 0, isTextOnly = false))
    val image = BufferedImage(SIDE, SIDE, BufferedImage.TYPE_INT_RGB)
    val pen = image.createGraphics()
    panel.paint(pen)
    pen.dispose()
    return image
  }

  private val solidRed = """"backgroundImage":["linear 180 0 #ff0000@- #ff0000@-"]"""

  @Test
  fun `unplaced stops are spaced evenly and never go back`() {
    val stops =
      listOf(
        ColorStop(RED, null),
        ColorStop(RED, null),
        ColorStop(BLUE, Measure(0.8, isShare = true)),
        ColorStop(BLUE, Measure(0.2, isShare = true))
      )
    assertEquals(listOf(0.0, 0.4, 0.8, 0.8), StopLine.of(stops, length = 100.0, scale = 1.0).positions)
  }

  @Test
  fun `a hard stop splits the box in two colors`() {
    val image = painted("""{"backgroundImage":["linear 90 0 #ff0000@0% #ff0000@50% #0000ff@50% #0000ff@100%"]}""")
    assertEquals(RED, image.getRGB(13, 20))
    assertEquals(BLUE, image.getRGB(27, 20))
    assertEquals(WHITE, image.getRGB(5, 20))
  }

  @Test
  fun `a picture is not tiled when it does not repeat`() {
    val json = """{$solidRed,"backgroundSize":["10 10"],"backgroundRepeat":["no-repeat"]}"""
    val image = painted(json)
    assertEquals(RED, image.getRGB(14, 14))
    assertEquals(WHITE, image.getRGB(25, 25))
  }

  @Test
  fun `a translation moves what is painted`() {
    val image = painted("""{$solidRed,"transform":["translate 10 0"]}""")
    assertEquals(WHITE, image.getRGB(13, 20))
    assertEquals(RED, image.getRGB(35, 20))
  }

  @Test
  fun `a filter changes the colors of the element`() {
    assertEquals(0xFF00FFFF.toInt(), painted("""{$solidRed,"filter":["invert 1"]}""").getRGB(20, 20))
  }
}
