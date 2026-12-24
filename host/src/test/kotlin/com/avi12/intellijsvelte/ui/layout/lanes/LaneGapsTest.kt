package com.avi12.intellijsvelte.ui.layout.lanes

import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.gaps.GapLines
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Dimension

class LaneGapsTest {
  private val rule = """"columnRuleWidth":[2],"columnRuleStyle":["solid"],"rowRuleWidth":[4],"rowRuleStyle":["solid"]"""
  private val lanes = """"display":"grid-lanes","gridColumns":["20px","20px"],"columnGap":10,"rowGap":6"""

  private fun lines(vararg children: Pair<Dimension, String>): List<String> {
    val panel =
      laidOut(
        "$lanes,$rule",
        *children
          .map { (size, style) ->
            box(size.width, size.height) to style
          }.toTypedArray()
      )
    panel.panel.setSize(50, 100)
    val gaps = panel.layout.arrangementOf(panel.panel, Measures()).gapsIn(panel.panel.size) ?: return emptyList()
    return GapLines(panel.layout.panel.gapRules, gaps, 1.0).all().map {
      val kind = "column".takeIf { _ -> it.isBetweenColumns } ?: "row"
      "$kind ${it.middle.toInt()}: ${it.from.toInt()} to ${it.to.toInt()}"
    }
  }

  @Test
  fun `a line runs between the lanes and one before each child of a lane`() {
    val one = Dimension(20, 10) to ""
    val tall = Dimension(20, 30) to ""
    assertEquals(
      listOf("column 25: 0 to 30", "row 13: 30 to 50"),
      lines(tall, one, one)
    )
  }

  @Test
  fun `a child over both lanes keeps the line between them at its distance`() {
    val one = Dimension(20, 10) to ""
    val wide = Dimension(50, 10) to """"gridColumnEnd":"span 2""""
    assertEquals(
      listOf(
        "column 25: 0 to 10",
        "column 25: 32 to 42",
        "row 13: 0 to 20",
        "row 29: 0 to 20",
        "row 13: 30 to 50",
        "row 29: 30 to 50"
      ),
      lines(one, one, wide, one, one)
    )
  }
}
