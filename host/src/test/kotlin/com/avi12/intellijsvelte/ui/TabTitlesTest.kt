package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import com.avi12.intellijsvelte.ui.style.cursor.Cursors
import com.avi12.intellijsvelte.ui.widgets.layout.TabTitles
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Cursor
import java.awt.event.MouseEvent
import javax.swing.JPanel
import javax.swing.JTabbedPane
import javax.swing.SwingUtilities

class TabTitlesTest {
  @Test
  fun `the hand shows over a title and not over the rest of the strip`() {
    val tabs = JTabbedPane()
    tabs.addTab("Ask", JPanel())
    tabs.setSize(400, 200)
    tabs.doLayout()
    val clicked = mutableListOf<Int>()
    TabTitles(tabs) { clicked += it }.cursor = CursorKind.POINTER

    fun cursorAt(
      x: Int,
      y: Int
    ): Int {
      tabs.dispatchEvent(MouseEvent(tabs, MouseEvent.MOUSE_MOVED, 0, 0, x, y, 0, false))
      return tabs.cursor.type
    }
    val title = tabs.getBoundsAt(0)

    assertEquals(Cursor.HAND_CURSOR, cursorAt(title.centerX.toInt(), title.centerY.toInt()))
    assertEquals(Cursor.DEFAULT_CURSOR, cursorAt(390, title.centerY.toInt()))

    val (x, y) = title.centerX.toInt() to title.centerY.toInt()
    tabs.dispatchEvent(MouseEvent(tabs, MouseEvent.MOUSE_CLICKED, 0, 0, x, y, 1, false))
    tabs.dispatchEvent(MouseEvent(tabs, MouseEvent.MOUSE_CLICKED, 0, 0, 390, y, 1, false))
    assertEquals(listOf(0), clicked)
  }

  @Test
  fun `a scrolling strip, whose titles have parts of their own, shows the hand over a title only`() {
    val tabs = JTabbedPane(JTabbedPane.TOP, JTabbedPane.SCROLL_TAB_LAYOUT)
    tabs.addTab("Ask", JPanel())
    tabs.setSize(400, 200)
    tabs.doLayout()
    for (part in tabs.components) {
      part.doLayout()
    }
    Cursors.apply(tabs, CursorKind.POINTER)
    TabTitles(tabs) {}.cursor = CursorKind.POINTER
    val title = tabs.getBoundsAt(0)

    fun shownAt(x: Int): Int {
      val across = title.centerY.toInt()
      tabs.dispatchEvent(MouseEvent(tabs, MouseEvent.MOUSE_MOVED, 0, 0, x, across, 0, false))
      return SwingUtilities.getDeepestComponentAt(tabs, x, across).cursor.type
    }

    assertEquals(Cursor.HAND_CURSOR, shownAt(title.centerX.toInt()))
    assertEquals(Cursor.DEFAULT_CURSOR, shownAt(390))
  }
}
