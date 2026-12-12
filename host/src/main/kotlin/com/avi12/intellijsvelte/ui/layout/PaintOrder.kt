package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Style

/**
 * The order children paint in, as the web stacks them: a negative `z-index` under everything, then the children in
 * the flow, then positioned ones with no `z-index` or 0, then the positive ones, the markup breaking ties.
 */
internal object PaintOrder {
  /** Child indices from the one painted first (at the bottom) to the one on top. */
  fun bottomToTop(children: List<Style>): List<Int> =
    children.indices.sortedWith(
      compareBy({ layer(children[it]) }, {
        children[it].placement.zIndex
          ?: 0
      })
    )

  /** Whether any child paints out of the markup's order. */
  fun isReordered(children: List<Style>): Boolean =
    children.any {
      it.placement.isPositioned ||
        it.placement.zIndex != null
    }

  private fun layer(child: Style): Int {
    val zIndex = child.placement.zIndex ?: 0
    return when {
      zIndex < 0 -> BELOW
      child.placement.isPositioned || zIndex > 0 -> ABOVE
      else -> FLOW
    }
  }

  private const val BELOW = 0
  private const val FLOW = 1
  private const val ABOVE = 2
}
