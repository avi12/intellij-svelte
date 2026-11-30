package com.avi12.intellijsvelte.webview.theme

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import java.awt.Color

/** The IDE's look, as much of it as a page is given. */
internal data class ThemePalette(
  val isDark: Boolean,
  val background: Color,
  val foreground: Color,
  val accent: Color,
  val selection: Color,
  val border: Color,
  val fontFamily: String,
  val fontSize: Int
) {
  /** The CSS variables a page reads the look from: each value under its `--ide-*` name and VS Code's name for it. */
  fun variables(): Map<String, String> {
    val family = "\"$fontFamily\", system-ui, sans-serif"
    val size = "${fontSize}px"
    return linkedMapOf(
      "--ide-background" to cssColor(background),
      "--ide-foreground" to cssColor(foreground),
      "--ide-accent" to cssColor(accent),
      "--ide-selection" to cssColor(selection),
      "--ide-border" to cssColor(border),
      "--ide-font-family" to family,
      "--ide-font-size" to size,
      "--vscode-editor-background" to cssColor(background),
      "--vscode-editor-foreground" to cssColor(foreground),
      "--vscode-font-family" to family,
      "--vscode-font-size" to size,
      "--vscode-focusBorder" to cssColor(accent)
    ) + VscodeVariables.of(this)
  }

  /** What the page's script applies: `data-theme` and the body class from [isDark], and the variables. */
  fun toJson(): JsonValue =
    jsonObject(
      IS_DARK to isDark.toJson(),
      BODY_CLASS to VscodeVariables.bodyClass(isDark).toJson(),
      VARIABLES to JsonObject(variables().mapValues { it.value.toJson() })
    )

  companion object {
    const val IS_DARK = "isDark"
    const val VARIABLES = "variables"
    const val BODY_CLASS = "bodyClass"
    private const val OPAQUE = 255

    /** `#rrggbb`, or `#rrggbbaa` for a colour that is not opaque. */
    fun cssColor(color: Color): String {
      val opaque = "#%02x%02x%02x".format(color.red, color.green, color.blue)
      return opaque.takeIf { color.alpha == OPAQUE } ?: (opaque + "%02x".format(color.alpha))
    }
  }
}
