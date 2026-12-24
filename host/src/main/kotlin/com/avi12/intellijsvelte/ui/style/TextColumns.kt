package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.ui.style.fields.FieldSizing
import javax.swing.JTextField

/**
 * A text field that counts columns is as wide as they are, whatever size is set on it: `JTextField.getPreferredSize`
 * puts their width in the place of the set one. So the count goes while a style gives the width, and comes back after.
 */
internal object TextColumns {
  private const val KEY = "intellij-svelte.columns"

  // How wide the web makes an input nobody sized
  private const val WEB_COLUMNS = 20

  fun yieldTo(
    style: Style,
    field: JTextField
  ) {
    val own = field.getClientProperty(KEY) as? Int ?: field.columns.also { field.putClientProperty(KEY, it) }
    val asked =
      when (style.box.fieldSizing) {
        FieldSizing.CONTENT -> 0
        FieldSizing.FIXED -> own.takeIf { it > 0 } ?: WEB_COLUMNS
        null -> own
      }
    field.columns = asked.takeIf { style.width == null } ?: 0
  }
}
