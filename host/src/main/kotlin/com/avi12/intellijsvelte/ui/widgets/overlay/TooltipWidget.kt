package com.avi12.intellijsvelte.ui.widgets.overlay

import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.style.InterestDelays
import com.avi12.intellijsvelte.ui.tooltips.PatientTooltip
import com.intellij.ide.IdeTooltipManager
import java.awt.BorderLayout
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.SwingUtilities

/** The IDE's own tooltip with the second child as its content, shown while the pointer rests on the first. */
internal class TooltipWidget : Widget() {
  override val component = JPanel(BorderLayout()).apply { isOpaque = false }
  override val attributes: Map<String, AttributeSetter> = emptyMap()
  private var target: JComponent? = null
  private var content: JComponent? = null

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) {
    val anchor = children.firstOrNull()
    component.removeAll()
    anchor?.let { component.add(it.component) }
    content = children.getOrNull(1)?.component
    component.revalidate()
    // The anchor's own children arrive in the same commit
    SwingUtilities.invokeLater {
      install(anchor?.children?.firstOrNull())
    }
  }

  override fun dispose() = install(null)

  private fun install(source: UiNode?) {
    val manager = IdeTooltipManager.getInstance()
    target?.let { manager.setCustomTooltip(it, null) }
    target = source?.widget?.control
    val owner = target ?: return
    val shown = content ?: return
    val tooltip = PatientTooltip(owner, shown) { source?.style?.interaction?.delays ?: InterestDelays() }
    manager.setCustomTooltip(owner, tooltip)
  }
}
