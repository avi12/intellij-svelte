package com.avi12.intellijsvelte.ui.widgets.layout

import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import java.awt.BorderLayout
import java.awt.Dimension
import java.awt.Rectangle
import javax.swing.BoundedRangeModel
import javax.swing.JComponent
import javax.swing.Scrollable
import javax.swing.event.ChangeListener

private const val UNIT_INCREMENT = 16

/** Holds a scroll pane's child at the width of the viewport, so its text wraps instead of scrolling sideways. */
internal class FittedWidthView(
  content: JComponent
) : EffectsPanel(BorderLayout()),
  Scrollable {
  init {
    isOpaque = false
    add(content, BorderLayout.CENTER)
  }

  override fun getPreferredScrollableViewportSize(): Dimension = preferredSize

  override fun getScrollableUnitIncrement(
    visible: Rectangle,
    orientation: Int,
    direction: Int
  ): Int = UNIT_INCREMENT

  override fun getScrollableBlockIncrement(
    visible: Rectangle,
    orientation: Int,
    direction: Int
  ): Int = visible.height

  override fun getScrollableTracksViewportWidth(): Boolean = true

  override fun getScrollableTracksViewportHeight(): Boolean = false
}

/**
 * Keeps a scroll bar at its end while the content grows, until the user scrolls away from it; scrolling back to the
 * end follows again.
 */
internal class EndFollower(
  private val model: BoundedRangeModel
) {
  private var isAtEnd = true
  private var maximum = model.maximum
  private var extent = model.extent

  private val listener =
    ChangeListener {
      val isResized = model.maximum != maximum || model.extent != extent
      maximum = model.maximum
      extent = model.extent
      if (!isResized) {
        isAtEnd = model.value + model.extent >= model.maximum
      } else if (isAtEnd) {
        model.value = model.maximum - model.extent
      }
    }

  fun start() {
    model.removeChangeListener(listener)
    model.addChangeListener(listener)
    isAtEnd = true
    model.value = model.maximum - model.extent
  }

  fun stop() = model.removeChangeListener(listener)
}
