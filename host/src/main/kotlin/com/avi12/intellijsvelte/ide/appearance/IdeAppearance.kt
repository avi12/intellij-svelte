package com.avi12.intellijsvelte.ide.appearance

import com.intellij.ide.ui.LafManager
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.openapi.editor.colors.EditorColorsScheme
import com.intellij.ui.JBColor

/**
 * The one answer to "how does the IDE look now". The UI theme decides [isDark] (what `prefers-color-scheme`, `data-theme`
 * and `light-dark()` follow); the editor's colour scheme, [scheme], gives `background`, `foreground`, `selection` and the
 * other editor colours, and the UI theme gives `accent`, `border` and the rest. Read it on every use, never keep it:
 * both change when the user switches theme.
 */
internal object IdeAppearance {
  val scheme: EditorColorsScheme
    get() = EditorColorsManager.getInstance().globalScheme

  val isDark: Boolean
    get() = !JBColor.isBright()

  val themeName: String
    get() =
      LafManager
        .getInstance()
        .currentUIThemeLookAndFeel
        ?.name
        .orEmpty()
}
