package com.avi12.intellijsvelte.ui.style.fields

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.TextColumns
import com.intellij.ui.DocumentAdapter
import javax.swing.JComponent
import javax.swing.JTextField
import javax.swing.event.DocumentEvent
import javax.swing.text.JTextComponent

private const val IS_FOLLOWED = "intellij-svelte.isTextFollowed"

/** Sizes the input a [control] is typed in by the `field-sizing` of its element, which [component] stands for. */
internal object FieldSizer {
  fun apply(
    component: JComponent,
    control: JComponent,
    style: Style
  ) {
    val sizing = style.box.fieldSizing
    val isUntouched = sizing == null && control.fieldSizing == null
    if (isUntouched) {
      return
    }
    control.fieldSizing = sizing
    if (control is JTextField) {
      TextColumns.yieldTo(style, control)
    }
    if (control is JTextComponent) {
      follow(control, component)
    }
    component.revalidate()
  }

  // An input lays itself out alone while it is typed in, so its panel has to be told
  private fun follow(
    text: JTextComponent,
    component: JComponent
  ) {
    val isFollowed = text.getClientProperty(IS_FOLLOWED) == true
    if (isFollowed) {
      return
    }
    text.putClientProperty(IS_FOLLOWED, true)
    text.document.addDocumentListener(
      object : DocumentAdapter() {
        override fun textChanged(event: DocumentEvent) {
          val panel = component.parent as? JComponent
          panel?.takeIf { text.isContentSized }?.revalidate()
        }
      }
    )
  }
}
