package com.avi12.intellijsvelte.embeds

import com.avi12.intellijsvelte.ui.widgets.layout.FittedWidthView
import com.intellij.ui.components.JBScrollPane
import com.intellij.util.ui.JBUI
import java.awt.event.MouseWheelEvent
import javax.swing.JComponent
import javax.swing.JScrollPane
import javax.swing.ScrollPaneConstants
import javax.swing.SwingUtilities

/**
 * Scrolls a sticky card's content up and down when the card is shorter than it, at the card's width. A wheel it has
 * nothing left to scroll for goes on to the editor around it.
 */
internal class StickyScrollPane(
  content: JComponent
) : JBScrollPane(FittedWidthView(content)) {
  init {
    border = JBUI.Borders.empty()
    horizontalScrollBarPolicy = ScrollPaneConstants.HORIZONTAL_SCROLLBAR_NEVER
    isOpaque = false
    viewport.isOpaque = false
  }

  /** So a content change reaches the card, whose height follows the content's until it is capped. */
  override fun isValidateRoot() = false

  override fun processMouseWheelEvent(event: MouseWheelEvent) {
    val range = verticalScrollBar.model
    val isUpward = event.preciseWheelRotation < 0
    val isAtEnd =
      if (isUpward) {
        range.value <= range.minimum
      } else {
        range.value + range.extent >= range.maximum
      }
    // A wheel with Shift held scrolls sideways, which only the editor does
    val isForContent = !isAtEnd && !event.isShiftDown
    if (isForContent) {
      super.processMouseWheelEvent(event)
      return
    }
    val around = SwingUtilities.getAncestorOfClass(JScrollPane::class.java, this) ?: return
    around.dispatchEvent(SwingUtilities.convertMouseEvent(this, event, around))
  }
}
