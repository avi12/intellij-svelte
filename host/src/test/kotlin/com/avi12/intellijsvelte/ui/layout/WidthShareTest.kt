package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Align
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.BoxAlignment
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.WrappingEditorPane
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Component
import java.awt.Dimension
import javax.swing.JPanel

class WidthShareTest {
  private fun place(
    child: Component,
    style: Style,
    width: Int,
    side: AlignKeyword = AlignKeyword.START
  ) {
    val layout = FlexLayout().apply { panel = Style(alignment = BoxAlignment(alignItems = Align(side))) }
    val panel = JPanel(layout)
    panel.add(child)
    layout.setStyle(child, style)
    panel.setSize(width, 100)
    panel.doLayout()
  }

  @Test
  fun `a child with a width of 50 percent takes half the panel whatever it asks for`() {
    val child = JPanel().apply { preferredSize = Dimension(10, 20) }
    place(child, Style(widthPercent = 50.0), 300)
    assertEquals(150, child.width)
  }

  @Test
  fun `a wrapping text pane with a width of 100 percent fills the panel and wraps there`() {
    val pane = WrappingEditorPane().apply { text = "word ".repeat(60) }
    place(pane, Style(widthPercent = 100.0), 200)
    assertEquals(200, pane.width)
    val oneLine =
      WrappingEditorPane()
        .apply { text = "word" }
        .also { it.setSize(200, 10) }
        .preferredSize.height
    assertTrue(pane.preferredSize.height > oneLine)
  }

  @Test
  fun `max-width in percent holds a child that would be wider, aligned by its anchor`() {
    val child =
      object : JPanel() {
        override fun getPreferredSize() = Dimension(250, 20)
      }
    place(child, Style(maxWidthPercent = 50.0), 300, AlignKeyword.END)
    assertEquals(150, child.width)
    assertEquals(300, child.x + child.width)
  }

  @Test
  fun `a child with no percent is left to the layout`() {
    val child = JPanel().apply { preferredSize = Dimension(40, 20) }
    place(child, Style(), 300)
    assertEquals(40, child.width)
  }
}
