package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.CaretShape
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.JCheckBox
import javax.swing.JComponent
import javax.swing.JRadioButton
import javax.swing.JSlider
import javax.swing.JTextField

private const val ACCENT = 0xFF_E0_10_80.toInt()

@ExtendWith(OnUiThread::class)
class ControlMarksTest {
  private fun painted(
    component: JComponent,
    width: Int,
    height: Int
  ): BufferedImage {
    component.setSize(width, height)
    component.doLayout()
    val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    component.paint(pen)
    pen.dispose()
    return image
  }

  private fun BufferedImage.count(argb: Int) = (0 until width * height).count { getRGB(it % width, it / width) == argb }

  @Test
  fun `a chosen radio takes the accent color and gives the theme's look back`() {
    val radio = JRadioButton("One", true)
    val native = radio.ui.javaClass
    RadioPainter.apply(radio, ACCENT, isBare = false)
    assertTrue(painted(radio, 80, 24).count(ACCENT) > 40)
    RadioPainter.apply(radio, null, isBare = false)
    assertEquals(native, radio.ui.javaClass)
  }

  @Test
  fun `with no appearance a radio and a check box are their text alone`() {
    val radio = JRadioButton("", true)
    val box = JCheckBox("", true)
    RadioPainter.apply(radio, ACCENT, isBare = true)
    CheckBoxPainter.apply(box, ACCENT, mark = null, isBare = true)
    for (mark in listOf(radio, box)) {
      assertEquals(0, painted(mark, 40, 24).count(ACCENT))
    }
  }

  @Test
  fun `a slider fills up to its thumb in the accent color`() {
    val slider = JSlider(0, 100, 50)
    SliderPainter.apply(slider, ACCENT)
    val image = painted(slider, 200, 30)
    assertEquals(ACCENT, image.getRGB(50, 15))
    assertNotEquals(ACCENT, image.getRGB(150, 15))
  }

  @Test
  fun `a caret is a line, a box or an underscore, and the native one comes back`() {
    val field = JTextField("mmmm")
    field.border = null
    field.caretColor = Color(ACCENT, true)
    val native = field.caret
    val paint = CaretPaint(field)

    fun marks(shape: CaretShape): Int {
      paint.apply(shape, isSteady = true)
      field.caret.isVisible = true
      return painted(field, 100, 24).count(ACCENT)
    }
    field.caretPosition = 1
    val bar = marks(CaretShape.BAR)
    val block = marks(CaretShape.BLOCK)
    val underscore = marks(CaretShape.UNDERSCORE)
    assertTrue(bar > 0 && underscore > 0, "$bar $underscore")
    assertTrue(block > 3 * bar && block > 3 * underscore, "$bar $block $underscore")
    assertEquals(1, field.caretPosition)
    assertEquals(0, field.caret.blinkRate)

    paint.apply(null, isSteady = false)
    assertSame(native, field.caret)
    assertEquals(1, field.caretPosition)
  }

  @Test
  fun `a box with no appearance is painted without an outline`() {
    val bare = BoxLook(isBare = true)
    assertTrue(bare.isPainted && bare.isOutlineAsked && !bare.hasOutline)
  }
}
