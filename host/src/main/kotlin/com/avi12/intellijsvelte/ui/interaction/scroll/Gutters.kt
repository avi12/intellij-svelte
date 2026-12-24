package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.Gutter
import com.intellij.ui.components.JBScrollPane
import javax.swing.BorderFactory
import javax.swing.JScrollPane

private const val HAS_GUTTER = "intellij-svelte.scrollbarGutter"

/** `scrollbar-gutter`: the vertical bar keeps its room while nothing scrolls, and as much on the other side. */
internal object Gutters {
  fun apply(
    pane: JBScrollPane,
    gutter: Gutter?
  ) {
    val isUntouched = gutter == null && pane.getClientProperty(HAS_GUTTER) == null
    if (isUntouched) {
      return
    }
    pane.putClientProperty(HAS_GUTTER, gutter)
    val isBarHidden = pane.verticalScrollBarPolicy == JScrollPane.VERTICAL_SCROLLBAR_NEVER
    if (!isBarHidden) {
      pane.verticalScrollBarPolicy = policyOf(pane)
    }
    // A bar that lies over the content takes no room, so there is none to keep
    val isBoth = gutter == Gutter.BOTH_EDGES && !isBarHidden && !pane.isOverlappingScrollBar
    val room = pane.verticalScrollBar.preferredSize.width
    pane.viewportBorder = BorderFactory.createEmptyBorder(0, room, 0, 0).takeIf { isBoth }
    pane.revalidate()
  }

  /** When the vertical bar of [pane] is there: always when its gutter is stable, for its room is then taken. */
  fun policyOf(pane: JScrollPane): Int =
    JScrollPane.VERTICAL_SCROLLBAR_ALWAYS.takeIf { pane.getClientProperty(HAS_GUTTER) != null }
      ?: JScrollPane.VERTICAL_SCROLLBAR_AS_NEEDED
}
