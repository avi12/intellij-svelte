package com.avi12.intellijsvelte.ui.paint

import java.awt.Color
import java.awt.Component
import javax.swing.JList
import javax.swing.ListCellRenderer

/** The colors a stylesheet gives the list of a combo box; a null leaves what the theme draws. */
internal data class PickerColors(
  /** The fill of the highlighted row, from `accent-color`. */
  val accent: Int? = null,
  val background: Int? = null,
  val text: Int? = null
) {
  val isThemed: Boolean
    get() = accent == null && background == null && text == null
}

/** Draws the rows of a combo box's list in the colors of a stylesheet; on an accent the text is one that reads on it. */
internal class PickerRenderer<T>(
  private val delegate: ListCellRenderer<in T>,
  private val colors: PickerColors
) : ListCellRenderer<T> {
  override fun getListCellRendererComponent(
    list: JList<out T>,
    value: T?,
    index: Int,
    isSelected: Boolean,
    hasFocus: Boolean
  ): Component {
    val cell = delegate.getListCellRendererComponent(list, value, index, isSelected, hasFocus)
    // The box itself is drawn as the row before the first
    val isRow = index >= 0
    if (!isRow) {
      return cell
    }
    val fill = colors.accent.takeIf { isSelected } ?: colors.background.takeUnless { isSelected }
    val text = fill?.takeIf { isSelected }?.let(::readableOn) ?: colors.text.takeUnless { isSelected }
    fill?.let { cell.background = Color(it, true) }
    text?.let { cell.foreground = Color(it, true) }
    return cell
  }
}
