package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.Anchoring
import java.awt.Component
import java.awt.Container
import javax.swing.JComponent
import javax.swing.JScrollPane

/** Finds the element whose place a scroll pane keeps, as CSS scroll anchoring picks it. */
internal object AnchorFinder {
  /** The first element in [view] that shows below [top], or the first inside it when its own start is above. */
  fun find(
    view: Component,
    top: Int
  ): Component? = within(view, top)

  private fun within(
    holder: Component,
    top: Int
  ): Component? {
    val isLeaf = holder is JScrollPane || holder !is Container
    if (isLeaf) {
      return null
    }
    val shown = holder.components.filter { it.isVisible && it.y + it.height > top && !isExcluded(it) }
    val first = shown.minWithOrNull(compareBy({ it.y }, { it.x })) ?: return null
    val isCutOff = first.y < top
    val inner = first.takeIf { isCutOff }?.let { within(it, top - it.y) }
    return inner ?: first
  }

  private fun isExcluded(component: Component): Boolean {
    val style = (component as? JComponent)?.let(ScrollItems::styleOf)
    return style?.anchoring == Anchoring.NONE
  }
}
