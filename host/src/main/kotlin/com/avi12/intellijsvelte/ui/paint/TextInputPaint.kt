package com.avi12.intellijsvelte.ui.paint

import com.intellij.ui.SimpleTextAttributes
import com.intellij.util.ui.ComponentWithEmptyText
import java.awt.Color
import javax.swing.text.JTextComponent

/**
 * The cursor, the selection and the placeholder of one text input. It remembers the theme's colors, so a style that
 * stops setting one gives it back, and the placeholder text, which the status text needs again when its color changes.
 */
internal class TextInputPaint(
  private val input: JTextComponent
) {
  private val caret = input.caretColor
  private val selectionBackground = input.selectionColor
  private val selectionForeground = input.selectedTextColor
  private var placeholder = ""
  private var placeholderColor: Int? = null

  fun setPlaceholder(text: String) {
    placeholder = text
    showPlaceholder()
  }

  fun apply(look: TextLook) {
    input.caretColor = look.caret?.let { Color(it, true) } ?: caret
    input.selectionColor = look.selectionBackground?.let { Color(it, true) } ?: selectionBackground
    input.selectedTextColor = look.selectionForeground?.let { Color(it, true) } ?: selectionForeground
    placeholderColor = look.placeholder
    showPlaceholder()
  }

  private fun showPlaceholder() {
    val emptyText = (input as? ComponentWithEmptyText)?.emptyText ?: return
    val color = placeholderColor
    val isDefaultColor = color == null
    if (isDefaultColor) {
      emptyText.setText(placeholder)
      return
    }
    emptyText.setText(placeholder, SimpleTextAttributes(SimpleTextAttributes.STYLE_PLAIN, Color(color, true)))
  }
}
