package com.avi12.intellijsvelte.ui.tooltips

import com.avi12.intellijsvelte.ui.style.InterestDelays
import com.intellij.ide.IdeTooltip
import com.intellij.ide.TooltipEvent
import java.awt.Point
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.SwingUtilities
import javax.swing.Timer

/** The IDE's tooltip with the waits of `interest-delay-start` and `interest-delay-end`, each the IDE's own where null. */
internal class PatientTooltip(
  private val owner: JComponent,
  content: JComponent,
  private val delays: () -> InterestDelays
) : IdeTooltip(owner, Point(owner.width / 2, owner.height), content) {
  private var leaving: Timer? = null

  override fun getShowDelay(): Int = delays().start ?: super.getShowDelay()

  override fun getInitialReshowDelay(): Int = delays().start ?: super.getInitialReshowDelay()

  // The manager asks at every move of the pointer whether it may hide the tooltip
  public override fun canAutohideOn(event: TooltipEvent): Boolean {
    val wait = delays().end
    val pointer = event.inputEvent as? MouseEvent
    val isImmediate = wait == null || pointer == null
    if (isImmediate) {
      return super.canAutohideOn(event)
    }
    if (isOver(pointer)) {
      stopLeaving()
      return false
    }
    leaving ?: startLeaving(wait)
    return false
  }

  override fun onHidden() {
    stopLeaving()
    super.onHidden()
  }

  private fun startLeaving(wait: Int) {
    leaving =
      Timer(wait) { hide() }.apply {
        isRepeats = false
        start()
      }
  }

  private fun stopLeaving() {
    leaving?.stop()
    leaving = null
  }

  private fun isOver(event: MouseEvent): Boolean {
    val place = SwingUtilities.convertPoint(event.component, event.point, owner)
    return owner.contains(place)
  }
}
