package com.avi12.intellijsvelte.webview.theme

import com.avi12.intellijsvelte.ide.appearance.IdeAppearance
import com.intellij.openapi.editor.colors.EditorColors
import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import com.intellij.util.ui.UIUtil

internal object IdeTheme {
  /** The IDE's current look: the editor's colours, the focus colour as the accent, and the font of its labels. */
  fun palette(): ThemePalette {
    val scheme = IdeAppearance.scheme
    val font = UIUtil.getLabelFont()
    return ThemePalette(
      isDark = IdeAppearance.isDark,
      background = scheme.defaultBackground,
      foreground = scheme.defaultForeground,
      accent = JBUI.CurrentTheme.Focus.focusColor(),
      selection = scheme.getColor(EditorColors.SELECTION_BACKGROUND_COLOR) ?: UIUtil.getListSelectionBackground(true),
      border = JBColor.border(),
      fontFamily = font.family,
      fontSize = font.size
    )
  }
}
