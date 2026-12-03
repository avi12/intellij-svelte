package com.avi12.intellijsvelte.ui.widgets

import com.intellij.ui.components.JBLabel
import java.awt.event.MouseEvent
import javax.swing.ToolTipManager

/**
 * A label that offers its whole text as its tooltip only while it is cut short, as the IDE's lists do. A tooltip the
 * app gave wins, and HTML text wraps instead of being cut.
 */
internal class OverflowTooltipLabel : JBLabel() {
  init {
    ToolTipManager.sharedInstance().registerComponent(this)
  }

  override fun setToolTipText(text: String?) {
    super.setToolTipText(text)
    // Clearing a tooltip unregisters the component, which a cut short label still needs
    ToolTipManager.sharedInstance().registerComponent(this)
  }

  override fun getToolTipText(event: MouseEvent?): String? {
    val isCutShort = !text.startsWith("<html>") && preferredSize.width > width
    return toolTipText ?: text.takeIf { isCutShort }
  }
}
