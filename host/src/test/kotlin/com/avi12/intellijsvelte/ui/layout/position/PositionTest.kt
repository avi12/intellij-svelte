package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.PaintOrder
import com.avi12.intellijsvelte.ui.layout.box
import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.layout.laidOut
import com.avi12.intellijsvelte.ui.layout.styleOf
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Point
import java.awt.Rectangle
import javax.swing.JViewport

class PositionTest {
  private fun absolute(style: String) =
    laidOut("", box(20, 10) to """"position":"absolute",$style""").at(200, 100).single()

  @Test
  fun `offsets are lengths and shares of the panel`() {
    assertEquals(Rectangle(100, 25, 20, 10), absolute(""""left":"50%","top":"25%""""))
    assertEquals(Rectangle(176, 45, 20, 10), absolute(""""right":4,"bottom":"calc(50% + -5px)""""))
    assertEquals(Rectangle(10, 20, 170, 50), absolute(""""left":10,"right":20,"top":"20%","bottom":30"""))
  }

  @Test
  fun `automatic margins center a sized element between its insets`() {
    assertEquals(
      Rectangle(80, 30, 40, 40),
      absolute(
        """"left":0,"right":0,"top":0,"bottom":0,"width":40,"height":40,"marginLeft":"auto","marginRight":"auto","marginTop":"auto","marginBottom":"auto""""
      )
    )
    assertEquals(
      Rectangle(90, 90, 20, 10),
      absolute(""""left":0,"right":0,"top":0,"bottom":0,"justifySelf":"center","alignSelf":"end"""")
    )
  }

  @Test
  fun `with no offset an element is where its panel would have it alone`() {
    val row = """"display":"flex","justifyContent":"end","alignItems":"center""""
    val alone = laidOut(row, box(20, 10) to """"position":"absolute"""", box(60, 10) to "").at(200, 100)
    assertEquals(Rectangle(180, 45, 20, 10), alone.first())
    val grid =
      laidOut(
        """"display":"grid","justifyItems":"center"""",
        box(20, 10) to """"position":"absolute","top":5"""
      )
    assertEquals(Rectangle(90, 5, 20, 10), grid.at(200, 100).single())
    assertEquals(Rectangle(0, 0, 20, 10), absolute(""""zIndex":1"""))
  }

  @Test
  fun `a relative element moves by a share too`() {
    val moved = laidOut("", box(20, 10) to """"position":"relative","left":"10%","top":-2""").at(200, 100).single()
    assertEquals(20 to -2, moved.x to moved.y)
  }

  @Test
  fun `an element sticks between its insets and never leaves its panel`() {
    val own = Stretch(100, 20)
    val panel = Stretch(0, 400)
    assertEquals(100, stickyStart(own, Stretch(50, 100), panel, 10.0, null))
    assertEquals(160, stickyStart(own, Stretch(150, 100), panel, 10.0, null))
    assertEquals(380, stickyStart(own, Stretch(395, 100), panel, 10.0, null))
    assertEquals(30, stickyStart(own, Stretch(0, 60), panel, null, 10.0))
  }

  @Test
  fun `a sticky child follows its scroll pane`() {
    val list =
      laidOut("", box(20, 10) to """"position":"sticky","top":0""", box(20, 300) to "")
    val viewport = JViewport()
    viewport.view = list.panel
    viewport.setSize(100, 50)
    list.panel.setSize(100, 310)
    list.panel.doLayout()
    val head = list.panel.getComponent(0)
    assertEquals(0, head.y)
    viewport.viewPosition = Point(0, 120)
    assertEquals(120, head.y)
    viewport.viewPosition = Point(0, 0)
    assertEquals(0, head.y)
  }

  @Test
  fun `z-index counts for positioned children, and for all of a flex or grid panel`() {
    val children = listOf(styleOf(""""zIndex":2"""), styleOf(""""position":"relative""""), styleOf(""))
    assertEquals(listOf(0, 2, 1), PaintOrder(styleOf(""), children).bottomToTop())
    assertEquals(listOf(2, 1, 0), PaintOrder(styleOf(""""display":"flex""""), children).bottomToTop())
    val behind = listOf(styleOf(""), styleOf(""""position":"relative","zIndex":-1"""))
    assertEquals(listOf(1, 0), PaintOrder(styleOf(""), behind).bottomToTop())
  }
}
