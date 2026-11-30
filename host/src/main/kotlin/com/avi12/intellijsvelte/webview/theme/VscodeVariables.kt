package com.avi12.intellijsvelte.webview.theme

import java.awt.Color

/**
 * The `--vscode-*` variables a VS Code webview reads that [ThemePalette] has no field for, derived from its colours:
 * the same values a page would get from `color-mix`, worked out here so a page needs no theme CSS of its own.
 */
internal object VscodeVariables {
  private const val FADED_PERCENT = 65
  private const val HALF_PERCENT = 50
  private const val HOVER_PERCENT = 8
  private const val INPUT_PERCENT = 6
  private const val BUTTON_HOVER_PERCENT = 85
  private const val FIND_MATCH_ALPHA = 0x59
  private const val MONOSPACE = "ui-monospace, \"JetBrains Mono\", Consolas, monospace"
  private const val TRANSPARENT = "transparent"
  private const val SHADOW = "rgb(0 0 0 / 30%)"
  private const val ON_ACCENT = "#ffffff"
  private const val FULL = 100

  fun of(palette: ThemePalette): Map<String, String> {
    val foreground = palette.foreground
    val background = palette.background
    val faded = mix(foreground, background, FADED_PERCENT)
    val hover = mix(foreground, background, HOVER_PERCENT)
    val input = mix(foreground, background, INPUT_PERCENT)
    val hint = mix(foreground, background, HALF_PERCENT)
    val css = ThemePalette::cssColor
    val chart =
      if (palette.isDark) {
        DARK_CHARTS
      } else {
        LIGHT_CHARTS
      }
    return linkedMapOf(
      "--vscode-foreground" to css(foreground),
      "--vscode-descriptionForeground" to css(faded),
      "--vscode-disabledForeground" to css(hint),
      "--vscode-icon-foreground" to css(foreground),
      "--vscode-contrastBorder" to TRANSPARENT,
      "--vscode-contrastActiveBorder" to TRANSPARENT,
      "--vscode-widget-border" to css(palette.border),
      "--vscode-panel-border" to css(palette.border),
      "--vscode-textLink-foreground" to css(palette.accent),
      "--vscode-textLink-activeForeground" to css(palette.accent),
      "--vscode-textCodeBlock-background" to css(hover),
      "--vscode-list-hoverBackground" to css(hover),
      "--vscode-list-activeSelectionBackground" to css(palette.selection),
      "--vscode-list-activeSelectionForeground" to css(foreground),
      "--vscode-editor-selectionBackground" to css(palette.selection),
      "--vscode-editorWidget-background" to css(background),
      "--vscode-editorWidget-foreground" to css(foreground),
      "--vscode-sideBar-background" to css(background),
      "--vscode-sideBar-foreground" to css(foreground),
      "--vscode-menu-background" to css(background),
      "--vscode-menu-foreground" to css(foreground),
      "--vscode-menu-border" to css(palette.border),
      "--vscode-widget-shadow" to SHADOW,
      "--vscode-button-background" to css(palette.accent),
      "--vscode-button-foreground" to ON_ACCENT,
      "--vscode-button-hoverBackground" to css(mix(palette.accent, foreground, BUTTON_HOVER_PERCENT)),
      "--vscode-button-border" to TRANSPARENT,
      "--vscode-input-background" to css(input),
      "--vscode-input-foreground" to css(foreground),
      "--vscode-input-border" to css(palette.border),
      "--vscode-input-placeholderForeground" to css(hint),
      "--vscode-errorForeground" to chart.getValue("red"),
      "--vscode-editor-font-family" to MONOSPACE,
      "--vscode-editor-font-size" to "${palette.fontSize}px",
      "--vscode-editor-findMatchHighlightBackground" to css(withAlpha(palette.accent, FIND_MATCH_ALPHA)),
      "--vscode-editor-findMatchHighlightBorder" to css(palette.accent)
    ) +
      chart.mapKeys { "--vscode-charts-${it.key}" }
  }

  /** The body classes VS Code puts on a webview, so a page's `.vscode-dark` rules apply. */
  fun bodyClass(isDark: Boolean): String {
    if (isDark) {
      return "vscode-dark"
    }
    return "vscode-light"
  }

  /** [top] over [bottom] by [percent] of [top], opaque, as `color-mix(in srgb, top percent%, bottom)` does. */
  fun mix(
    top: Color,
    bottom: Color,
    percent: Int
  ): Color {
    fun channel(
      first: Int,
      second: Int
    ) = (first * percent + second * (FULL - percent) + FULL / 2) / FULL
    return Color(channel(top.red, bottom.red), channel(top.green, bottom.green), channel(top.blue, bottom.blue))
  }

  private fun withAlpha(
    color: Color,
    alpha: Int
  ) = Color(color.red, color.green, color.blue, alpha)

  private val DARK_CHARTS =
    mapOf(
      "red" to "#f14c4c",
      "orange" to "#d18616",
      "yellow" to "#cca700",
      "green" to "#89d185",
      "blue" to "#3794ff",
      "purple" to "#b180d7"
    )
  private val LIGHT_CHARTS =
    mapOf(
      "red" to "#e51400",
      "orange" to "#d18616",
      "yellow" to "#cca700",
      "green" to "#388a34",
      "blue" to "#1a85ff",
      "purple" to "#652d90"
    )
}
