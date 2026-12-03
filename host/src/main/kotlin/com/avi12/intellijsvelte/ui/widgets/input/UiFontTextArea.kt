package com.avi12.intellijsvelte.ui.widgets.input

import com.intellij.ui.components.JBTextArea
import com.intellij.util.ui.UIUtil
import javax.swing.plaf.UIResource

/**
 * A text area in the IDE's own font, as its other inputs are: Swing's look and feel gives a text area a monospaced one.
 * A font an app's style asks for stays.
 *
 * <p>A text area asks for this at every theme change too.
 */
internal class UiFontTextArea : JBTextArea() {
  override fun updateUI() {
    super.updateUI()
    val isThemeFont = font is UIResource
    if (isThemeFont) {
      font = UIUtil.getLabelFont()
    }
  }
}
