package com.avi12.intellijsvelte.ui.layout.position.surface

import com.avi12.intellijsvelte.ui.layout.position.placeOutOfFlow
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import java.awt.Component

/** Over the whole of a surface: the elements placed in it rather than in their own panel. Between them it is not there. */
internal class TopLayer : EffectsPanel(null) {
  private val seats = mutableListOf<Seat>()
  private var isArranging = false

  init {
    isOpaque = false
  }

  fun hold(seat: Seat) {
    seats += seat
    add(seat.element)
    revalidate()
  }

  fun release(seat: Seat) {
    val area = seat.element.bounds
    seats -= seat
    remove(seat.element)
    repaint(area)
  }

  // The mouse and the wheel reach what is under it
  override fun contains(
    x: Int,
    y: Int
  ): Boolean = components.any { it.isVisible && it.bounds.contains(x, y) }

  override fun isOptimizedDrawingEnabled() = false

  override fun doLayout() = arrange()

  /** Places every element again: something it is placed in or by has moved. */
  fun arrange() {
    if (isArranging) {
      return
    }
    isArranging = true
    try {
      stack()
      seats.toList().forEach(::place)
    } finally {
      isArranging = false
    }
  }

  // Swing paints the last child first, so the top one goes first; of equals the later one is on top
  private fun stack() {
    val order = seats.sortedBy { it.style.placement.zIndex ?: 0 }.asReversed()
    order.forEachIndexed { index, seat ->
      val isMoved = getComponentZOrder(seat.element) != index
      if (isMoved) {
        setComponentZOrder(seat.element, index)
      }
    }
  }

  private fun place(seat: Seat) {
    val isShown =
      generateSequence<Component>(
        seat.parent
      ) { it.parent }.takeWhile { it !== parent }.all { it.isVisible }
    if (!isShown) {
      seat.element.setSize(0, 0)
      return
    }
    placeOutOfFlow(seat.element, seat.style, seat.placeIn(this), ::arrange)
    seat.element.validate()
  }
}
