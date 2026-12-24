package com.avi12.intellijsvelte.ui.interaction.scroll

import com.avi12.intellijsvelte.ui.style.TouchWay
import java.awt.Component
import java.awt.event.MouseWheelEvent
import javax.swing.JComponent
import javax.swing.JScrollBar
import javax.swing.SwingUtilities

// How JetBrains' Java marks a wheel event that a finger on a touch screen made
private val TOUCH_SCROLLS = 2..4

/** What a scroll pane does not pass on to the ones around it, nor do itself. */
internal object WheelRules {
  /** Whether [area] ends [event] here: it is at its end and contains the scroll, or a touch may not scroll this way. */
  fun isKept(
    area: ScrollArea,
    event: MouseWheelEvent
  ): Boolean {
    val amount = event.preciseWheelRotation
    val isStill = amount == 0.0
    if (isStill) {
      return false
    }
    val isAcross = event.isShiftDown
    val isRefused = event.scrollType in TOUCH_SCROLLS && wayOf(isAcross, amount) !in waysFrom(area, event)
    if (isRefused) {
      return true
    }
    val style = area.scrolling
    val isContained = style.isContainedAcross.takeIf { isAcross } ?: style.isContainedDown
    val bar = area.horizontalScrollBar.takeIf { isAcross } ?: area.verticalScrollBar
    return isContained && isAtEnd(bar, amount)
  }

  fun isAtEnd(
    bar: JScrollBar,
    amount: Double
  ): Boolean {
    val isForward = amount > 0
    if (isForward) {
      return bar.value + bar.visibleAmount >= bar.maximum
    }
    return bar.value <= bar.minimum
  }

  private fun wayOf(
    isAcross: Boolean,
    amount: Double
  ): TouchWay {
    val isForward = amount > 0
    if (isAcross) {
      return TouchWay.RIGHT.takeIf { isForward } ?: TouchWay.LEFT
    }
    return TouchWay.DOWN.takeIf { isForward } ?: TouchWay.UP
  }

  // Every element from the one under the finger up to the pane has a say, as on the web
  private fun waysFrom(
    area: ScrollArea,
    event: MouseWheelEvent
  ): Set<TouchWay> {
    val pressed: Component = SwingUtilities.getDeepestComponentAt(area, event.x, event.y) ?: area
    return generateSequence(pressed) { it.parent.takeIf { _ -> it !== area } }
      .mapNotNull { (it as? JComponent)?.let(ScrollItems::styleOf)?.touch }
      .fold(TouchWay.entries.toSet()) { allowed, touch -> allowed intersect touch }
  }
}
