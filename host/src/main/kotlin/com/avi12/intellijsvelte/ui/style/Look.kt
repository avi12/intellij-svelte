package com.avi12.intellijsvelte.ui.style

import com.intellij.ui.JBColor
import java.awt.Color
import java.awt.Font
import javax.swing.JComponent

/** What a component looked like before any stylesheet, so a rule that stops matching gives it back. */
internal class Look(
  control: JComponent
) {
  val font: Font = control.font ?: Font(Font.DIALOG, Font.PLAIN, DEFAULT_SIZE)
  val foreground: Color = control.foreground ?: JBColor.foreground()
  val background: Color = control.background ?: JBColor.background()
  val isOpaque = control.isOpaque
  var isFontStyled = false
  var isForegroundStyled = false
  var isBackgroundStyled = false
  var isSizeStyled = false
}

private const val DEFAULT_SIZE = 12
