package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.WidgetContext
import com.intellij.ui.PopupMenuListenerAdapter
import java.awt.Dimension
import javax.swing.JComboBox
import javax.swing.JPopupMenu
import javax.swing.SwingUtilities
import javax.swing.event.PopupMenuEvent

/**
 * For a box whose popup is the app's own: closes the list as it opens, and asks the app for its popup. The look and
 * feel opens the list without asking the box, so this is where every way of opening it shows.
 */
internal class OwnPopupListener(
  private val combo: JComboBox<*>,
  private val context: WidgetContext
) : PopupMenuListenerAdapter() {
  override fun popupMenuWillBecomeVisible(event: PopupMenuEvent) {
    val hasOwnPopup = combo.getClientProperty(Attribute.HAS_OWN_POPUP) == true
    if (!hasOwnPopup) {
      return
    }
    // The list is on screen until it is hidden below, so it is given no size to be seen at
    val list = combo.ui.getAccessibleChild(combo, 0) as? JPopupMenu
    list?.preferredSize = Dimension(0, 0)
    SwingUtilities.invokeLater {
      combo.hidePopup()
      context.emit(EventName.OPEN, jsonObject())
    }
  }
}
