package com.avi12.intellijsvelte.ui.paint

import java.awt.Color
import java.awt.Component
import javax.swing.JList
import javax.swing.ListCellRenderer

/** Draws the highlighted row of a combo box's list in the accent color, with text that reads on it. */
internal class AccentRenderer<T>(
  private val delegate: ListCellRenderer<in T>,
  accent: Int
) : ListCellRenderer<T> {
  private val background = Color(accent, true)
  private val foreground = Color(readableOn(accent), true)

  override fun getListCellRendererComponent(
    list: JList<out T>,
    value: T?,
    index: Int,
    isSelected: Boolean,
    hasFocus: Boolean
  ): Component {
    val cell = delegate.getListCellRendererComponent(list, value, index, isSelected, hasFocus)
    val isSelectedRow = isSelected && index >= 0
    if (isSelectedRow) {
      cell.background = background
      cell.foreground = foreground
    }
    return cell
  }
}
