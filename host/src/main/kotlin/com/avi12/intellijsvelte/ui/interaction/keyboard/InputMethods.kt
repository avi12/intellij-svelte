package com.avi12.intellijsvelte.ui.interaction.keyboard

import com.avi12.intellijsvelte.ui.style.ImeMode
import java.awt.event.FocusAdapter
import java.awt.event.FocusEvent
import javax.swing.JComponent

private const val MODE = "intellij-svelte.imeMode"

/** `ime-mode`: turns the input method of a text input off, or sets it as the input gets the keyboard. */
internal object InputMethods : FocusAdapter() {
  fun apply(
    input: JComponent,
    mode: ImeMode?
  ) {
    val former = input.getClientProperty(MODE)
    val isUnchanged = former == mode
    if (isUnchanged) {
      return
    }
    input.putClientProperty(MODE, mode)
    input.enableInputMethods(mode != ImeMode.DISABLED)
    input.removeFocusListener(this)
    val isSetOnFocus = mode == ImeMode.ACTIVE || mode == ImeMode.INACTIVE
    if (isSetOnFocus) {
      input.addFocusListener(this)
    }
  }

  override fun focusGained(event: FocusEvent) {
    val input = event.component as? JComponent ?: return
    val isActive = input.getClientProperty(MODE) == ImeMode.ACTIVE
    // Not every system lets a program switch its input method
    runCatching { input.inputContext?.isCompositionEnabled = isActive }
  }
}
