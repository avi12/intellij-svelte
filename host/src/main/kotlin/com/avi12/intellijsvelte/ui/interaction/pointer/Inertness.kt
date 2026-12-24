package com.avi12.intellijsvelte.ui.interaction.pointer

import java.awt.Container
import javax.swing.JComponent

private const val WAS_FOCUSABLE = "intellij-svelte.wasFocusable"

/** `interactivity: inert` for the keyboard: nothing in the element takes the focus until it ends. */
internal object Inertness {
  fun apply(
    component: JComponent,
    isInert: Boolean
  ) {
    val isUntouched = !isInert && component.getClientProperty(WAS_FOCUSABLE) == null
    if (!isUntouched) {
      set(component, isInert)
    }
  }

  private fun set(
    component: JComponent,
    isInert: Boolean
  ) {
    val isFocusableByItself = component.getClientProperty(WAS_FOCUSABLE) as? Boolean
    if (isInert) {
      component.putClientProperty(WAS_FOCUSABLE, isFocusableByItself ?: component.isFocusable)
      component.isFocusable = false
    } else {
      component.isFocusable = isFocusableByItself ?: component.isFocusable
      component.putClientProperty(WAS_FOCUSABLE, null)
    }
    for (part in (component as Container).components) {
      (part as? JComponent)?.let { set(it, isInert) }
    }
  }
}
