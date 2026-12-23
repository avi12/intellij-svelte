package com.avi12.intellijsvelte.ui.style

import com.intellij.util.ui.JBUI
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import javax.swing.JComboBox
import javax.swing.JTextField

private const val COLUMNS = 20
private const val WIDTH = 260

class TextColumnsTest {
  private val field = JTextField(COLUMNS)

  @Test
  fun `a text field is as wide as a combo box of the same style`() {
    val comboBox = JComboBox<String>()
    val style = Style(width = WIDTH)

    StyleApplier.applySizes(field, style)
    StyleApplier.applySizes(comboBox, style)

    assertEquals(JBUI.scale(WIDTH), field.preferredSize.width)
    assertEquals(comboBox.preferredSize.width, field.preferredSize.width)
  }

  @Test
  fun `a field whose style leaves its width keeps its columns, also after one that did not`() {
    val natural = field.preferredSize.width

    StyleApplier.applySizes(field, Style(height = WIDTH))
    assertEquals(natural, field.preferredSize.width)

    // What the layout does with a percent it resolved, and then the style without one
    StyleApplier.applySizes(field, Style(width = WIDTH))
    StyleApplier.applySizes(field, Style())
    assertEquals(natural, field.preferredSize.width)
    assertEquals(COLUMNS, field.columns)
  }
}
