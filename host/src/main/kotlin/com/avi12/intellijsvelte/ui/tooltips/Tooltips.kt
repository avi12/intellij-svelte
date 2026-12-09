package com.avi12.intellijsvelte.ui.tooltips

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.Part
import com.intellij.util.ui.JBUI

/** `::-intellij-tooltip { max-width }` where the stylesheets say nothing. */
private const val TOOLTIP_MAX_WIDTH = 360

/** The IDE's tooltip of a component, its text wrapped where it is wider than the `::-intellij-tooltip` part's `max-width`. */
internal object Tooltips {
  fun apply(node: UiNode) {
    val control = node.widget.control
    val text = node.tooltip
    val maxWidth =
      JBUI.scale(
        node.style
          .part(Part.TOOLTIP)
          .maxWidth ?: TOOLTIP_MAX_WIDTH
      )
    val isWide = text != null && control.getFontMetrics(JBUI.Fonts.label()).stringWidth(text) > maxWidth
    val wrapped = text?.takeIf { isWide }?.let { wrappedTooltip(it, maxWidth) }
    control.toolTipText = wrapped ?: text
  }
}
