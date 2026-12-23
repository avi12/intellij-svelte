package com.avi12.intellijsvelte.ui.style

import javax.swing.JTextField

/**
 * A text field that counts columns is as wide as they are, whatever size is set on it: `JTextField.getPreferredSize`
 * puts their width in the place of the set one. So the count goes while a style gives the width, and comes back after.
 */
internal object TextColumns {
  private const val KEY = "intellij-svelte.columns"

  fun yieldTo(
    style: Style,
    field: JTextField
  ) {
    val own = field.getClientProperty(KEY) as? Int ?: field.columns.also { field.putClientProperty(KEY, it) }
    field.columns = own.takeIf { style.width == null } ?: 0
  }
}
