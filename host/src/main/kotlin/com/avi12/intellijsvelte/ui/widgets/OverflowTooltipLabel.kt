package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.interaction.selection.LabelEvents
import com.avi12.intellijsvelte.ui.interaction.selection.WholeSelection
import com.avi12.intellijsvelte.ui.style.UserSelect
import com.avi12.intellijsvelte.ui.text.TextRoom
import com.avi12.intellijsvelte.ui.text.TextViews
import com.intellij.openapi.util.text.StringUtil
import com.intellij.ui.components.JBLabel
import java.awt.event.MouseEvent
import javax.swing.JEditorPane
import javax.swing.ToolTipManager

private const val HTML_START = "<html>"

/**
 * A label that offers its whole text as its tooltip only while it is cut short, as the IDE's lists do. A tooltip the
 * app gave wins, and HTML text wraps instead of being cut.
 */
internal class OverflowTooltipLabel : JBLabel() {
  /** `user-select`: the platform draws a label whose text can be selected in an editor pane inside it. */
  var selection = UserSelect.AUTO
    set(value) {
      val isUnchanged = field == value
      if (isUnchanged) {
        return
      }
      field = value
      setCopyable(value == UserSelect.TEXT || value == UserSelect.ALL)
      showSelectable()
    }

  init {
    ToolTipManager.sharedInstance().registerComponent(this)
  }

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  override fun setText(text: String?) {
    super.setText(text)
    showSelectable()
  }

  /** The pane that shows the text while it can be selected, a child of the label. */
  fun selectablePane(): JEditorPane? = components.firstNotNullOfOrNull { it as? JEditorPane }

  // The pane reads HTML, so plain text goes in with its own angle brackets as text
  private fun showSelectable() {
    val pane = selectablePane() ?: return
    val shown = text.orEmpty()
    if (!shown.startsWith(HTML_START)) {
      pane.text = HTML_START + StringUtil.escapeXmlEntities(shown).replace("\n", "<br>")
    }
    WholeSelection.apply(pane, selection == UserSelect.ALL)
    LabelEvents.forward(pane)
  }

  override fun setToolTipText(text: String?) {
    super.setToolTipText(text)
    // Clearing a tooltip unregisters the component, which a cut short label still needs
    ToolTipManager.sharedInstance().registerComponent(this)
  }

  override fun getToolTipText(event: MouseEvent?): String? {
    val drawn = TextViews.of(this)?.text
    val isPlainCut = !text.startsWith(HTML_START) && preferredSize.width > width
    val isCutShort = drawn?.isCutAt(TextRoom.widthOf(this, width).toDouble()) ?: isPlainCut
    return toolTipText ?: text.takeIf { isCutShort }
  }
}
