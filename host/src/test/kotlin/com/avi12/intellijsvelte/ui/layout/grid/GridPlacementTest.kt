package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.boxes
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Rectangle

private const val CELL = 10

class GridPlacementTest {
  private val tens = """["10px","10px","10px"]"""
  private val threeByThree = """"display":"grid","gridColumns":$tens,"gridRows":$tens"""

  // The cells of each child, in tracks of ten pixels: column, row, columns, rows
  private fun cells(
    panel: String,
    vararg children: String
  ) = laidOut(panel, *children.map { box(1, 1) to it }.toTypedArray())
    .at(100, 100)
    .map { listOf(it.x / CELL, it.y / CELL, it.width / CELL, it.height / CELL) }

  private fun line(
    axis: String,
    start: String,
    end: String? = null
  ) = """"grid${axis}Start":"$start"""" + end?.let { ""","grid${axis}End":"$it"""" }.orEmpty()

  @Test
  fun `children fill the free cells row by row`() {
    assertEquals(
      listOf(listOf(0, 0, 1, 1), listOf(1, 0, 1, 1), listOf(2, 0, 1, 1), listOf(0, 1, 1, 1)),
      cells(threeByThree, "", "", "", "")
    )
  }

  @Test
  fun `lines count from the start, from the end and by a span`() {
    assertEquals(listOf(listOf(0, 0, 3, 1)), cells(threeByThree, line("Column", "1", "-1")))
    assertEquals(
      listOf(listOf(1, 2, 2, 1)),
      cells(threeByThree, line("Column", "span 2", "-1") + "," + line("Row", "3"))
    )
    assertEquals(listOf(listOf(1, 0, 1, 1)), cells(threeByThree, line("Column", "3", "2")))
  }

  @Test
  fun `a child on no line avoids the ones that have one, and dense goes back for a hole`() {
    val wide = line("Column", "span 2")
    assertEquals(
      listOf(listOf(0, 0, 2, 1), listOf(0, 1, 2, 1), listOf(2, 1, 1, 1)),
      cells(threeByThree, wide, wide, "")
    )
    assertEquals(
      listOf(listOf(0, 0, 2, 1), listOf(0, 1, 2, 1), listOf(2, 0, 1, 1)),
      cells("""$threeByThree,"gridAutoFlow":"row dense"""", wide, wide, "")
    )
  }

  @Test
  fun `a column flow fills one column after another and adds columns`() {
    assertEquals(
      listOf(listOf(0, 0, 1, 1), listOf(0, 1, 1, 1), listOf(1, 0, 1, 1)),
      cells(
        """"display":"grid","gridRows":["10px","10px"],"gridAutoColumns":["10px"],"gridAutoFlow":"column"""",
        "",
        "",
        ""
      )
    )
  }

  @Test
  fun `named lines and areas are found`() {
    val lines = """["[side]","10px","[main]","10px","10px","[end]"]"""
    val named = """"display":"grid","gridColumns":$lines,"gridRows":$tens"""
    assertEquals(listOf(listOf(1, 0, 2, 1)), cells(named, line("Column", "main", "end")))
    val added = """"gridAutoColumns":["10px"],"gridAutoRows":["10px"]"""
    val areas = """"display":"grid","gridAreas":["head head","side main"],$added"""
    val area = { name: String -> line("Row", name, name) + "," + line("Column", name, name) }
    assertEquals(
      listOf(listOf(1, 1, 1, 1), listOf(0, 0, 2, 1), listOf(0, 1, 1, 1)),
      cells(areas, area("main"), area("head"), "")
    )
  }

  @Test
  fun `a line before the grid adds columns at its start`() {
    val grid = """"display":"grid","gridColumns":["10px"],"gridAutoColumns":["10px"],"gridRows":["10px"]"""
    assertEquals(listOf(listOf(0, 0, 1, 1), listOf(1, 0, 1, 1)), cells(grid, line("Column", "-3"), line("Column", "1")))
  }

  @Test
  fun `children stretch over their cell unless they are aligned or sized`() {
    val grid =
      laidOut(
        """"display":"grid","gridColumns":["100px"],"gridRows":["50px","50px","50px","50px"]""",
        box(20, 10) to "",
        box(20, 10) to """"justifySelf":"end","alignSelf":"center"""",
        box(20, 10) to """"width":40,"height":30""",
        box(20, 10) to """"marginLeft":5,"marginTop":6"""
      )
    assertEquals(
      listOf(Rectangle(0, 0, 100, 50), Rectangle(80, 70, 20, 10), Rectangle(0, 100, 40, 30), Rectangle(5, 156, 95, 44)),
      grid.at(100, 200)
    )
  }

  @Test
  fun `the tracks are placed in a larger panel`() {
    val tracks = """"display":"grid","gridColumns":["10px","10px"],"gridRows":["10px"]"""
    val starts = { content: String ->
      laidOut("""$tracks,"justifyContent":"$content"""", *boxes(2)).at(60, 10).map { it.x }
    }
    assertEquals(listOf(20, 30), starts("center"))
    assertEquals(listOf(40, 50), starts("end"))
    assertEquals(listOf(0, 50), starts("space-between"))
    assertEquals(listOf(10, 40), starts("space-around"))
  }

  @Test
  fun `rows nobody sized stay at the top of a taller panel, and a growing child takes the rest`() {
    assertEquals(listOf(10, 10), laidOut(""""display":"grid"""", *boxes(2)).at(50, 100).map { it.height })
    val growing = laidOut(""""display":"grid"""", box(20, 10) to "", box(20, 10) to """"flexGrow":1""").at(50, 100)
    assertEquals(listOf(10, 90), growing.map { it.height })
  }
}
