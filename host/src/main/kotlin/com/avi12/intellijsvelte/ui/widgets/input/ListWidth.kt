package com.avi12.intellijsvelte.ui.widgets.input

import java.awt.Component
import java.awt.Toolkit
import javax.swing.JComboBox
import javax.swing.JList
import javax.swing.JScrollPane
import javax.swing.SwingUtilities
import javax.swing.plaf.basic.BasicComboPopup

/**
 * The width a box's open list needs for its widest row, its scroll bar and its border, never wider than the screen.
 * A popup of another kind, which sizes itself, gets what the look asks for the whole box.
 */
internal fun contentWidth(combo: JComboBox<*>): Int {
  val asked = combo.ui.getPreferredSize(combo).width
  val popup = combo.ui.getAccessibleChild(combo, 0) as? BasicComboPopup ?: return asked
  val scroller = SwingUtilities.getAncestorOfClass(JScrollPane::class.java, popup.list) as? JScrollPane ?: return asked
  val around = popup.insets.left + popup.insets.right
  return minOf(rowsWidth(popup.list, scroller) + around, screenWidth(combo))
}

/** The width of a list under [field]: its widest row and scroll bar, at least the field's and at most the screen's. */
internal fun widthUnder(
  field: Component,
  list: JList<*>,
  scroller: JScrollPane
) = maxOf(field.width, minOf(rowsWidth(list, scroller), screenWidth(field)))

private fun rowsWidth(
  list: JList<*>,
  scroller: JScrollPane
): Int {
  val scrollBar = scroller.verticalScrollBar?.preferredSize?.width ?: 0
  return list.preferredSize.width + scrollBar + scroller.insets.left + scroller.insets.right
}

private fun screenWidth(component: Component) =
  component.graphicsConfiguration?.bounds?.width ?: Toolkit.getDefaultToolkit().screenSize.width
