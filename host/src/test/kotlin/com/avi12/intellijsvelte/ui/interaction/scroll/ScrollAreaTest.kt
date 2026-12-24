package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.OnUiThread
import com.avi12.intellijsvelte.ui.style.Anchoring
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Gutter
import com.avi12.intellijsvelte.ui.style.ScrollPadding
import com.avi12.intellijsvelte.ui.style.ScrollStyle
import com.avi12.intellijsvelte.ui.style.SnapEdge
import com.avi12.intellijsvelte.ui.style.SnapType
import com.avi12.intellijsvelte.ui.style.TouchWay
import com.avi12.intellijsvelte.ui.style.length.Length
import com.intellij.util.ui.JBUI
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.extension.ExtendWith
import java.awt.Dimension
import java.awt.event.MouseEvent
import java.awt.event.MouseWheelEvent
import javax.swing.Box
import javax.swing.BoxLayout
import javax.swing.JPanel
import javax.swing.JScrollPane

private const val ROW = 50
private const val ROWS = 10
private const val TOUCH = 3

@ExtendWith(OnUiThread::class)
class ScrollAreaTest {
  private val rows = List(ROWS) { row() }
  private val content = JPanel().apply { layout = BoxLayout(this, BoxLayout.Y_AXIS) }
  private val area = ScrollArea(content)

  init {
    rows.forEach(content::add)
    area.border = null
    area.setSize(200, 200)
    layOut()
  }

  private fun row() =
    JPanel(null).apply {
      preferredSize = Dimension(100, ROW)
      minimumSize = preferredSize
      maximumSize = Dimension(Int.MAX_VALUE, ROW)
    }

  // A pane with no window validates only when it is laid out from the outside in
  private fun layOut() {
    area.doLayout()
    area.viewport.doLayout()
    content.doLayout()
    area.restOf().laidOut()
  }

  private val top: Int
    get() = area.viewport.viewPosition.y

  private fun wheel(
    amount: Int,
    type: Int = MouseWheelEvent.WHEEL_UNIT_SCROLL,
    y: Int = 10
  ) = MouseWheelEvent(area, MouseEvent.MOUSE_WHEEL, 0, 0, 10, y, 0, false, type, 3, amount)

  @Test
  fun `scrolling comes to rest at an element's edge`() {
    rows.forEach { ScrollItems.set(it, ScrollStyle(snapDown = SnapEdge.START)) }
    area.scrollBy(ScrollStyle(snapType = SnapType(isAcross = false, isDown = true, isMandatory = true)))
    area.verticalScrollBar.value = ROW + 20
    area.restOf().settle()
    assertEquals(ROW, top)
    area.verticalScrollBar.value = 2 * ROW - 10
    area.restOf().settle()
    assertEquals(2 * ROW, top)
  }

  @Test
  fun `a pane opens at its target once, clear of the padding and the margin`() {
    ScrollItems.set(rows[4], ScrollStyle(isInitialTarget = true, margin = Edges(top = 5)))
    area.scrollBy(ScrollStyle(padding = ScrollPadding(top = Length.Linear(0.0, percent = 10.0))))
    layOut()
    assertEquals(4 * ROW - JBUI.scale(5) - area.viewport.height / 10, top)
    area.verticalScrollBar.value = 0
    layOut()
    assertEquals(0, top, "the user scrolled away")
  }

  @Test
  fun `what the user looks at stays when something above grows`() {
    area.scrollBy(ScrollStyle(anchoring = Anchoring.AUTO))
    area.verticalScrollBar.value = 3 * ROW + 10
    val added = Box.createRigidArea(Dimension(100, 70))
    content.add(added, 0)
    layOut()
    assertEquals(3 * ROW + 10 + 70, top)

    area.scrollBy(ScrollStyle(anchoring = Anchoring.NONE))
    content.remove(added)
    layOut()
    assertEquals(3 * ROW + 10 + 70, top)
  }

  @Test
  fun `focus shows an element with its margin and scrolls no further`() {
    ScrollItems.set(rows[6], ScrollStyle(margin = Edges(bottom = 8)))
    IntoView.reveal(rows[6])
    val shown = area.viewport.height
    assertEquals(7 * ROW + JBUI.scale(8) - shown, top)
    IntoView.reveal(rows[5])
    assertEquals(7 * ROW + JBUI.scale(8) - shown, top)
  }

  @Test
  fun `a pane that contains its scroll keeps the wheel at its end`() {
    assertFalse(WheelRules.isKept(area, wheel(-1)), "auto passes it on")
    area.scrollBy(ScrollStyle(isContainedDown = true))
    assertTrue(WheelRules.isKept(area, wheel(-1)))
    assertFalse(WheelRules.isKept(area, wheel(1)))
    area.verticalScrollBar.value = area.verticalScrollBar.maximum
    assertTrue(WheelRules.isKept(area, wheel(1)))
  }

  @Test
  fun `a touch scrolls only the ways the element under it allows`() {
    ScrollItems.set(rows[0], ScrollStyle(touch = setOf(TouchWay.UP)))
    assertTrue(WheelRules.isKept(area, wheel(1, TOUCH)))
    assertFalse(WheelRules.isKept(area, wheel(-1, TOUCH)))
    assertFalse(WheelRules.isKept(area, wheel(1)), "a wheel is not a touch")
    assertFalse(WheelRules.isKept(area, wheel(1, TOUCH, ROW + 10)))
  }

  @Test
  fun `a stable gutter keeps the room of the bar and gives it back`() {
    area.scrollBy(ScrollStyle(gutter = Gutter.STABLE))
    assertEquals(JScrollPane.VERTICAL_SCROLLBAR_ALWAYS, area.verticalScrollBarPolicy)
    area.scrollBy(ScrollStyle())
    assertEquals(JScrollPane.VERTICAL_SCROLLBAR_AS_NEEDED, area.verticalScrollBarPolicy)
  }
}
