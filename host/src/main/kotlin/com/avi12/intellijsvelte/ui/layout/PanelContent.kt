package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Containment
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.isFlexRow
import com.avi12.intellijsvelte.ui.style.isHeightOpen
import java.awt.Container
import java.awt.Dimension
import java.awt.Rectangle

/** The box inside a panel's padding and border. */
internal fun Container.contentBounds(): Rectangle {
  val edge = insets
  return Rectangle(edge.left, edge.top, contentWidth(width), (height - edge.total(false)).coerceAtLeast(0))
}

/** What the padding and the border leave of a [width] of the panel. */
internal fun Container.contentWidth(width: Int): Int = (width - insets.total(true)).coerceAtLeast(0)

/** The size of the panel around content of this size. */
internal fun Container.around(content: Dimension): Dimension {
  val edge = insets
  return Dimension(content.width + edge.total(true), content.height + edge.total(false))
}

/** What the panel asks for: its content, but on a side `contain` keeps the content out of, what the style says there. */
internal fun Containment.sizeOf(
  width: Int?,
  content: (width: Int?) -> Dimension
): Dimension {
  val held = width ?: scaled(this.width).takeIf { isWidthOwn }
  val natural = content(held)
  return Dimension(held.takeIf { isWidthOwn } ?: natural.width, scaled(height).takeIf { isHeightOwn } ?: natural.height)
}

/**
 * Whether a panel's height is its own, and not what its content comes to: a share of it can then be worked out. What
 * is no flex panel, such as a tool window, gives its content a height of its own.
 */
internal fun FlexLayout.isHeightKnown(container: Container): Boolean {
  val above = container.parent
  val outer = above?.layout as? FlexLayout ?: return true
  val style = outer.styleOf(container) ?: return false
  return style.height != null || (isHeightGiven(style, outer.panel) && outer.isHeightKnown(above))
}

private fun isHeightGiven(
  style: Style,
  panel: Style
): Boolean {
  val isStretched = panel.isFlexRow && style.isHeightOpen
  return isStretched || style.grow > 0 || !style.isHeightOpen
}
