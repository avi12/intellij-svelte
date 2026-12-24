package com.avi12.intellijsvelte.ui.tooltips

import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.style.InterestDelays
import com.avi12.intellijsvelte.ui.style.Part
import com.intellij.ide.IdeTooltipManager
import com.intellij.ui.components.JBLabel
import com.intellij.util.ui.JBUI
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.ToolTipManager

/** `::-intellij-tooltip { max-width }` where the stylesheets say nothing. */
private const val TOOLTIP_MAX_WIDTH = 360
private const val PATIENT = "intellij-svelte.patientTooltip"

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

  private fun textOf(node: UiNode) = sourceOf(node)?.tooltip

  private fun sourceOf(node: UiNode) = generateSequence(node) { it.parent }.firstOrNull { it.tooltip != null }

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
    wait(control, shown, sourceOf(node)?.style?.interaction?.delays ?: InterestDelays())
    if (isChanged) {
      refreshShown(control)
    }
  }

  // A tooltip with waits of its own is one the IDE is handed; every other is the IDE's from the text
  private fun wait(
    control: JComponent,
    text: String?,
    delays: InterestDelays
  ) {
    val next = (text to delays).takeIf { text != null && delays != InterestDelays() }
    val isUnchanged = control.getClientProperty(PATIENT) == next
    if (isUnchanged) {
      return
    }
    control.putClientProperty(PATIENT, next)
    val tooltip = next?.let { PatientTooltip(control, JBLabel(text.orEmpty())) { delays } }
    IdeTooltipManager.getInstance().setCustomTooltip(control, tooltip)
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
