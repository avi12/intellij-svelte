package com.avi12.intellijsvelte.decorations

import java.awt.Color

internal object HexColors {
  private const val MARK = '#'
  private const val HEXADECIMAL = 16
  private const val CHANNEL_DIGITS = 2
  private const val OPAQUE_DIGITS = 6
  private const val TRANSLUCENT_DIGITS = 8
  private const val OPAQUE = 255
  private const val ALPHA_INDEX = 3

  fun isHex(text: String): Boolean = text.startsWith(MARK)

  private val LIGHT_DARK = Regex("""light-dark\(\s*(#\w+)\s*,\s*(#\w+)\s*\)""", RegexOption.IGNORE_CASE)

  /** The light and the dark colour of `light-dark(#light, #dark)`, or null for any other text. */
  fun parsePair(text: String): Pair<Color, Color>? {
    val match = LIGHT_DARK.matchEntire(text) ?: return null
    val (light, dark) = match.destructured
    val lightColor = parse(light) ?: return null
    val darkColor = parse(dark) ?: return null
    return lightColor to darkColor
  }

  /** The colour `#rrggbb` or `#rrggbbaa` spells, or null when the text is neither. */
  fun parse(text: String): Color? {
    val digits = text.removePrefix(MARK.toString())
    val isColor = isHex(text) && (digits.length == OPAQUE_DIGITS || digits.length == TRANSLUCENT_DIGITS)
    if (!isColor) {
      return null
    }
    val channels = digits.chunked(CHANNEL_DIGITS).map { it.toIntOrNull(HEXADECIMAL) ?: return null }
    val (red, green, blue) = channels
    return Color(red, green, blue, channels.getOrElse(ALPHA_INDEX) { OPAQUE })
  }
}
