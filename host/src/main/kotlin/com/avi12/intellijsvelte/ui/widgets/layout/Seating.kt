package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.layout.position.isAnchored
import com.avi12.intellijsvelte.ui.layout.position.surface.Seat
import com.avi12.intellijsvelte.ui.style.Position
import com.avi12.intellijsvelte.ui.style.Style
import javax.swing.JComponent

/**
 * Which children of a [container] are shown over the whole surface, each with a [Seat] in its place: a `fixed` one, and
 * one placed by an element that may be outside the container, unless the container is positioned and so holds it.
 */
internal class Seating(
  private val container: JComponent
) {
  private val seats = HashMap<JComponent, Seat>()

  /** What stands in the container for this child. */
  fun standIn(child: UiNode): JComponent = seats[child.component] ?: child.component

  fun update(
    panel: Style,
    children: List<UiNode>
  ) {
    for (child in children) {
      val isLifted = isLifted(panel, child.style)
      val seat = seats[child.component]
      when {
        isLifted && seat == null -> lift(child)
        !isLifted && seat != null -> settle(child.component, seat)
        else -> seat?.style = child.style
      }
    }
  }

  /** The child at this position is going away. */
  fun remove(index: Int) {
    val standing = container.getComponent(index)
    container.remove(index)
    val seat = standing as? Seat ?: return
    seat.leave()
    seats.remove(seat.element)
  }

  private fun isLifted(
    panel: Style,
    child: Style
  ): Boolean =
    when (child.placement.position) {
      Position.FIXED -> true
      Position.ABSOLUTE -> child.isAnchored && !panel.placement.isPositioned
      else -> false
    }

  private fun lift(child: UiNode) {
    val index = container.getComponentZOrder(child.component)
    container.remove(index)
    val seat = Seat(child.component)
    seat.style = child.style
    seats[child.component] = seat
    container.add(seat, null, index)
  }

  private fun settle(
    element: JComponent,
    seat: Seat
  ) {
    val index = container.getComponentZOrder(seat)
    container.remove(index)
    seat.leave()
    seats.remove(element)
    container.add(element, null, index)
  }
}
