package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.BLACK
import com.avi12.intellijsvelte.ui.paint.GREEN
import com.avi12.intellijsvelte.ui.paint.RED
import com.avi12.intellijsvelte.ui.paint.WHITE
import com.avi12.intellijsvelte.ui.paint.dress
import com.avi12.intellijsvelte.ui.paint.layer.Blending
import com.avi12.intellijsvelte.ui.paint.painted
import com.avi12.intellijsvelte.ui.paint.pictureOf
import com.avi12.intellijsvelte.ui.paint.whitePanel
import com.avi12.intellijsvelte.ui.style.box.BlendMode
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.JLabel
import javax.swing.JPanel

private const val YELLOW = 0xFFFFFF00.toInt()
private const val GRAY = 0xFF808080.toInt()
private const val HALF_CLEAR =
  """{"kind":"linear","angle":90,"corner":null,"isRepeating":false,"stops":[""" +
    """{"color":-16777216,"position":{"amount":0.5,"isShare":true}},""" +
    """{"color":0,"position":{"amount":0.5,"isShare":true}}]}"""

class MixingTest {
  private fun mix(
    below: Int,
    above: Int,
    mode: BlendMode
  ) = Blending.mix(below, above, mode, 1.0)

  @Test
  fun `each mode mixes as the specification says`() {
    assertEquals(RED, mix(YELLOW, 0xFFFF00FF.toInt(), BlendMode.MULTIPLY))
    assertEquals(YELLOW, mix(RED, GREEN, BlendMode.SCREEN))
    assertEquals(BLACK, mix(RED, RED, BlendMode.DIFFERENCE))
    assertEquals(RED, mix(RED, GRAY, BlendMode.OVERLAY))
    assertEquals(BLACK, mix(RED, GREEN, BlendMode.DARKEN))
    assertEquals(YELLOW, mix(RED, GREEN, BlendMode.LIGHTEN))
    assertEquals(WHITE, mix(GRAY, WHITE, BlendMode.COLOR_DODGE))
    assertEquals(BLACK, mix(GRAY, BLACK, BlendMode.COLOR_BURN))
    // A gray has no hue to give, so what is below loses its own and keeps its light
    val colorless = Color(mix(RED, GRAY, BlendMode.COLOR))
    assertEquals(colorless.red, colorless.green)
    assertEquals(77, colorless.red, "the light of red")
  }

  @Test
  fun `a blend counts only where something is behind`() {
    assertEquals(RED, mix(0, RED, BlendMode.MULTIPLY))
    assertEquals(GREEN, Blending.mix(GREEN, RED, BlendMode.NORMAL, 0.0))
    assertEquals(0xFF000000.toInt(), mix(0x80000000.toInt(), 0x80000000.toInt(), BlendMode.PLUS_LIGHTER))
  }

  // A red square, and a green one over its right half that mixes with it
  private fun over(json: String): BufferedImage {
    val panel = whitePanel()
    val above = JPanel(null).apply { setBounds(20, 10, 10, 20) }
    val below = JPanel(null).apply { setBounds(10, 10, 20, 20) }
    panel.add(above)
    panel.add(below)
    dress(above, json)
    dress(below, """{"backgroundColor":"#ff0000"}""")
    return pictureOf(panel)
  }

  @Test
  fun `an element mixes with what its panel painted before it`() {
    val image = over("""{"backgroundColor":"#00ff00","mixBlendMode":"multiply"}""")
    assertEquals(RED, image.getRGB(15, 20))
    assertEquals(BLACK, image.getRGB(25, 20))
    assertEquals(WHITE, image.getRGB(5, 5))
  }

  @Test
  fun `an element mixes with the background of the panels around it, but not out of an isolated one`() {
    fun nested(isolation: String): BufferedImage {
      val panel = whitePanel()
      val outer = JPanel(null).apply { setBounds(0, 0, 40, 40) }
      val middle = EffectsPanel(null).apply { setBounds(5, 5, 30, 30) }
      val inner = JPanel(null).apply { setBounds(5, 5, 20, 20) }
      panel.background = Color.RED
      panel.add(middle)
      middle.add(inner)
      dress(middle, """{$isolation}""")
      dress(inner, """{"backgroundColor":"#00ff00","mixBlendMode":"multiply"}""")
      outer.isOpaque = false
      return pictureOf(panel)
    }
    assertEquals(BLACK, nested("").getRGB(20, 20))
    assertEquals(GREEN, nested(""""isolation":"isolate"""").getRGB(20, 20))
  }

  @Test
  fun `a backdrop filter changes what shows through the element`() {
    val image = over("""{"backdropFilter":[{"kind":"invert","amount":1}]}""")
    assertEquals(RED, image.getRGB(15, 20))
    assertEquals(0xFF00FFFF.toInt(), image.getRGB(25, 20))
    assertEquals(WHITE, image.getRGB(35, 20))
  }

  @Test
  fun `a mask hides what it does not cover, and two are put together`() {
    val masked = painted("""{"backgroundColor":"#00ff00","maskImage":[$HALF_CLEAR]}""")
    assertEquals(GREEN, masked.getRGB(15, 20))
    assertEquals(WHITE, masked.getRGB(25, 20))
    val whole = """{"kind":"color","color":-16777216}"""
    val excluded =
      painted("""{"backgroundColor":"#00ff00","maskImage":[$HALF_CLEAR,$whole],"maskComposite":["exclude"]}""")
    assertEquals(WHITE, excluded.getRGB(15, 20))
    assertEquals(GREEN, excluded.getRGB(25, 20))
    val dark = painted("""{"backgroundColor":"#00ff00","maskImage":[$whole],"maskMode":["luminance"]}""")
    assertEquals(WHITE, dark.getRGB(20, 20))
  }

  @Test
  fun `what is in an element ends at its round corners when its overflow is hidden`() {
    fun corner(overflow: String): Int {
      val panel = whitePanel()
      val card = JPanel(null).apply { setBounds(10, 10, 20, 20) }
      val filling = JPanel(null).apply { setBounds(0, 0, 20, 20) }
      filling.background = Color.RED
      panel.add(card)
      card.add(filling)
      dress(card, """{"borderRadius":10$overflow}""")
      return pictureOf(panel).getRGB(10, 10)
    }
    assertEquals(RED, corner(""))
    assertEquals(WHITE, corner(""","overflowX":"hidden","overflowY":"hidden""""))
  }

  @Test
  fun `a background can be cut to the letters`() {
    val panel = whitePanel(80)
    val label = JLabel("MMMM")
    label.foreground = Color(0, 0, 0, 0)
    label.setBounds(0, 0, 80, 40)
    panel.add(label)
    dress(label, """{"backgroundImage":[{"kind":"color","color":-65536}],"backgroundClip":["text"]}""", "label")
    val image = pictureOf(panel)
    val colors = (0 until 80).flatMap { x -> (0 until 40).map { image.getRGB(x, it) } }
    assertTrue(RED in colors)
    assertTrue(colors.count { it == WHITE } > colors.size / 2)
  }
}
