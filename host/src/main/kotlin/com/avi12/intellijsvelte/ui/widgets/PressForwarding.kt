package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.ui.widgets.button.StyledButton
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent
import javax.swing.AbstractButton
import javax.swing.JComponent
import javax.swing.SwingUtilities

/**
 * Swing hands a pointer event to the deepest component that listens, and it goes no further. So what the app puts
 * inside a button passes its events on, and the whole button hovers and presses as one control.
 */
internal object PressForwarding : MouseAdapter() {
  fun install(control: JComponent) {
    // A button inside a button is pressed on its own
    if (control !is AbstractButton) {
      control.addMouseListener(this)
    }
  }

  override fun mouseEntered(event: MouseEvent) = forward(event)

  override fun mouseExited(event: MouseEvent) = forward(event)

  override fun mousePressed(event: MouseEvent) = forward(event)

  override fun mouseReleased(event: MouseEvent) = forward(event)

  override fun mouseClicked(event: MouseEvent) = forward(event)

  private fun forward(event: MouseEvent) {
    val source = event.component
    val button = SwingUtilities.getAncestorOfClass(StyledButton::class.java, source) ?: return
    button.dispatchEvent(SwingUtilities.convertMouseEvent(source, event, button))
  }
}
