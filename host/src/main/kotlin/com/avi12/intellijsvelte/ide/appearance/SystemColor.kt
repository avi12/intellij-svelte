package com.avi12.intellijsvelte.ide.appearance

import com.avi12.intellijsvelte.workspace.hexOf
import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI.CurrentTheme
import com.intellij.util.ui.UIUtil
import java.awt.Color

private const val SELECTION = "TextField.selectionBackground"
private const val SELECTION_TEXT = "TextField.selectionForeground"
private const val SEARCH_MATCH = "SearchMatch.startBackground"
private const val SEARCH_TEXT = "SearchMatch.foreground"
private const val MARK_LIGHT = 0xffe285
private const val MARK_DARK = 0x8f743d

/** The system colors of CSS (`Canvas`, `ButtonText`), each the color the IDE's theme paints that very thing with. */
internal enum class SystemColor(
  private val now: () -> Color?
) {
  ACCENTCOLOR({ CurrentTheme.Button.defaultButtonColorStart() }),
  ACCENTCOLORTEXT({ CurrentTheme.Button.defaultButtonForeground() }),
  ACTIVETEXT({ CurrentTheme.Link.Foreground.PRESSED }),
  BUTTONBORDER({ CurrentTheme.Button.buttonOutlineColorStart(false) }),
  BUTTONFACE({ CurrentTheme.Button.buttonColorStart() }),
  BUTTONTEXT({ CurrentTheme.Button.buttonForeground() }),
  CANVAS({ UIUtil.getPanelBackground() }),
  CANVASTEXT({ UIUtil.getLabelForeground() }),
  FIELD({ UIUtil.getTextFieldBackground() }),
  FIELDTEXT({ UIUtil.getTextFieldForeground() }),
  GRAYTEXT({ UIUtil.getLabelDisabledForeground() }),
  HIGHLIGHT({ JBColor.namedColor(SELECTION, UIUtil.getListSelectionBackground(true)) }),
  HIGHLIGHTTEXT({ JBColor.namedColor(SELECTION_TEXT, UIUtil.getListSelectionForeground(true)) }),
  LINKTEXT({ CurrentTheme.Link.Foreground.ENABLED }),
  MARK({ JBColor.namedColor(SEARCH_MATCH, JBColor(MARK_LIGHT, MARK_DARK)) }),
  MARKTEXT({ JBColor.namedColor(SEARCH_TEXT, UIUtil.getLabelForeground()) }),
  SELECTEDITEM({ CurrentTheme.List.Selection.background(true) }),
  SELECTEDITEMTEXT({ CurrentTheme.List.Selection.foreground(true) }),
  VISITEDTEXT({ CurrentTheme.Link.Foreground.VISITED });

  companion object {
    /** Each color as hex under its CSS name in lower case; one the theme does not have is left out. */
    fun inTheme(): Map<String, String> =
      entries.mapNotNull { color -> color.now()?.let { color.name.lowercase() to hexOf(it) } }.toMap()
  }
}
