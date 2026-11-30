package com.avi12.intellijsvelte.decorations

import java.awt.Color

private const val PERCENT_MAX = 100.0
private const val DEFAULT_PERCENT = 50.0
private const val OPAQUE = 255
private const val LIGHT_DARK_ARGUMENTS = 2
private const val MIX_ARGUMENTS = 3
private val CALL = Regex("^([a-z-]+)\\((.*)\\)$", RegexOption.DOT_MATCHES_ALL)
private val WHITESPACE = Regex("\\s+")
private val PERCENTED = Regex("^(.*?)\\s+(\\d+(?:\\.\\d+)?)%$", RegexOption.DOT_MATCHES_ALL)

/** What a colour expression is resolved against: which side of `light-dark` to take, and the theme's colours by name. */
internal class ColorContext(
  val isDark: Boolean,
  val named: (String) -> Color?
)

/**
 * A colour written as `#rrggbb`, `#rrggbbaa`, the name of a colour of the theme, `light-dark(a, b)` or
 * `color-mix(in srgb, a 12%, b)`, where each part is again any of these. It is parsed once and resolved on every paint,
 * so what it paints follows the theme as it changes.
 */
internal sealed interface ColorExpression {
  fun resolve(context: ColorContext): Color?

  class Literal(
    private val color: Color
  ) : ColorExpression {
    override fun resolve(context: ColorContext) = color
  }

  class Named(
    private val name: String
  ) : ColorExpression {
    override fun resolve(context: ColorContext) = context.named(name)
  }

  class LightDark(
    private val light: ColorExpression,
    private val dark: ColorExpression
  ) : ColorExpression {
    override fun resolve(context: ColorContext): Color? {
      val side =
        if (context.isDark) {
          dark
        } else {
          light
        }
      return side.resolve(context)
    }
  }

  class Mix(
    private val first: ColorExpression,
    private val second: ColorExpression,
    private val firstPercent: Double
  ) : ColorExpression {
    override fun resolve(context: ColorContext): Color? {
      val from = first.resolve(context) ?: return null
      val to = second.resolve(context) ?: return null
      val weight = firstPercent / PERCENT_MAX

      fun channel(
        a: Int,
        b: Int
      ) = Math.round(a * weight + b * (1 - weight)).toInt().coerceIn(0, OPAQUE)
      return Color(
        channel(from.red, to.red),
        channel(from.green, to.green),
        channel(from.blue, to.blue),
        channel(from.alpha, to.alpha)
      )
    }
  }

  companion object {
    /** The expression [text] spells; an `IllegalArgumentException` names what is wrong with it. */
    fun parse(text: String): ColorExpression = parsePart(text.trim())
  }
}

private fun invalid(text: String): Nothing =
  throw IllegalArgumentException(
    "'$text' is not a colour: write #rrggbb, #rrggbbaa, the name of a colour of the theme, " +
      "light-dark(#light, #dark) or color-mix(in srgb, <colour> 12%, <colour>)"
  )

private fun parsePart(text: String): ColorExpression {
  val call = CALL.matchEntire(text) ?: return parseLeaf(text)
  val arguments = splitArguments(call.groupValues[2])
  return when (call.groupValues[1].lowercase()) {
    "light-dark" -> parseLightDark(text, arguments)
    "color-mix" -> parseMix(text, arguments)
    else -> invalid(text)
  }
}

private fun parseLeaf(text: String): ColorExpression {
  if (HexColors.isHex(text)) {
    return ColorExpression.Literal(HexColors.parse(text) ?: invalid(text))
  }
  if (text.isEmpty()) {
    invalid(text)
  }
  return ColorExpression.Named(text)
}

private fun parseLightDark(
  text: String,
  arguments: List<String>
): ColorExpression {
  val isWrongCount = arguments.size != LIGHT_DARK_ARGUMENTS
  if (isWrongCount) {
    invalid(text)
  }
  return ColorExpression.LightDark(parsePart(arguments[0]), parsePart(arguments[1]))
}

private fun parseMix(
  text: String,
  arguments: List<String>
): ColorExpression {
  val space = arguments.firstOrNull()?.lowercase()?.replace(WHITESPACE, " ")
  val isMalformed = arguments.size != MIX_ARGUMENTS || space != "in srgb"
  if (isMalformed) {
    invalid(text)
  }
  val (first, firstPercent) = withPercent(arguments[1], text)
  val (second, secondPercent) = withPercent(arguments[2], text)
  val weight =
    when {
      firstPercent != null -> firstPercent
      secondPercent != null -> PERCENT_MAX - secondPercent
      else -> DEFAULT_PERCENT
    }
  return ColorExpression.Mix(parsePart(first), parsePart(second), weight)
}

/** `accent 12%` as the colour `accent` and 12; the percentage is optional. */
private fun withPercent(
  text: String,
  whole: String
): Pair<String, Double?> {
  val match = PERCENTED.matchEntire(text.trim())
  val percent = match?.groupValues?.get(2)?.toDouble()
  val isOverMaximum = percent != null && percent > PERCENT_MAX
  if (isOverMaximum) {
    invalid(whole)
  }
  return (match?.groupValues?.get(1) ?: text.trim()) to percent
}

/** Splits on the commas outside parentheses. */
private fun splitArguments(text: String): List<String> {
  val parts = mutableListOf<String>()
  var depth = 0
  var start = 0
  for ((index, char) in text.withIndex()) {
    val isOpening = char == '('
    if (isOpening) {
      depth++
    }
    val isClosing = char == ')'
    if (isClosing) {
      depth--
    }
    val isSeparator = char == ',' && depth == 0
    if (isSeparator) {
      parts += text.substring(start, index).trim()
      start = index + 1
    }
  }
  parts += text.substring(start).trim()
  return parts
}
