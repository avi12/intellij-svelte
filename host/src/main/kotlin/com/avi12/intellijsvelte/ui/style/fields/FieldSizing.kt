package com.avi12.intellijsvelte.ui.style.fields

import javax.swing.JComponent

private const val SIZING = "intellij-svelte.fieldSizing"

/** `field-sizing`: an input of a size of its own, or one as large as what is in it. */
internal enum class FieldSizing(
  val wireName: String
) {
  FIXED("fixed"),
  CONTENT("content")
}

/** How an input is sized, as its style last said. */
internal var JComponent.fieldSizing: FieldSizing?
  get() = getClientProperty(SIZING) as? FieldSizing
  set(value) = putClientProperty(SIZING, value)

/** Whether an input is as large as what is in it. */
internal val JComponent.isContentSized: Boolean
  get() = fieldSizing == FieldSizing.CONTENT
