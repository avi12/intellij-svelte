package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.ScrollStyle
import java.awt.Component
import java.awt.Container
import java.awt.Rectangle
import javax.swing.JComponent
import javax.swing.JScrollPane
import javax.swing.SwingUtilities

private const val STYLE = "intellij-svelte.scrollStyle"

/** An element inside a scroll pane, what its style says of scrolling to it, and its place in the pane's content. */
internal data class ScrollItem(
  val component: JComponent,
  val style: ScrollStyle,
  val bounds: Rectangle
)

/** The elements of a scroll pane that say how they are scrolled to, which each component carries. */
internal object ScrollItems {
  fun set(
    component: JComponent,
    style: ScrollStyle
  ) {
    val isTarget = style.isInitialTarget && styleOf(component)?.isInitialTarget != true
    component.putClientProperty(STYLE, style.takeIf { it != ScrollStyle() })
    if (isTarget) {
      // The element gets its style before it has a place in the pane
      SwingUtilities.invokeLater { areaOf(component)?.openAtTarget() }
    }
  }

  /** The nearest pane that scrolls [component]. */
  fun areaOf(component: Component): ScrollArea? =
    SwingUtilities.getAncestorOfClass(ScrollArea::class.java, component) as? ScrollArea

  fun styleOf(component: JComponent): ScrollStyle? = component.getClientProperty(STYLE) as? ScrollStyle

  /** Those in [view] whose style is one [isWanted] says yes to; an inner scroll pane keeps its own to itself. */
  fun within(
    view: Component,
    isWanted: (ScrollStyle) -> Boolean
  ): List<ScrollItem> {
    val found = mutableListOf<ScrollItem>()
    collect(view, view, isWanted, found)
    return found
  }

  /** The place of [component] in [view]. */
  fun placeOf(
    component: Component,
    view: Component
  ): Rectangle = SwingUtilities.convertRectangle(component.parent, component.bounds, view)

  private fun collect(
    component: Component,
    view: Component,
    isWanted: (ScrollStyle) -> Boolean,
    found: MutableList<ScrollItem>
  ) {
    if (!component.isVisible) {
      return
    }
    val style = (component as? JComponent)?.let(::styleOf)
    style?.takeIf(isWanted)?.let { found += ScrollItem(component, it, placeOf(component, view)) }
    val isNested = component is JScrollPane
    if (!isNested) {
      (component as? Container)?.components?.forEach { collect(it, view, isWanted, found) }
    }
  }
}
