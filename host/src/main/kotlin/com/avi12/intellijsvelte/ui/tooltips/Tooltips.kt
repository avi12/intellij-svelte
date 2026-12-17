package com.avi12.intellijsvelte.ui.tooltips

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.Part
import com.intellij.util.ui.JBUI
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.ToolTipManager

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
    val shown = wrapped ?: text
    val isChanged = control.toolTipText != shown
    control.toolTipText = shown
    if (isChanged) {
      refreshShown(control)
    }
  }

  // Swing leaves a tooltip that is showing with its old text: a move of the mouse where it stands makes the manager
  // compare the text again and show the new one in place
  private fun refreshShown(control: JComponent) {
    val pointer = control.mousePosition ?: return
    val move =
      MouseEvent(control, MouseEvent.MOUSE_MOVED, System.currentTimeMillis(), 0, pointer.x, pointer.y, 0, false)
    ToolTipManager.sharedInstance().mouseMoved(move)
  }
}
