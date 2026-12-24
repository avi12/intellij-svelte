package com.avi12.intellijsvelte.ui.paint.space

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import com.avi12.intellijsvelte.ui.paint.effects.ElementPaint
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.JPanel

private const val SIDE = 200

/** A red box of 20 by 10 px at the corner of a panel of 200 px, painted where its way has it. */
@ExtendWith(OnUiThread::class)
class AlongPathTest {
  private fun redIn(style: String): Set<Pair<Int, Int>> {
    val panel = EffectsPanel(null).apply { setSize(SIDE, SIDE) }
    val box = JPanel().apply { setBounds(0, 0, 20, 10) }
    box.background = Color.RED
    panel.add(box)
    val effects = Style.parse(JsonReader(style).readDocument()).effects
    EffectsPainter.set(box, ElementPaint(effects))
    val picture = BufferedImage(SIDE, SIDE, BufferedImage.TYPE_INT_ARGB)
    picture.createGraphics().run {
      panel.paint(this)
      dispose()
    }
    val places = (0 until SIDE).flatMap { x -> (0 until SIDE).map { y -> x to y } }
    return places.filter { (x, y) -> picture.getRGB(x, y) == Color.RED.rgb }.toSet()
  }

  private fun assertBox(
    across: IntRange,
    down: IntRange,
    style: String
  ) {
    val red = redIn(style)
    assertEquals(across, red.minOf { it.first }..red.maxOf { it.first }, "across for $style")
    assertEquals(down, red.minOf { it.second }..red.maxOf { it.second }, "down for $style")
  }

  private fun point(
    x: Int,
    y: Int
  ) = """{"x":{"amount":$x,"isShare":false},"y":{"amount":$y,"isShare":false}}"""

  private fun line(
    fromX: Int,
    fromY: Int,
    toX: Int,
    toY: Int
  ) = """{"shape":{"kind":"path","commands":[
    {"op":"move","to":${point(fromX, fromY)}},{"op":"line","to":${point(toX, toY)}}]}}"""

  @Test
  fun `the middle of an element is on its way, turned with it`() {
    assertBox(90..109, 45..54, """{"offsetPath":${line(50, 50, 150, 50)},"offsetDistance":"50%"}""")
    assertBox(45..54, 90..109, """{"offsetPath":${line(50, 50, 50, 150)},"offsetDistance":50}""")
  }

  @Test
  fun `a fixed turn and an anchor hold an element upright by its corner`() {
    val turn = """"offsetRotate":{"isAlong":false,"degrees":0}"""
    val corner = """"offsetAnchor":${point(0, 0)}"""
    assertBox(50..69, 100..109, """{"offsetPath":${line(50, 50, 50, 150)},"offsetDistance":50,$turn,$corner}""")
  }

  @Test
  fun `a transform is taken on top of the way`() {
    val aside = """{"kind":"translate","x":{"amount":10,"isShare":false},"y":{"amount":0,"isShare":false}}"""
    val moved = """"transform":[$aside]"""
    assertBox(45..54, 100..119, """{"offsetPath":${line(50, 50, 50, 150)},"offsetDistance":50,$moved}""")
  }

  @Test
  fun `a ray goes from a point as far as its size says`() {
    fun ray(more: String) = """{"shape":{"kind":"ray","degrees":90,"isContained":false,"at":${point(40, 100)}$more}}"""
    assertBox(70..89, 95..104, """{"offsetPath":${ray("")},"offsetDistance":"100%"}""")
    val farthest = ray(""","size":"farthest-side"""")
    assertBox(110..129, 95..104, """{"offsetPath":$farthest,"offsetDistance":"50%"}""")
  }

  @Test
  fun `a box is a way of its own, clockwise from its corner`() {
    assertBox(90..109, 0..4, """{"offsetPath":{"box":"border-box"},"offsetDistance":100}""")
  }
}
