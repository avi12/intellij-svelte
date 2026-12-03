package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.layout.CellFill
import com.avi12.intellijsvelte.ui.layout.LayoutPlanner
import com.avi12.intellijsvelte.ui.style.Alignment
import com.avi12.intellijsvelte.ui.style.Direction
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class LayoutPlannerTest {
  private val plain = Style()
  private val growing = Style(grow = 1.0)

  @Test
  fun `a block panel stacks its children and gives the spare height to the growing one`() {
    val cells = LayoutPlanner.plan(Style(rowGap = 4), listOf(plain, growing, plain))
    assertEquals(listOf(0, 1, 2), cells.map { it.row })
    assertEquals(listOf(0.0, 1.0, 0.0), cells.map { it.weightY })
    assertEquals(listOf(CellFill.HORIZONTAL, CellFill.BOTH, CellFill.HORIZONTAL), cells.map { it.fill })
    assertEquals(listOf(0, 4, 4), cells.map { it.insets.top })
  }

  @Test
  fun `with no growing child the last one takes the spare space without stretching`() {
    val column = LayoutPlanner.plan(Style(), listOf(plain, plain))
    assertEquals(listOf(0.0, 1.0), column.map { it.weightY })

    val row = LayoutPlanner.plan(Style(display = Display.FLEX, columnGap = 8), listOf(plain, plain))
    assertEquals(listOf(0, 1), row.map { it.column })
    assertEquals(listOf(0.0, 1.0), row.map { it.weightX })
    assertEquals(listOf(0, 8), row.map { it.insets.left })
  }

  @Test
  fun `a flex row grows its growing child along the row and stretches the others across it`() {
    val cells = LayoutPlanner.plan(Style(display = Display.FLEX), listOf(growing, plain))
    assertEquals(listOf(CellFill.BOTH, CellFill.VERTICAL), cells.map { it.fill })
    assertEquals(listOf(1.0, 0.0), cells.map { it.weightX })
  }

  @Test
  fun `a flex column runs down and align-items start stops the stretch`() {
    val panel = Style(display = Display.FLEX, direction = Direction.COLUMN, alignItems = Alignment.START)
    val cells = LayoutPlanner.plan(panel, listOf(plain, growing))
    assertEquals(listOf(0, 1), cells.map { it.row })
    assertEquals(listOf(CellFill.NONE, CellFill.VERTICAL), cells.map { it.fill })
  }

  @Test
  fun `justify-content end and center give the spare space to the cells beside the packed children`() {
    val end = LayoutPlanner.plan(Style(display = Display.FLEX, justifyContent = Alignment.END), List(3) { plain })
    assertEquals(listOf(1.0, 0.0, 0.0), end.map { it.weightX })

    val center = LayoutPlanner.plan(Style(display = Display.FLEX, justifyContent = Alignment.CENTER), List(3) { plain })
    assertEquals(listOf(1.0, 0.0, 1.0), center.map { it.weightX })
  }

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
  fun `a margin adds to the gap`() {
    val cells = LayoutPlanner.plan(Style(rowGap = 4), listOf(plain, Style(margin = Edges(top = 2, left = 5))))
    assertEquals(Edges(top = 6, left = 5), cells[1].insets)
  }

  @Test
  fun `align-self places one child across its panel instead of align-items`() {
    val cells =
      LayoutPlanner.plan(
        Style(display = Display.FLEX, direction = Direction.COLUMN),
        listOf(plain, Style(alignSelf = Alignment.CENTER), Style(alignSelf = Alignment.END))
      )
    assertEquals(listOf(CellFill.HORIZONTAL, CellFill.NONE, CellFill.NONE), cells.map { it.fill })
    assertEquals(listOf(Alignment.STRETCH, Alignment.CENTER, Alignment.END), cells.map { it.anchor.horizontal })
  }

  @Test
  fun `a stretching align-self fills a panel that centres the rest`() {
    val cells =
      LayoutPlanner.plan(
        Style(display = Display.FLEX, alignItems = Alignment.CENTER),
        listOf(plain, Style(alignSelf = Alignment.STRETCH))
      )
    assertEquals(listOf(CellFill.NONE, CellFill.VERTICAL), cells.map { it.fill })
  }
}
