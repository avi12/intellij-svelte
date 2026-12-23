package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.LaidOut
import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.laidOut
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import javax.swing.BorderFactory

class SubgridTest {
  private val across = """"gridColumnStart":"1","gridColumnEnd":"-1""""

  private fun LaidOut.children() = panel.components.map { it.bounds }

  @Test
  fun `what is in a subgrid sizes the columns of its parent and stands on them`() {
    val inner = laidOut(""""display":"grid","gridColumns":["subgrid"]""", box(50, 10) to "", box(10, 10) to "")
    val outer =
      laidOut(
        """"display":"grid","gridColumns":["auto","1fr"],"columnGap":10""",
        inner.panel to across,
        box(20, 10) to "",
        box(20, 10) to ""
      )
    val bounds = outer.at(200, 100)
    inner.panel.doLayout()
    assertEquals(60, bounds[2].x)
    assertEquals(listOf(0 to 50, 60 to 140), inner.children().map { it.x to it.width })
  }

  @Test
  fun `the padding of a subgrid is taken off its first and its last column`() {
    val inner = laidOut(""""display":"grid","gridColumns":["subgrid"]""", box(10, 10) to "", box(10, 10) to "")
    inner.panel.border = BorderFactory.createEmptyBorder(0, 5, 0, 7)
    val outer = laidOut(""""display":"grid","gridColumns":["50px","50px"]""", inner.panel to across)
    outer.at(100, 50)
    inner.panel.doLayout()
    assertEquals(listOf(5 to 45, 50 to 43), inner.children().map { it.x to it.width })
  }

  @Test
  fun `cards on shared rows line up inside`() {
    val cards =
      listOf(10 to 30, 25 to 5).map { (head, body) ->
        laidOut(""""display":"grid","gridRows":["subgrid"]""", box(20, head) to "", box(20, body) to "")
      }
    val outer =
      laidOut(
        """"display":"grid","gridColumns":["1fr","1fr"]""",
        *cards.map { it.panel to """"gridRowEnd":"span 2"""" }.toTypedArray()
      )
    assertEquals(55, outer.panel.preferredSize.height)
    outer.at(100, 55)
    cards.forEach { it.panel.doLayout() }
    assertEquals(listOf(25, 25), cards.map { it.children()[1].y })
    assertEquals(listOf(30, 30), cards.map { it.children()[1].height })
  }

  @Test
  fun `a subgrid finds the lines of its parent, and names its own`() {
    val inner =
      laidOut(
        """"display":"grid","gridColumns":["subgrid","[mine]"]""",
        box(5, 5) to """"gridColumnStart":"middle"""",
        box(5, 5) to """"gridColumnStart":"mine","gridRowStart":"2""""
      )
    val outer =
      laidOut(
        """"display":"grid","gridColumns":["10px","20px","[middle]","30px"]""",
        inner.panel to """"gridColumnStart":"2","gridColumnEnd":"4""""
      )
    outer.at(60, 50)
    inner.panel.doLayout()
    assertEquals(listOf(20 to 30, 0 to 20), inner.children().map { it.x to it.width })
  }
}
