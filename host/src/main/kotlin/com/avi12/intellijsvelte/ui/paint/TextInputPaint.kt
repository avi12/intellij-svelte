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
  private var look: TextLook? = null
  private val caretPaint = CaretPaint(input)

  fun setPlaceholder(text: String) {
    placeholder = text
    showPlaceholder()
  }

  fun apply(look: TextLook) {
    input.caretColor = look.caret?.let { Color(it, true) } ?: caret
    caretPaint.apply(look.caretShape, look.isCaretSteady)
    input.selectionColor = look.selectionBackground?.let { Color(it, true) } ?: selectionBackground
    input.selectedTextColor = look.selectionForeground?.let { Color(it, true) } ?: selectionForeground
    this.look = look
    showPlaceholder()
  }

  private fun showPlaceholder() {
    val emptyText = (input as? ComponentWithEmptyText)?.emptyText ?: return
    val color = look?.placeholder
    val bold = SimpleTextAttributes.STYLE_BOLD.takeIf { look?.isPlaceholderBold == true } ?: 0
    val italic = SimpleTextAttributes.STYLE_ITALIC.takeIf { look?.isPlaceholderItalic == true } ?: 0
    val isDefaultLook = color == null && bold == 0 && italic == 0
    if (isDefaultLook) {
      emptyText.setText(placeholder)
      return
    }
    val foreground = color?.let { Color(it, true) } ?: SimpleTextAttributes.GRAYED_ATTRIBUTES.fgColor
    emptyText.setText(placeholder, SimpleTextAttributes(bold or italic, foreground))
  }
}
