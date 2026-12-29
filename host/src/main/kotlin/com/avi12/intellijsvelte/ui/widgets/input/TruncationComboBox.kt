package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.interaction.pointer.isPointerTarget
import com.avi12.intellijsvelte.ui.style.fields.isContentSized
import com.intellij.openapi.ui.ComboBox
import com.intellij.openapi.util.text.StringUtil
import java.awt.Dimension
import java.awt.Graphics
import java.awt.event.MouseEvent
import javax.swing.JList
import javax.swing.ToolTipManager

private const val HTML_START = "<html>"
private const val SEPARATOR = " \u00b7 "

/**
 * A combo box that, with `isCutOffValueInTooltip`, starts its tooltip with the chosen item's text while the box is
 * too narrow to show all of it.
 * The app's own tooltip follows, and stands alone when the text fits.
 */
internal class TruncationComboBox : ComboBox<ComboChoice>() {
  /** The arrow, as `::picker-icon` styles it. */
  val arrow = PickerIcon(this)

  init {
    ToolTipManager.sharedInstance().registerComponent(this)
    addItemListener { revalidate() }
  }

  /** With `field-sizing: content`, as wide as the chosen item and not as the widest one. */
  override fun getPreferredSize(): Dimension {
    val natural = super.getPreferredSize()
    val chosen = (selectedItem as? ComboChoice)?.takeIf { isContentSized && !isPreferredSizeSet } ?: return natural
    return Dimension(natural.width - widestRow() + rowWidth(chosen), natural.height)
  }

  /**
   * How wide the look opens the list, as a web `<select>` does. The platform answers with the preferred size, which is
   * the box's own width once a style sets it, so long rows were cut short.
   */
  override fun getMinimumPopupWidth() = contentWidth(this)

  override fun contains(
    x: Int,
    y: Int
  ): Boolean = isPointerTarget(x, y) && super.contains(x, y)

  override fun paint(graphics: Graphics) {
    super.paint(graphics)
    arrow.paint(graphics)
  }

  override fun setToolTipText(text: String?) {
    super.setToolTipText(text)
    // Clearing a tooltip unregisters the component, which a cut short choice still needs
    ToolTipManager.sharedInstance().registerComponent(this)
  }

  override fun getToolTipText(event: MouseEvent?): String? {
    val tooltip = toolTipText
    val isAskedFor = getClientProperty(Attribute.IS_CUT_OFF_VALUE_IN_TOOLTIP) == true
    if (!isAskedFor) {
      return tooltip
    }
    val cutShort = cutShortChoice() ?: return tooltip
    val hasNoTooltip = tooltip == null
    if (hasNoTooltip) {
      return cutShort
    }
    val isWrapped = tooltip.startsWith(HTML_START)
    if (isWrapped) {
      return tooltip.replaceFirst(HTML_START, HTML_START + StringUtil.escapeXmlEntities(cutShort) + "<br>")
    }
    return cutShort + SEPARATOR + tooltip
  }

  /**
   * The chosen text, while the box is narrower than showing it takes. The look and feel pads the text by more than
   * the box's insets and arrow, so that room is read off its own preferred size: what it asks for, less the widest row.
   */
  private fun cutShortChoice(): String? {
    val choice = selectedItem as? ComboChoice ?: return null
    val around = ui.getPreferredSize(this).width - widestRow()
    return choice.toString().takeIf { width < around + rowWidth(choice) }
  }

  private fun widestRow() = (0 until itemCount).maxOfOrNull { rowWidth(getItemAt(it)) } ?: 0

  private fun rowWidth(choice: ComboChoice) =
    renderer.getListCellRendererComponent(JList<ComboChoice>(), choice, -1, false, false).preferredSize.width
}
