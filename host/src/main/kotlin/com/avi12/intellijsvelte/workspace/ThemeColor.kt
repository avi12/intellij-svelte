package com.avi12.intellijsvelte.workspace

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.toJson
import com.intellij.openapi.editor.colors.EditorColors
import com.intellij.openapi.editor.colors.EditorColorsScheme
import com.intellij.ui.JBColor
import java.awt.Color

/**
 * The colours the app can ask for, under the names `ThemeColorKey` has in `src/protocol/areas/workspace.ts`: the
 * first six come from the editor's colour scheme, the rest from the UI theme.
 */
internal enum class ThemeColor(
  val key: String
) {
  BACKGROUND("background"),
  FOREGROUND("foreground"),
  SELECTION("selection"),
  CARET("caret"),
  LINE_NUMBER("lineNumber"),
  GUTTER_BACKGROUND("gutterBackground"),
  ACCENT("accent"),
  BORDER("border"),
  ERROR("error"),
  WARNING("warning"),
  INFO("info"),
  LINK("link")
}

private const val OPAQUE = 255

/** `#rrggbb`, or `#rrggbbaa` for a colour that is not opaque. */
internal fun hexOf(color: Color): String {
  val opaque = "#%02x%02x%02x".format(color.red, color.green, color.blue)
  val isOpaque = color.alpha == OPAQUE
  return if (isOpaque) {
    opaque
  } else {
    opaque + "%02x".format(color.alpha)
  }
}

/** Every [ThemeColor] under its key, as hex; one the theme does not define falls back to [fallback]. */
internal fun themeColorsPayload(
  fallback: Color,
  colorOf: (ThemeColor) -> Color?
): JsonValue = JsonObject(ThemeColor.entries.associate { it.key to hexOf(colorOf(it) ?: fallback).toJson() })

/** The colour as the IDE shows it now. Read on the UI thread, where the theme does not change underneath. */
internal fun currentColor(
  color: ThemeColor,
  scheme: EditorColorsScheme
): Color? =
  when (color) {
    ThemeColor.BACKGROUND -> scheme.defaultBackground
    ThemeColor.FOREGROUND -> scheme.defaultForeground
    ThemeColor.SELECTION -> scheme.getColor(EditorColors.SELECTION_BACKGROUND_COLOR)
    ThemeColor.CARET -> scheme.getColor(EditorColors.CARET_COLOR)
    ThemeColor.LINE_NUMBER -> scheme.getColor(EditorColors.LINE_NUMBERS_COLOR)
    ThemeColor.GUTTER_BACKGROUND -> scheme.getColor(EditorColors.GUTTER_BACKGROUND)
    ThemeColor.ACCENT -> JBColor.namedColor("Component.focusColor", JBColor.BLUE)
    ThemeColor.BORDER -> JBColor.border()
    ThemeColor.ERROR -> JBColor.namedColor("Label.errorForeground", JBColor.RED)
    ThemeColor.WARNING -> JBColor.namedColor("Component.warningFocusColor", JBColor.ORANGE)
    ThemeColor.INFO -> JBColor.namedColor("Label.infoForeground", JBColor.GRAY)
    ThemeColor.LINK -> JBColor.namedColor("Link.activeForeground", JBColor.BLUE)
  }
