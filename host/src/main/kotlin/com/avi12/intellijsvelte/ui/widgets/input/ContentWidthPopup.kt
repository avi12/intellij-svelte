package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.Attribute
import com.intellij.ui.PopupMenuListenerAdapter
import javax.swing.JComboBox
import javax.swing.JScrollPane
import javax.swing.SwingUtilities
import javax.swing.event.PopupMenuEvent
import javax.swing.plaf.basic.BasicComboPopup

/**
 * Widens a box's list to its widest row, as a web `<select>` does: never narrower than the box, so a row such as
 * "Default effort" is not cut short in a narrow box. Swing sizes the list after this event, so the list is widened
 * once it is shown.
 */
internal class ContentWidthPopup(
  private val combo: JComboBox<*>
) : PopupMenuListenerAdapter() {
  override fun popupMenuWillBecomeVisible(event: PopupMenuEvent) {
    val hasOwnPopup = combo.getClientProperty(Attribute.HAS_OWN_POPUP) == true
    if (hasOwnPopup) {
      return
    }
    SwingUtilities.invokeLater(::widen)
  }

  private fun widen() {
    val popup = combo.ui.getAccessibleChild(combo, 0) as? BasicComboPopup ?: return
    if (!popup.isShowing) {
      return
    }
    val scroller = SwingUtilities.getAncestorOfClass(JScrollPane::class.java, popup.list) as? JScrollPane ?: return
    val scrollBar =
      scroller.verticalScrollBar
        .takeIf { it.isVisible }
        ?.preferredSize
        ?.width ?: 0
    val size = scroller.preferredSize
    val width = popupWidth(boxWidth = size.width, contentWidth = popup.list.preferredSize.width + scrollBar)
    val isWideEnough = width <= size.width
    if (isWideEnough) {
      return
    }
    size.width = width
    scroller.preferredSize = size
    scroller.maximumSize = size
    popup.pack()
  }
}

/** The list's width: the widest row, but never narrower than the box. */
internal fun popupWidth(
  boxWidth: Int,
  contentWidth: Int
) = maxOf(boxWidth, contentWidth)
