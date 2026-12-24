package com.avi12.intellijsvelte.ui.paint

import java.awt.Point
import javax.swing.JComponent

private const val MOVED = "intellij-svelte.stuck"

/** What `scroll-state(stuck)` asks of a sticky element: the sides of its scroll pane it is held at. */
internal object StuckStates {
  /** Notes where a sticky element sits, next to [home], where the layout put it. */
  fun note(
    element: JComponent,
    home: Point
  ) = element.putClientProperty(MOVED, Point(element.x - home.x, element.y - home.y))

  /** An element that is no longer sticky is stuck nowhere. */
  fun forget(element: JComponent) = element.putClientProperty(MOVED, null)

  /** Tells each side as [element] is held at it or let go. */
  fun follow(
    element: JComponent,
    change: (state: HostState, isOn: Boolean) -> Unit
  ) = element.addPropertyChangeListener(MOVED) {
    val moved = it.newValue as? Point ?: Point()
    change(HostState.STUCK_TOP, moved.y > 0)
    change(HostState.STUCK_BOTTOM, moved.y < 0)
    change(HostState.STUCK_LEFT, moved.x > 0)
    change(HostState.STUCK_RIGHT, moved.x < 0)
  }
}
