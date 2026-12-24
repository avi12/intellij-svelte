package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.SnapEdge
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.intellij.ui.scale.JBUIScale
import com.intellij.util.ui.JBUI
import java.awt.Component
import java.awt.Rectangle
import javax.swing.JComponent
import javax.swing.JScrollBar
import javax.swing.SwingUtilities
import kotlin.math.roundToInt

/** An axis of a scroll pane: its bar, its port, and an element's place on it. */
internal enum class ScrollAxis {
  ACROSS,
  DOWN;

  fun barOf(area: ScrollArea): JScrollBar = area.horizontalScrollBar.takeIf { this == ACROSS } ?: area.verticalScrollBar

  fun portOf(area: ScrollArea): SnapPort {
    val view = area.viewport.view
    val shown = area.viewport.extentSize
    val padding = area.scrolling.padding
    val extent = shown.width.takeIf { this == ACROSS } ?: shown.height
    val whole = (view?.width.takeIf { this == ACROSS } ?: view?.height.takeIf { this == DOWN }) ?: 0
    val basis = LengthBasis(extent.toDouble(), JBUIScale.scale(1f).toDouble())

    fun pixels(room: Length?) = room?.on(basis)?.roundToInt() ?: 0
    val before = padding.left.takeIf { this == ACROSS } ?: padding.top.takeIf { this == DOWN }
    val after = padding.right.takeIf { this == ACROSS } ?: padding.bottom.takeIf { this == DOWN }
    return SnapPort(extent, whole - extent, pixels(before), pixels(after))
  }

  fun edgeOf(item: ScrollItem): SnapEdge? = item.style.snapAcross.takeIf { this == ACROSS } ?: downEdgeOf(item)

  private fun downEdgeOf(item: ScrollItem) = item.style.snapDown.takeIf { this == DOWN }

  /** Where [bounds] is on this axis, with the element's `scroll-margin` around it. */
  fun spanOf(
    bounds: Rectangle,
    item: ScrollItem?,
    edge: SnapEdge
  ): SnapSpan {
    val margin = item?.style?.margin
    val isStopping = item?.style?.isStopping == true
    val (before, after) =
      when (this) {
        ACROSS -> (margin?.left ?: 0) to (margin?.right ?: 0)
        DOWN -> (margin?.top ?: 0) to (margin?.bottom ?: 0)
      }
    val start = bounds.x.takeIf { this == ACROSS } ?: bounds.y
    val length = bounds.width.takeIf { this == ACROSS } ?: bounds.height
    return SnapSpan(start - JBUI.scale(before), start + length + JBUI.scale(after), edge, isStopping)
  }
}

/** Scrolls to an element as the web's `scrollIntoView` does, minding its `scroll-margin` and the `scroll-padding`. */
internal object IntoView {
  /** The least scrolling of every pane around [component] that shows it: what the web does for one that gets the focus. */
  fun reveal(component: Component) {
    val areas =
      generateSequence(component.parent) { it.parent }.filterIsInstance<ScrollArea>().toList()
    for (area in areas) {
      reveal(component, area)
    }
  }

  private fun reveal(
    component: Component,
    area: ScrollArea
  ) {
    val view = area.viewport.view
    val isElsewhere = view == null || component === view || !SwingUtilities.isDescendingFrom(component, view)
    if (isElsewhere) {
      return
    }
    val bounds = ScrollItems.placeOf(component, view)
    for (axis in ScrollAxis.entries) {
      val bar = axis.barOf(area)
      val target = axis.portOf(area).nearest(bar.value, axis.spanOf(bounds, itemOf(component, bounds), SnapEdge.START))
      val isMoved = target != bar.value
      if (isMoved) {
        ScrollGlide.to(bar, target, area.scrolling.isSmooth)
      }
    }
  }

  private fun itemOf(
    component: Component,
    bounds: Rectangle
  ): ScrollItem? {
    val element = component as? JComponent
    val style = element?.let(ScrollItems::styleOf) ?: return null
    return ScrollItem(element, style, bounds)
  }
}
