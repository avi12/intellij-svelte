package com.avi12.intellijsvelte.ui.style.effects

import com.intellij.DynamicBundle
import com.intellij.util.ui.JBUI
import javax.swing.AbstractButton
import javax.swing.JComponent
import javax.swing.JLabel
import kotlin.math.roundToInt

private const val SHOWN_TEXT = "intellij-svelte.shownText"
private const val TEXT_PROPERTY = "text"
private const val HAIR_SPACE = ' '
private const val THIN_SPACE = ' '

/** The text `::before` and `::after` generate around a component's own. */
internal data class Affixes(
  val before: String = "",
  val after: String = ""
) {
  val isEmpty: Boolean
    get() = before.isEmpty() && after.isEmpty()
}

private class ShownText(
  var source: String,
  var effects: Effects,
  var affixes: Affixes
) {
  var written = source
}

/**
 * Shows a label's or a button's text transformed, spaced and with its generated content, keeping what the app wrote: it is put back when the style
 * goes, and a text the app writes later is transformed as it arrives.
 */
internal object TextDisplay {
  fun apply(
    control: JComponent,
    effects: Effects,
    affixes: Affixes = Affixes()
  ) {
    val current = control.getClientProperty(SHOWN_TEXT) as? ShownText
    val isPlain = !effects.isTextRewritten && affixes.isEmpty
    val isUntouched = current == null && isPlain
    if (isUntouched) {
      return
    }
    val text = textOf(control) ?: return
    val isCurrentMissing = current == null
    if (isCurrentMissing) {
      control.putClientProperty(SHOWN_TEXT, ShownText(text, effects, affixes))
      control.addPropertyChangeListener(TEXT_PROPERTY) { rewrite(control) }
    } else {
      current.effects = effects
      current.affixes = affixes
    }
    rewrite(control)
  }

  private fun rewrite(control: JComponent) {
    val shown = control.getClientProperty(SHOWN_TEXT) as? ShownText ?: return
    val now = textOf(control) ?: return
    val isFromApp = now != shown.written
    if (isFromApp) {
      shown.source = now
    }
    val whole = shown.affixes.before + shown.source + shown.affixes.after
    val effects = shown.effects
    // The spaces of a plain text are widened where it is drawn, those of HTML with more spaces
    val filler =
      if (DisplayText.isHtml(whole)) {
        filler(control, effects.wordSpacing)
      } else {
        ""
      }
    val next = DisplayText.show(whole, effects.textTransform, filler, effects.letterForms, DynamicBundle.getLocale())
    shown.written = next
    val isNextNow = next == now
    if (isNextNow) {
      return
    }
    when (control) {
      is JLabel -> control.text = next
      is AbstractButton -> control.text = next
    }
  }

  private fun textOf(control: JComponent): String? =
    when (control) {
      is JLabel -> control.text.orEmpty()
      is AbstractButton -> control.text.orEmpty()
      else -> null
    }

  // Swing has no word spacing, so each space is followed by as many of the narrowest spaces as make up the width
  private fun filler(
    control: JComponent,
    spacing: Double
  ): String {
    val isSpacing = spacing <= 0
    if (isSpacing) {
      return ""
    }
    val font = control.font
    val space = HAIR_SPACE.takeIf { font.canDisplay(it) } ?: THIN_SPACE
    val width = control.getFontMetrics(font).charWidth(space).coerceAtLeast(1)
    return space.toString().repeat((JBUI.scale(spacing.toFloat()) / width).roundToInt())
  }
}
