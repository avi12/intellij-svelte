package com.avi12.intellijsvelte.ui.widgets.input

import java.awt.Toolkit
import javax.swing.JComboBox
import javax.swing.JScrollPane
import javax.swing.SwingUtilities
import javax.swing.plaf.basic.BasicComboPopup

/**
 * The width a box's open list needs for its widest row, its scroll bar and its border, never wider than the screen.
 * A popup of another kind, which sizes itself, gets what the look asks for the whole box.
 */
internal fun contentWidth(combo: JComboBox<*>): Int {
  val popup = combo.ui.getAccessibleChild(combo, 0) as? BasicComboPopup ?: return combo.ui.getPreferredSize(combo).width
  val scroller = SwingUtilities.getAncestorOfClass(JScrollPane::class.java, popup.list) as? JScrollPane
  val scrollBar = scroller?.verticalScrollBar?.preferredSize?.width ?: 0
  val around = popup.insets.left + popup.insets.right
  val screen = combo.graphicsConfiguration?.bounds?.width ?: Toolkit.getDefaultToolkit().screenSize.width
  return minOf(popup.list.preferredSize.width + scrollBar + around, screen)
}
