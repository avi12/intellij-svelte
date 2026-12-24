package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.text.VerticalAlign
import javax.swing.AbstractButton
import javax.swing.JComponent
import javax.swing.JLabel
import javax.swing.SwingConstants

private const val ORIGINAL = "intellij-svelte.originalVerticalAlignment"
private const val MIDDLE = 0.5

/** Where the text of a component sits when the component is taller than it (`vertical-align`). */
internal object VerticalPlace {
  fun apply(
    control: JComponent,
    align: VerticalAlign?
  ) {
    val remembered = control.getClientProperty(ORIGINAL) as? Int
    val asked = (align as? VerticalAlign.Place)?.let(::swingPlace)
    val current = alignmentOf(control) ?: return
    val isUntouched = asked == null && remembered == null
    if (isUntouched) {
      return
    }
    val original = remembered ?: current.also { control.putClientProperty(ORIGINAL, it) }
    when (control) {
      is JLabel -> control.verticalAlignment = asked ?: original
      is AbstractButton -> control.verticalAlignment = asked ?: original
    }
  }

  /** How much of the spare height is above the text. */
  fun of(control: JComponent): Double =
    when (alignmentOf(control)) {
      SwingConstants.TOP -> 0.0
      SwingConstants.BOTTOM -> 1.0
      else -> MIDDLE
    }

  private fun alignmentOf(control: JComponent): Int? =
    when (control) {
      is JLabel -> control.verticalAlignment
      is AbstractButton -> control.verticalAlignment
      else -> null
    }

  private fun swingPlace(place: VerticalAlign.Place): Int =
    when (place) {
      VerticalAlign.Place.TOP, VerticalAlign.Place.TEXT_TOP -> SwingConstants.TOP
      VerticalAlign.Place.MIDDLE -> SwingConstants.CENTER
      VerticalAlign.Place.BOTTOM, VerticalAlign.Place.TEXT_BOTTOM -> SwingConstants.BOTTOM
    }
}
