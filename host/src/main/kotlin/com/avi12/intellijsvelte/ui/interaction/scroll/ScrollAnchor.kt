package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.Anchoring
import java.awt.Component
import javax.swing.SwingUtilities

/** `overflow-anchor: auto`: the element the user looks at, and how far a layout moved it. */
internal class ScrollAnchor(
  private val area: ScrollArea
) {
  private var element: Component? = null
  private var top = 0

  private val isOn: Boolean
    get() = area.scrolling.anchoring == Anchoring.AUTO

  /** How far the element moved in [view] since it was remembered; null when there is nothing to go back to. */
  fun shift(view: Component): Int? {
    val bar = area.verticalScrollBar
    // At the very start what is added above is what the user wants to see
    val isAtStart = bar.value <= bar.minimum
    val kept = element?.takeIf { isOn && !isAtStart && SwingUtilities.isDescendingFrom(it, view) }
    return kept?.let { ScrollItems.placeOf(it, view).y - top }
  }

  fun remember() {
    val view = area.viewport?.view?.takeIf { isOn }
    element = view?.let { AnchorFinder.find(it, area.viewport.viewPosition.y) }
    top = element?.let { ScrollItems.placeOf(it, area.viewport.view).y } ?: 0
  }
}
