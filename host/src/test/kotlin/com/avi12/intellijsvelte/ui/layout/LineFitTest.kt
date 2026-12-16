package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment
import com.avi12.intellijsvelte.ui.style.Edges
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension
import javax.swing.JPanel

class LineFitTest {
  private fun box() =
    JPanel().apply {
      preferredSize = Dimension(40, 20)
      minimumSize = Dimension(0, 0)
    }

  @Test
  fun `a shortfall of one pixel costs one pixel`() {
    val segments = List(3) { Segment(40, 0, 0.0, 0) }
    assertEquals(119, fitLine(segments, 119).sum())
  }

  @Test
  fun `a segment never goes under its minimum`() {
    val segments = listOf(Segment(50, 50, 0.0, 0), Segment(50, 10, 0.0, 0))
    assertEquals(listOf(50, 10), fitLine(segments, 20))
  }

  @Test
  fun `a flex-shrink 0 segment keeps its preferred length and the others give up the shortfall`() {
    val segments = listOf(Segment(100, 0, 0.0, 0), Segment(30, 0, 0.0, 0, shrink = 0.0))
    assertEquals(listOf(70, 30), fitLine(segments, 100))
  }

  @Test
  fun `a line of only flex-shrink 0 segments overflows`() {
    val segments = listOf(Segment(60, 0, 0.0, 0, shrink = 0.0), Segment(60, 0, 0.0, 0, shrink = 0.0))
    assertEquals(listOf(60, 60), fitLine(segments, 100))
  }

  @Test
  fun `spare space goes to the weighted segments`() {
    val segments = listOf(Segment(10, 0, 0.0, 2), Segment(10, 0, 1.0, 0))
    assertEquals(listOf(10, 78), fitLine(segments, 90))
  }

  @Test
  fun `a row one pixel short in height keeps the widths`() {
    val layout = FlexLayout()
    val panel = JPanel(layout)
    val children = List(2) { box() }
    children.forEachIndexed { index, child ->
      panel.add(child)
      val anchor = CellAnchor(Alignment.START, Alignment.START)
      layout.setCell(child, Cell(index, 0, 0.0, 1.0, CellFill.NONE, anchor, Edges()))
    }
    panel.setSize(100, 19)
    panel.doLayout()
    assertEquals(listOf(40 to 19, 40 to 19), children.map { it.width to it.height })
  }

  @Test
  fun `a grid of two rows one pixel short in height keeps the widths and loses one pixel`() {
    val layout = FlexLayout()
    val panel = JPanel(layout)
    val children = List(4) { box() }
    children.forEachIndexed { index, child ->
      panel.add(child)
      val anchor = CellAnchor(Alignment.START, Alignment.START)
      layout.setCell(child, Cell(index % 2, index / 2, 0.0, 0.0, CellFill.NONE, anchor, Edges()))
    }
    panel.setSize(80, 39)
    panel.doLayout()
    assertEquals(listOf(40, 40, 40, 40), children.map { it.width })
    assertEquals(39, children.maxOf { it.y + it.height })
    assertEquals(listOf(0, 0, 19, 19), children.map { it.y })
  }
}
