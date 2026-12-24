package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.OnUiThread
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Color
import java.awt.image.BufferedImage
import javax.swing.DefaultListCellRenderer
import javax.swing.JCheckBox
import javax.swing.JList

private const val MARK = 0xFFFF0000.toInt()
private const val FILL = 0xFF00FF00.toInt()
private const val BOX_SIDE = 32

@ExtendWith(OnUiThread::class)
class StyledMarksTest {
  private fun colorsOf(box: JCheckBox): Set<Int> {
    box.setSize(BOX_SIDE, BOX_SIDE)
    val image = BufferedImage(BOX_SIDE, BOX_SIDE, BufferedImage.TYPE_INT_ARGB)
    val pen = image.createGraphics()
    box.paint(pen)
    pen.dispose()
    return image.getRGB(0, 0, BOX_SIDE, BOX_SIDE, null, 0, BOX_SIDE).toSet()
  }

  @Test
  fun `the tick of a check box has the color of its checkmark, with or without an accent`() {
    val box = JCheckBox().apply { isSelected = true }
    CheckBoxPainter.apply(box, accent = FILL, mark = MARK)
    val both = colorsOf(box)
    assertTrue(MARK in both && FILL in both)
    CheckBoxPainter.apply(box, accent = null, mark = MARK)
    val alone = colorsOf(box)
    assertTrue(MARK in alone && FILL !in alone)
  }

  @Test
  fun `the rows of a combo box's list have the colors of its picker, the box itself does not`() {
    val renderer = PickerRenderer(DefaultListCellRenderer(), PickerColors(background = MARK, text = FILL))
    val list = JList(arrayOf("a"))
    val row = renderer.getListCellRendererComponent(list, "a", 0, isSelected = false, hasFocus = false)
    assertEquals(Color(MARK), row.background)
    assertEquals(Color(FILL), row.foreground)
    val box = renderer.getListCellRendererComponent(list, "a", -1, isSelected = false, hasFocus = false)
    assertNotEquals(Color(MARK), box.background)
  }
}
