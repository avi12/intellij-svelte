package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Offsets
import com.avi12.intellijsvelte.ui.style.Position
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.util.ui.JBUI
import java.awt.Component
import java.awt.Container
import java.awt.Rectangle

/**
 * `position` after the layout: a relative child moves by its offsets from where the layout put it, an absolute one
 * is placed by them inside the panel's padding (its own panel is its containing block, positioned or not). An
 * absolute child with neither offset on an axis stays at the start of the panel's content on it.
 */
internal object Positioned {
  fun place(
    parent: Container,
    cells: Map<Component, Cell>
  ) {
    for (child in parent.components.filter { it.isVisible }) {
      val style = cells[child]?.style ?: continue
      val placement = style.placement
      when (placement.position) {
        Position.RELATIVE -> child.bounds = shifted(child.bounds, placement.offsets)
        Position.ABSOLUTE -> child.bounds = absolute(parent, child, style)
        Position.STATIC -> Unit
      }
    }
  }

  fun shifted(
    bounds: Rectangle,
    offsets: Offsets
  ): Rectangle {
    val shiftX = offsets.left?.let { JBUI.scale(it) } ?: offsets.right?.let { -JBUI.scale(it) } ?: 0
    val shiftY = offsets.top?.let { JBUI.scale(it) } ?: offsets.bottom?.let { -JBUI.scale(it) } ?: 0
    return Rectangle(bounds.x + shiftX, bounds.y + shiftY, bounds.width, bounds.height)
  }

  private fun absolute(
    parent: Container,
    child: Component,
    style: Style
  ): Rectangle {
    val offsets = style.placement.offsets
    val edge = parent.insets
    val room = Rectangle(edge.left, edge.top, parent.width - edge.total(true), parent.height - edge.total(false))
    val size = child.preferredSize
    // A set width wins over the far offset, as on the web
    val horizontal = offsets.left to offsets.right.takeIf { style.width == null || offsets.left == null }
    val vertical = offsets.top to offsets.bottom.takeIf { style.height == null || offsets.top == null }
    val (x, width) = axis(room.x, room.width, size.width, horizontal)
    val (y, height) = axis(room.y, room.height, size.height, vertical)
    return Rectangle(x, y, width, height)
  }

  // Both offsets stretch it between them; one pins that side; none leaves it at the start
  private fun axis(
    start: Int,
    length: Int,
    preferred: Int,
    sides: Pair<Int?, Int?>
  ): Pair<Int, Int> {
    val before = sides.first?.let { JBUI.scale(it) }
    val after = sides.second?.let { JBUI.scale(it) }
    return when {
      before != null && after != null -> start + before to (length - before - after).coerceAtLeast(0)
      after != null -> start + length - after - preferred to preferred
      else -> start + (before ?: 0) to preferred
    }
  }
}
