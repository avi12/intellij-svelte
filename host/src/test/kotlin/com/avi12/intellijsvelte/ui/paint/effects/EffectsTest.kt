package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.effects.Affixes
import com.avi12.intellijsvelte.ui.style.effects.DisplayText
import com.avi12.intellijsvelte.ui.style.effects.Effects
import com.avi12.intellijsvelte.ui.style.effects.Outline
import com.avi12.intellijsvelte.ui.style.effects.Shadow
import com.avi12.intellijsvelte.ui.style.effects.TextDisplay
import com.avi12.intellijsvelte.ui.style.effects.TextTransform
import com.avi12.intellijsvelte.ui.style.motion.Channel
import com.avi12.intellijsvelte.ui.widgets.input.UiFontTextArea
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.JLabel
import javax.swing.JPanel

private const val SIDE = 40
private const val RED = 0xFFFF0000.toInt()

class EffectsTest {
  private fun parse(text: String) = Style.parse(JsonReader(text).readDocument())

  // A white panel with a red square in its middle, painted with the square's effects
  private fun painted(effects: Effects): BufferedImage {
    val panel = EffectsPanel(null)
    panel.background = Color.WHITE
    panel.setSize(SIDE, SIDE)
    val child = JPanel()
    child.background = Color.RED
    child.setBounds(10, 10, 20, 20)
    panel.add(child)
    EffectsPainter.set(child, ElementPaint(effects, radius = 0, isTextOnly = false))
    val image = BufferedImage(SIDE, SIDE, BufferedImage.TYPE_INT_RGB)
    val pen = image.createGraphics()
    panel.paint(pen)
    pen.dispose()
    return image
  }

  private fun BufferedImage.color(
    x: Int,
    y: Int
  ) = Color(getRGB(x, y))

  @Test
  fun `reads every effect off the wire`() {
    val effects =
      parse(
        """{"opacity":0.5,"boxShadow":[{"x":1,"y":2,"blur":3,"spread":4,"color":-16777216,"isInset":true}],
          "textShadow":[{"x":1,"y":1,"blur":0,"spread":0,"color":null,"isInset":false}],"outlineWidth":2,
          "outlineOffset":1,"textTransform":"uppercase","wordSpacing":4,"textIndent":8,"lineHeightRatio":1.5}"""
      ).effects
    assertEquals(0.5, effects.opacity)
    assertEquals(Shadow(1.0, 2.0, 3.0, 4.0, 0xFF000000.toInt(), true), effects.boxShadows.single())
    assertNull(effects.textShadows.single().color)
    assertEquals(Outline(2.0, offset = 1.0), effects.outline)
    assertEquals(TextTransform.UPPERCASE, effects.textTransform)
    assertEquals(1.5, effects.lineHeight?.ratio)
    assertEquals(Effects(), Style().effects)
  }

  @Test
  fun `opacity fades what the panel paints`() {
    val half = painted(Effects(opacity = 0.5)).color(20, 20)
    assertEquals(255, half.red)
    assertTrue(half.green in 120..135, half.toString())
    assertEquals(Color.WHITE, painted(Effects(opacity = 0.0)).color(20, 20))
  }

  @Test
  fun `a box shadow shows outside the box and an outline around it`() {
    val shadow = painted(Effects(boxShadows = listOf(Shadow(5.0, 5.0, 0.0, 0.0, 0xFF000000.toInt(), false))))
    assertEquals(Color.BLACK, shadow.color(32, 32))
    assertEquals(Color.RED, shadow.color(20, 20))
    assertEquals(Color.WHITE, shadow.color(7, 7))
    val outline = painted(Effects(outline = Outline(2.0, color = RED, offset = 3.0)))
    assertEquals(Color.RED, outline.color(6, 20))
    assertEquals(Color.WHITE, outline.color(8, 20))
  }

  @Test
  fun `a blur spreads and keeps clear pixels clear far away`() {
    val alpha = IntArray(81).also { it[40] = 255 * 9 }
    val soft = Blur.apply(alpha, 9, 9, 1)
    assertTrue(soft[40] > soft[39] && soft[39] > 0)
    assertEquals(0, soft[0])
  }

  @Test
  fun `transforms the shown text and leaves markup alone`() {
    assertEquals("Hello (World)", DisplayText.show("hello (world)", TextTransform.CAPITALIZE, ""))
    assertEquals("<html><b>A &amp; B</b>", DisplayText.show("<html><b>a &amp; b</b>", TextTransform.UPPERCASE, ""))
    assertEquals("a _b", DisplayText.show("a b", TextTransform.NONE, "_"))
  }

  @Test
  fun `a label keeps what the app wrote, and gives it back`() {
    val label = JLabel("save")
    TextDisplay.apply(label, Effects(textTransform = TextTransform.UPPERCASE))
    assertEquals("SAVE", label.text)
    label.text = "open"
    assertEquals("OPEN", label.text)
    TextDisplay.apply(label, Effects())
    assertEquals("open", label.text)
  }

  @Test
  fun `generated content surrounds the text the app wrote`() {
    val label = JLabel("save")
    TextDisplay.apply(label, Effects(), Affixes(before = "> ", after = " *"))
    assertEquals("> save *", label.text)
    label.text = "open"
    assertEquals("> open *", label.text)
    TextDisplay.apply(label, Effects())
    assertEquals("open", label.text)
  }

  @Test
  fun `a line height sizes the rows of a text area`() {
    val area = UiFontTextArea()
    area.text = "one\ntwo"
    val natural = area.preferredSize.height
    area.lineHeight = 40
    assertEquals(40, area.getFontMetrics(area.font).height)
    assertTrue(area.preferredSize.height >= 80)
    area.lineHeight = null
    assertEquals(natural, area.preferredSize.height)
  }

  @Test
  fun `opacity moves with a transition`() {
    val faded = Channel.OPACITY.write(Style(), Channel.OPACITY.blend(0, 1000, 0.25))
    assertEquals(0.25, faded.effects.opacity)
  }
}
