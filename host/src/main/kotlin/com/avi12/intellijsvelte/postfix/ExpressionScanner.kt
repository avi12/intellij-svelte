package com.avi12.intellijsvelte.postfix

private val CLOSERS = mapOf(')' to '(', ']' to '[', '}' to '{')
private val QUOTES = setOf('"', '\'', '`')
private const val IDENTIFIER_EXTRAS = "_$."

private fun isInExpression(character: Char): Boolean = character.isLetterOrDigit() || character in IDENTIFIER_EXTRAS

/** Where the quoted text that ends at [closing] opens, on the same line; null when it does not. */
private fun openingQuote(
  text: CharSequence,
  closing: Int
): Int? {
  val quote = text[closing]
  val lineStart = text.lastIndexOf('\n', closing) + 1
  return (closing - 1 downTo lineStart).firstOrNull { index ->
    val isEscaped = index > 0 && text[index - 1] == '\\'
    text[index] == quote && !isEscaped
  }
}

/**
 * Where the expression that ends at [end] starts: names, dots, quoted text and whole bracket pairs, back to a space,
 * an operator or an unmatched opening bracket on the same line. Null when no expression ends there.
 */
internal fun expressionStart(
  text: CharSequence,
  end: Int
): Int? {
  val expected = ArrayDeque<Char>()
  val lineStart = text.lastIndexOf('\n', end - 1) + 1
  var start = end
  var isBounded = false
  var hasRoom = start > lineStart
  while (hasRoom) {
    val character = text[start - 1]
    val opener = CLOSERS[character]
    val isQuote = character in QUOTES
    val isOpening = character == expected.lastOrNull()
    val isOutside = expected.isEmpty() && !isInExpression(character)
    when {
      opener != null -> expected.addLast(opener)
      isQuote -> start = (openingQuote(text, start - 1) ?: return null) + 1
      isOpening -> expected.removeLast()
      else -> isBounded = isOutside
    }
    if (!isBounded) {
      start--
    }
    hasRoom = !isBounded && start > lineStart
  }
  val isWhole = expected.isEmpty() && start < end && text[start] != '.'
  return start.takeIf { isWhole }
}
