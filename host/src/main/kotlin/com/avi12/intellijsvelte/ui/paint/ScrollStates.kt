package com.avi12.intellijsvelte.ui.paint

import java.awt.Point
import javax.swing.JScrollPane

/**
 * What `scroll-state()` asks of a scroll pane: the sides it can still be scrolled towards, and those it was scrolled
 * towards last. A side changes only when it is reached or left, so a scroll sends few events.
 */
internal class ScrollStates(
  private val pane: JScrollPane,
  private val change: (state: HostState, isOn: Boolean) -> Unit
) {
  private var last = Point(pane.viewport.viewPosition)

  init {
    pane.viewport.addChangeListener { update() }
    update()
  }

  private fun update() {
    val position = pane.viewport.viewPosition
    val shown = pane.viewport.extentSize
    val whole = pane.viewport.viewSize
    change(HostState.SCROLLABLE_TOP, position.y > 0)
    change(HostState.SCROLLABLE_LEFT, position.x > 0)
    change(HostState.SCROLLABLE_BOTTOM, position.y + shown.height < whole.height)
    change(HostState.SCROLLABLE_RIGHT, position.x + shown.width < whole.width)
    val isScrolled = position != last
    if (isScrolled) {
      change(HostState.SCROLLED_TOP, position.y < last.y)
      change(HostState.SCROLLED_BOTTOM, position.y > last.y)
      change(HostState.SCROLLED_LEFT, position.x < last.x)
      change(HostState.SCROLLED_RIGHT, position.x > last.x)
      last = Point(position)
    }
  }
}
