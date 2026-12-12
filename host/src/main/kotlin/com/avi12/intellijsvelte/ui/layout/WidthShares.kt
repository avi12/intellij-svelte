package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.StyleApplier
import java.awt.Component
import java.awt.Container
import javax.swing.JComponent

/** The percent widths of a panel's children, kept as pixels of the panel's current width. */
internal class WidthShares(
  private val cells: Map<Component, Cell>
) {
  // The parent width (CSS pixels) each child's percent sizes were last resolved against
  private val resolvedAgainst = HashMap<Component, Int>()

  fun forget(child: Component) {
    resolvedAgainst.remove(child)
  }

  /** What a percent width asks for is known once the parent has a width: it becomes the child's pixel sizes. */
  fun resolve(parent: Container) {
    val available = WidthShare.css(parent.width - parent.insets.total(true))
    val hasNoWidth = available <= 0
    if (hasNoWidth) {
      return
    }
    for ((child, cell) in cells) {
      val isStale = cell.style.hasWidthShare && resolvedAgainst[child] != available
      val isStaleComponent = isStale && child is JComponent
      if (isStaleComponent) {
        resolvedAgainst[child] = available
        StyleApplier.applySizes(child, WidthShare.resolve(cell.style, available))
      }
    }
  }

  // A component that answers its own preferred size (wrapping text) gets the share by its bounds instead
  fun hold(parent: Container) {
    val available = WidthShare.css(parent.width - parent.insets.total(true))
    for (child in parent.components.filter { it.isVisible }) {
      val cell = cells[child]?.takeIf { it.style.hasWidthShare && available > 0 } ?: continue
      val bounds = child.bounds
      val width = WidthShare.widthOf(cell.style, WidthShare.resolve(cell.style, available), bounds.width)
      val isResized = width != bounds.width
      if (isResized) {
        val shift = alignedOffset(cell.anchor.horizontal, bounds.width - width)
        child.setBounds(bounds.x + shift, bounds.y, width, bounds.height)
      }
    }
  }
}
