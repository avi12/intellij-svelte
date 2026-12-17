package com.avi12.intellijsvelte.ui.style

import com.intellij.ui.JBColor
import java.awt.Color
import java.awt.Font
import javax.swing.JComponent
import javax.swing.UIManager
import javax.swing.plaf.ColorUIResource
import javax.swing.plaf.UIResource

/**
 * What a component looked like before any stylesheet, so a rule that stops matching gives it back. A color the theme
 * gave is given back as the theme's color now, not the one of the theme the component was made under, and stays the
 * theme's, so the next theme change replaces it.
 */
internal class Look(
  private val control: JComponent
) {
  val font: Font = control.font ?: Font(Font.DIALOG, Font.PLAIN, DEFAULT_SIZE)
  val foreground: Color = control.foreground ?: JBColor.foreground()
  val background: Color = control.background ?: JBColor.background()
  val isOpaque = control.isOpaque

  /** The foreground to give back: the current theme's when the theme gave it. */
  fun restoredForeground(): Color = themed(foreground, FOREGROUND)

  /** The background to give back: the current theme's when the theme gave it. */
  fun restoredBackground(): Color = themed(background, BACKGROUND)

  private fun themed(
    first: Color,
    part: String
  ): Color {
    val isThemes = first is UIResource
    if (!isThemes) {
      return first
    }
    val key = control.uiClassID.removeSuffix(UI_SUFFIX) + part
    return UIManager.getColor(key)?.let(::ColorUIResource) ?: first
  }

  var isFontStyled = false
  var isForegroundStyled = false
  var isBackgroundStyled = false
  var isSizeStyled = false
}

private const val DEFAULT_SIZE = 12
private const val UI_SUFFIX = "UI"
private const val FOREGROUND = ".foreground"
private const val BACKGROUND = ".background"
