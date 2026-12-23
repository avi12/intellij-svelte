package com.avi12.intellijsvelte.ui.style.length

/** A call as the engine writes it: `minmax(100px, 1fr)` is `minmax` and its arguments. */
internal data class CssCall(
  val name: String,
  val argument: String
) {
  val arguments: List<String>
    get() = argument.splitTop(',')
}

/** Splits at [separator] outside parentheses and brackets, each part trimmed, empty ones left out. */
internal fun String.splitTop(separator: Char): List<String> {
  val parts = mutableListOf<String>()
  val part = StringBuilder()
  var depth = 0
  for (character in this) {
    when (character) {
      '(', '[' -> depth++
      ')', ']' -> depth--
    }
    val isSeparator = depth == 0 && character == separator
    if (isSeparator) {
      parts += part.toString()
      part.clear()
    } else {
      part.append(character)
    }
  }
  parts += part.toString()
  return parts.map { it.trim() }.filter { it.isNotEmpty() }
}

/** The one call this text is, or null. */
internal fun String.callOrNull(): CssCall? {
  val open = indexOf('(')
  val isCall = open > 0 && endsWith(')')
  if (!isCall) {
    return null
  }
  return CssCall(substring(0, open), substring(open + 1, length - 1))
}
