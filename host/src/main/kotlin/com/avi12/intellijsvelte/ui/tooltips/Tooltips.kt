package com.avi12.intellijsvelte.ui.tooltips

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.Part
import com.intellij.util.ui.JBUI

/** `::-intellij-tooltip { max-width }` where the stylesheets say nothing. */
private const val TOOLTIP_MAX_WIDTH = 360

/** The IDE's tooltip of a component, its text wrapped where it is wider than the `::-intellij-tooltip` part's `max-width`. */
internal object Tooltips {
  /** Shows the node's tooltip, or else its closest ancestor's, as HTML does, here and on what is inside. */
  fun apply(node: UiNode) {
    show(node, textOf(node))
    node.children.filter { it.tooltip == null }.forEach(::apply)
  }

  /** For a node that just got a parent: a tooltip above it now covers it too. */
  fun inherit(node: UiNode) {
    val isCovered = textOf(node) != null
    if (isCovered) {
      apply(node)
    }
  }

  private fun textOf(node: UiNode) = generateSequence(node) { it.parent }.firstNotNullOfOrNull { it.tooltip }

  private fun show(
    node: UiNode,
    text: String?
  ) {
    val control = node.widget.control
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
