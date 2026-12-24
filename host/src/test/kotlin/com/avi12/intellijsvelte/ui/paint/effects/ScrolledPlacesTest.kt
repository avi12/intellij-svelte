package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.whitePanel
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.Dimension
import java.awt.Point
import java.awt.Rectangle
import javax.swing.JPanel
import javax.swing.JScrollPane
import javax.swing.JViewport
import javax.swing.border.EmptyBorder

class ScrolledPlacesTest {
  private val content = JPanel().apply { preferredSize = Dimension(30, 300) }
  private val pane = JScrollPane(content, JScrollPane.VERTICAL_SCROLLBAR_NEVER, JScrollPane.HORIZONTAL_SCROLLBAR_NEVER)
  private val window = whitePanel(100)

  init {
    pane.border = EmptyBorder(2, 2, 2, 2)
    pane.setBounds(10, 10, 50, 50)
    window.add(pane)
    pane.doLayout()
    pane.viewport.doLayout()
  }

  @Test
  fun `a local picture is placed in all that scrolls and goes with it`() {
    pane.viewport.viewPosition = Point(0, 40)
    val place = ScrolledPlaces.contentOf(pane)?.bounds
    assertEquals(Rectangle(12, 12 - 40, 46, 300), place)
    assertEquals(JViewport.SIMPLE_SCROLL_MODE, pane.viewport.scrollMode)
    assertNull(ScrolledPlaces.contentOf(content))
  }

  @Test
  fun `a fixed picture is placed in the window, wherever the element is in it`() {
    val inner = EffectsPanel(null).apply { setBounds(20, 30, 60, 60) }
    val element = JPanel().apply { setBounds(5, 5, 10, 10) }
    window.add(inner)
    inner.add(element)
    assertEquals(Rectangle(-20, -30, 100, 100), ScrolledPlaces.windowOf(element).bounds)
  }
}
