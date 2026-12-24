package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.SnapEdge
import java.awt.Component
import javax.swing.JComponent
import javax.swing.Timer

/** How long nothing scrolls before a snap: longer than the pause between two turns of a wheel. */
private const val SETTLE_MILLIS = 120

/**
 * Where a scroll pane stays: `scroll-snap-type` once scrolling ends, `scroll-initial-target` when it opens, and
 * `overflow-anchor` when what is above the view changes its size.
 */
internal class ScrollRest(
  private val area: ScrollArea
) {
  private val settling = Timer(SETTLE_MILLIS) { settle() }.apply { isRepeats = false }
  private val restedAt = ScrollAxis.entries.associateWith { it.barOf(area).value }.toMutableMap()
  private val snapped = mutableMapOf<ScrollAxis, JComponent>()
  private var isMovedHere = false
  private var hasOpened = false
  private val anchor = ScrollAnchor(area)

  init {
    for (axis in ScrollAxis.entries) {
      axis.barOf(area).model.addChangeListener { moved() }
    }
  }

  fun restyle() {
    anchor.remember()
    settle()
  }

  /** The pane laid its content out: it opens at its target, or goes back to what the user was looking at. */
  fun laidOut() {
    val view = area.viewport?.view
    val isUnready = view == null || area.viewport.extentSize.height <= 0 || view.height <= 0
    if (isUnready) {
      return
    }
    open(view)
    anchor.shift(view)?.let { move(ScrollAxis.DOWN, area.verticalScrollBar.value + it) }
    anchor.remember()
    keepSnapped()
  }

  /** Goes to where the scrolling that ended comes to rest. */
  fun settle() {
    val type = area.scrolling.snapType ?: return
    val isDragged = ScrollAxis.entries.any { it.barOf(area).valueIsAdjusting || ScrollGlide.isGliding(it.barOf(area)) }
    if (isDragged) {
      settling.restart()
      return
    }
    for (axis in ScrollAxis.entries) {
      val isSnapping = type.isAcross.takeIf { axis == ScrollAxis.ACROSS } ?: type.isDown
      if (isSnapping) {
        rest(axis, type.isMandatory)
      }
    }
  }

  private fun rest(
    axis: ScrollAxis,
    isMandatory: Boolean
  ) {
    val bar = axis.barOf(area)
    val port = axis.portOf(area)
    val spans = spansOf(axis)
    val target = SnapPlanner.rest(restedAt[axis] ?: 0, bar.value, spans.map { it.second }, port, isMandatory)
    val place = target ?: bar.value
    restedAt[axis] = place
    snapped.remove(axis)
    spans.firstOrNull { port.positionOf(it.second) == place }?.let { snapped[axis] = it.first.component }
    target?.let { ScrollGlide.to(bar, it, isSmooth = true) }
  }

  private fun spansOf(axis: ScrollAxis): List<Pair<ScrollItem, SnapSpan>> {
    val view = area.viewport.view ?: return emptyList()
    return ScrollItems.within(view) { it.snapDown != null || it.snapAcross != null }.mapNotNull { item ->
      axis.edgeOf(item)?.let { item to axis.spanOf(item.bounds, item, it) }
    }
  }

  private fun open(view: Component) {
    // Where the user scrolled already is where the pane stays
    hasOpened = hasOpened || ScrollAxis.entries.any { it.barOf(area).value > it.barOf(area).minimum }
    if (hasOpened) {
      return
    }
    val target = ScrollItems.within(view) { it.isInitialTarget }.firstOrNull() ?: return
    hasOpened = true
    for (axis in ScrollAxis.entries) {
      val port = axis.portOf(area)
      val place = port.positionOf(axis.spanOf(target.bounds, target, SnapEdge.START))
      move(axis, place)
    }
  }

  // Content that changed keeps the element it rested at, as the web snaps again after a layout
  private fun keepSnapped() {
    for ((axis, component) in snapped.toMap()) {
      val isBusy = settling.isRunning || ScrollGlide.isGliding(axis.barOf(area))
      val span = spansOf(axis).firstOrNull { it.first.component === component }?.second
      span?.takeUnless { isBusy }?.let { move(axis, axis.portOf(area).positionOf(it)) }
    }
  }

  private fun move(
    axis: ScrollAxis,
    place: Int
  ) {
    val bar = axis.barOf(area)
    val isThere = bar.value == place
    if (isThere) {
      return
    }
    isMovedHere = true
    bar.model.value = place
    isMovedHere = false
    restedAt[axis] = bar.value
  }

  private fun moved() {
    anchor.remember()
    val isUsers = !isMovedHere && ScrollAxis.entries.none { ScrollGlide.isGliding(it.barOf(area)) }
    val isSnapping = isUsers && area.scrolling.snapType != null
    if (isSnapping) {
      settling.restart()
    }
  }
}
