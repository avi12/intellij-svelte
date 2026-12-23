package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Style

/**
 * The order children paint in, as the web stacks them: a negative `z-index` under everything, then the children in
 * the flow, then positioned ones with no `z-index` or 0, then the positive ones, the markup breaking ties. A child
 * that is not positioned takes a `z-index` only in a flex or grid panel.
 */
internal class PaintOrder(
  panel: Style,
  private val children: List<Style>
) {
  private val isStackingAll = panel.display == Display.FLEX || panel.display == Display.GRID

  /** Child indices from the one painted first (at the bottom) to the one on top. */
  fun bottomToTop(): List<Int> =
    children.indices.sortedWith(
      compareBy({ layer(children[it]) }, {
        indexOf(children[it])
          ?: 0
      })
    )

  /** Whether any child paints out of the markup's order. */
  val isReordered: Boolean
    get() = children.any { it.placement.isPositioned || indexOf(it) != null }

  private fun indexOf(child: Style): Int? =
    child.placement.zIndex.takeIf {
      isStackingAll ||
        child.placement.isPositioned
    }

  private fun layer(child: Style): Int {
    val zIndex = indexOf(child)
    return when {
      zIndex != null && zIndex < 0 -> BELOW
      child.placement.isPositioned || zIndex != null -> ABOVE
      else -> FLOW
    }
  }

  private companion object {
    const val BELOW = 0
    const val FLOW = 1
    const val ABOVE = 2
  }
}
