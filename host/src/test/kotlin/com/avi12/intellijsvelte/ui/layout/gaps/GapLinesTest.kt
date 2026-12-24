package com.avi12.intellijsvelte.ui.layout.gaps

import com.avi12.intellijsvelte.ui.layout.LaidOut
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.boxes
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class GapLinesTest {
  private val rule = """"columnRuleWidth":[2],"columnRuleStyle":["solid"],"rowRuleWidth":[4],"rowRuleStyle":["solid"]"""
  private val threeByTwo = """"display":"grid","gridColumns":["20px","20px","20px"],"gridRows":["10px","10px"]"""
  private val gap = """"columnGap":10,"rowGap":6"""

  // Whether it is a column's, the middle of its gap, and where it starts and ends
  private fun LaidOut.lines(
    width: Int,
    height: Int
  ): List<String> {
    panel.setSize(width, height)
    val gaps = layout.arrangementOf(panel, Measures()).gapsIn(panel.size) ?: return emptyList()
    return GapLines(layout.panel.gapRules, gaps, 1.0).all().map {
      val kind = "column".takeIf { _ -> it.isBetweenColumns } ?: "row"
      "$kind ${it.middle.toInt()}: ${it.from.toInt()} to ${it.to.toInt()}"
    }
  }

  @Test
  fun `the lines of a grid run through where gaps cross`() {
    val grid = laidOut("$threeByTwo,$gap,$rule", *boxes(6))
    assertEquals(listOf("column 25: 0 to 26", "column 55: 0 to 26", "row 13: 0 to 80"), grid.lines(80, 26))
  }

  @Test
  fun `a child over a gap interrupts its line, and none does with no break`() {
    val children = boxes(5)
    children[0] = children[0].first to """"gridColumnEnd":"span 2""""
    val grid = laidOut("$threeByTwo,$gap,$rule", *children)
    assertEquals(listOf("column 25: 16 to 26", "column 55: 0 to 26", "row 13: 0 to 80"), grid.lines(80, 26))
    val whole = laidOut("""$threeByTwo,$gap,$rule,"columnRuleBreak":"none"""", *children)
    assertEquals("column 25: 0 to 26", whole.lines(80, 26).first())
  }

  @Test
  fun `lines break at every crossing when asked, and join again with overlap-join`() {
    val broken = """$threeByTwo,$gap,$rule,"columnRuleBreak":"intersection""""
    assertEquals(
      listOf(
        "column 25: 0 to 10",
        "column 25: 16 to 26",
        "column 55: 0 to 10",
        "column 55: 16 to 26",
        "row 13: 0 to 80"
      ),
      laidOut(broken, *boxes(6)).lines(80, 26)
    )
    val joined = """$broken,"columnRuleInsetJunctionStart":"overlap-join","columnRuleInsetJunctionEnd":"overlap-join""""
    assertEquals(
      listOf("column 25: 0 to 15", "column 25: 11 to 26"),
      laidOut(joined, *boxes(6)).lines(80, 26).take(2)
    )
  }

  @Test
  fun `insets shorten a line at the edges, by a share of the gap where lines meet`() {
    val style = """$threeByTwo,$gap,$rule,"rowRuleInsetCapStart":5,"rowRuleInsetCapEnd":-3"""
    assertEquals("row 13: 5 to 83", laidOut(style, *boxes(6)).lines(80, 26).last())
    val shares = """$threeByTwo,$gap,$rule,"columnRuleBreak":"intersection","columnRuleInsetJunctionEnd":"50%""""
    assertEquals("column 25: 0 to 7", laidOut(shares, *boxes(6)).lines(80, 26).first())
  }

  @Test
  fun `lines beside empty cells are drawn as asked`() {
    val style = { visibility: String -> """$threeByTwo,$gap,$rule,"columnRuleVisibility":"$visibility"""" }
    assertEquals("column 55: 0 to 10", laidOut(style("between"), *boxes(5)).lines(80, 26)[1])
    assertEquals("column 55: 0 to 26", laidOut(style("around"), *boxes(5)).lines(80, 26)[1])
    assertEquals("column 55: 0 to 10", laidOut(style("around"), *boxes(4)).lines(80, 26)[1])
  }

  @Test
  fun `a flex panel has lines between children and between its lines`() {
    val flex = laidOut(""""display":"flex","flexWrap":"wrap",$gap,$rule""", *boxes(3))
    assertEquals(listOf("column 25: 0 to 10", "row 13: 0 to 50"), flex.lines(50, 26))
    val column = laidOut(""""display":"flex","flexDirection":"column",$gap,$rule""", *boxes(2))
    assertEquals(listOf("row 13: 0 to 40"), column.lines(40, 26))
  }

  @Test
  fun `columns have lines between those with something in them`() {
    val columns = laidOut(""""columnCount":3,$gap,$rule""", *boxes(2))
    assertEquals(listOf("column 25: 0 to 10"), columns.lines(80, 10))
  }

  @Test
  fun `a list of lines takes turns`() {
    val style = """"display":"grid","gridColumns":["20px","20px","20px","20px"],"columnRuleStyle":["solid","none"]"""
    assertEquals(listOf("column 20: 0 to 10", "column 60: 0 to 10"), laidOut(style, *boxes(4)).lines(80, 10))
  }
}
