package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class LayoutPlannerTest {
  private val plain = Style()

  @Test
  fun `a grid wraps after its columns and weights them by their fr`() {
    val panel = Style(display = Display.GRID, columnWeights = listOf(1.0, 2.0), rowGap = 6, columnGap = 3)
    val cells = LayoutPlanner.plan(panel, List(5) { plain })
    assertEquals(listOf(0 to 0, 1 to 0, 0 to 1, 1 to 1, 0 to 2), cells.map { it.column to it.row })
    assertEquals(listOf(1.0, 2.0, 1.0, 2.0, 1.0), cells.map { it.weightX })
    assertEquals(listOf(0.0, 0.0, 0.0, 0.0, 1.0), cells.map { it.weightY })
    assertEquals(Edges(top = 6, left = 3), cells[3].insets)
  }

  @Test
  fun `a margin adds to the gap of a grid`() {
    val panel = Style(display = Display.GRID, rowGap = 4)
    val cells = LayoutPlanner.plan(panel, listOf(plain, Style(margin = Edges(top = 2, left = 5))))
    assertEquals(Edges(top = 6, left = 5), cells[1].insets)
  }

  @Test
  fun `a panel that is no grid keeps the style of each child`() {
    val child = Style(grow = 1.0)
    assertEquals(listOf(plain, child), LayoutPlanner.plan(Style(), listOf(plain, child)).map { it.style })
  }
}
