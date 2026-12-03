package com.avi12.intellijsvelte.ui.style

import com.intellij.openapi.editor.colors.EditorColorsManager
import java.awt.Font

/** CSS's `monospace` is the editor's own font, as code reads everywhere else in the IDE, not Java's logical one. */
internal object EditorFont {
  fun familyOf(
    asked: String?,
    editorFamily: () -> String = { EditorColorsManager.getInstance().globalScheme.editorFontName }
  ): String? {
    val isMonospace = asked == Font.MONOSPACED
    if (isMonospace) {
      return editorFamily()
    }
    return asked
  }
}
