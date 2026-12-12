package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.style.effects.LineMetrics
import com.intellij.ui.components.JBTextArea
import com.intellij.util.ui.UIUtil
import java.awt.Font
import java.awt.FontMetrics
import javax.swing.plaf.UIResource

/**
 * A text area in the IDE's own font, as its other inputs are: Swing's look and feel gives a text area a monospaced one.
 * A font an app's style asks for stays.
 *
 * <p>A text area asks for this at every theme change too.
 */
internal class UiFontTextArea : JBTextArea() {
  /** `line-height` in pixels, null for the font's own. */
  var lineHeight: Int? = null
    set(value) {
      val isFieldValue = field == value
      if (isFieldValue) {
        return
      }
      field = value
      // The text view reads the metrics again when the font changes
      firePropertyChange("font", null, font)
      revalidate()
      repaint()
    }

  override fun getFontMetrics(font: Font?): FontMetrics {
    val natural = super.getFontMetrics(font)
    val height = lineHeight ?: return natural
    return LineMetrics(natural, height)
  }

  override fun updateUI() {
    super.updateUI()
    val isThemeFont = font is UIResource
    if (isThemeFont) {
      font = UIUtil.getLabelFont()
    }
  }
}
