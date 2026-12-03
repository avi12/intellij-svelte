package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.layout.Cell
import com.avi12.intellijsvelte.ui.layout.CellAnchor
import com.avi12.intellijsvelte.ui.layout.CellFill
import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.style.Alignment
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.widgets.WrappingEditorPane
import com.avi12.intellijsvelte.ui.widgets.layout.FittedWidthView
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import javax.swing.JPanel
import javax.swing.ScrollPaneConstants

class WrappingPaneInScrollTest {
  @Test
  fun `a long text wraps to the viewport instead of staying one line`() {
    val pane = WrappingEditorPane()
    val text = "<html><body><p>" + "Ask how something in this project works. ".repeat(6) + "</p></body></html>"
    pane.text = text
    val layout = FlexLayout()
    val column = JPanel(layout)
    column.add(pane)
    layout.setCell(
      pane,
      Cell(0, 0, 1.0, 0.0, CellFill.HORIZONTAL, CellAnchor(Alignment.START, Alignment.START), Edges())
    )
    val scroll =
      com.intellij.ui.components.JBScrollPane(
        FittedWidthView(column),
        ScrollPaneConstants.VERTICAL_SCROLLBAR_AS_NEEDED,
        ScrollPaneConstants.HORIZONTAL_SCROLLBAR_NEVER
      )
    scroll.setSize(100, 400)

    fun settle(container: java.awt.Container) {
      container.doLayout()
      container.components.filterIsInstance<java.awt.Container>().forEach { settle(it) }
    }
    repeat(4) { settle(scroll) }
    scroll.setSize(460, 400)
    repeat(4) { settle(scroll) }
    println("pane=${pane.width}x${pane.height} column=${column.width}x${column.height} pref=${pane.preferredSize}")
    assertTrue(pane.width <= 460, "pane wider than viewport: ${pane.width}")
    assertTrue(pane.height > 40, "pane is one line: ${pane.height}")
  }

  @Test
  fun `a pane not yet given a width measures at the width of the container it goes into`() {
    val pane = WrappingEditorPane()
    pane.text = "<html><body><p>" + "Ask how something in this project works. ".repeat(6) + "</p></body></html>"
    val unlaid = JPanel()
    unlaid.add(pane)
    val sized = JPanel(null)
    sized.setSize(200, 400)
    sized.add(unlaid)
    val height = pane.preferredSize.height
    assertTrue(height > 40, "pane measured as one line: $height")
  }
}
