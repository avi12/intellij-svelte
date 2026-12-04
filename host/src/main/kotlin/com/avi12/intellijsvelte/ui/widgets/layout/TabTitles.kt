package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.style.cursor.CursorKind
import java.awt.Component
import java.awt.Container
import java.awt.Cursor
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.JTabbedPane

/**
 * The titles on a tab strip, which are what is pressed: the app hears of a click on one, the selected one included,
 * and a stylesheet's cursor shows over them only.
 */
internal class TabTitles(
  private val tabs: JTabbedPane,
  private val onClick: (index: Int) -> Unit
) : MouseAdapter() {
  var cursor = CursorKind.DEFAULT

  init {
    tabs.addMouseListener(this)
    tabs.addMouseMotionListener(this)
  }

  override fun mouseClicked(event: MouseEvent) {
    val index = titleAt(event)
    val isTitle = index >= 0
    if (isTitle) {
      onClick(index)
    }
  }

  override fun mouseMoved(event: MouseEvent) {
    val isOverTitle = titleAt(event) >= 0
    val shown = cursor.takeIf { isOverTitle } ?: CursorKind.DEFAULT
    val cursorShown = Cursor.getPredefinedCursor(shown.awtType)
    tabs.cursor = cursorShown

    // A scrolling strip draws its titles in parts of its own, whose cursor is the one the pointer shows
    val parts = ArrayDeque<Component>()
    parts.addAll(tabs.components)
    while (parts.isNotEmpty()) {
      val part = parts.removeFirst()
      val isContent = tabs.indexOfComponent(part) >= 0
      if (isContent) {
        continue
      }
      part.cursor = cursorShown
      if (part is Container) {
        parts.addAll(part.components)
      }
    }
  }

  private fun titleAt(event: MouseEvent) = tabs.indexAtLocation(event.x, event.y)
}
