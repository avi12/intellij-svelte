package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.layout.Cell
import com.avi12.intellijsvelte.ui.layout.CellAnchor
import com.avi12.intellijsvelte.ui.layout.CellFill
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.WidthShare
import com.avi12.intellijsvelte.ui.style.Alignment
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.WrappingEditorPane
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.awt.Component
import java.awt.Dimension
import javax.swing.JPanel

class WidthShareTest {
  private val start = CellAnchor(Alignment.START, Alignment.START)

  private fun place(
    child: Component,
    style: Style,
    width: Int,
    anchor: CellAnchor = start
  ) {
    val layout = FlexLayout()
    val panel = JPanel(layout)
    panel.add(child)
    layout.setCell(child, Cell(0, 0, 1.0, 1.0, CellFill.NONE, anchor, Edges(), style))
    panel.setSize(width, 100)
    panel.doLayout()
  }

  @Test
  fun `percent sizes become the share of the width the parent has`() {
    val style = Style(widthPercent = 50.0, minWidth = 30, maxWidthPercent = 40.0)
    val resolved = WidthShare.resolve(style, 200)
    assertEquals(Triple(100, 30, 80), Triple(resolved.width, resolved.minWidth, resolved.maxWidth))
    assertEquals(80, WidthShare.widthOf(style, resolved, 10))
    assertEquals(300, WidthShare.widthOf(Style(), Style(), 300))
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
    place(child, Style(maxWidthPercent = 50.0), 300, CellAnchor(Alignment.END, Alignment.START))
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
