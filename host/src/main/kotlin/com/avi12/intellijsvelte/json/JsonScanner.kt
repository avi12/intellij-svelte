package com.avi12.intellijsvelte.json

internal class JsonScanner(
  private val text: String
) {
  private var position = 0

  val isAtEnd: Boolean
    get() = position >= text.length

  fun peek(): Char {
    if (isAtEnd) {
      fail("Unexpected end of text")
    }
    return text[position]
  }

  fun next(): Char {
    val character = peek()
    position += 1
    return character
  }

  fun consume(expected: Char): Boolean {
    val isMatch = !isAtEnd && text[position] == expected
    if (isMatch) {
      position += 1
    }
    return isMatch
  }

  fun expect(expected: Char) {
    if (!consume(expected)) {
      fail("Expected '$expected'")
    }
  }

  fun take(length: Int): String {
    val end = position + length
    val isPastEnd = end > text.length
    if (isPastEnd) {
      fail("Unexpected end of text")
    }
    val taken = text.substring(position, end)
    position = end
    return taken
  }

  fun takeMatch(pattern: Regex): String? {
    val match = pattern.matchAt(text, position) ?: return null
    position += match.value.length
    return match.value
  }

  private val isAtWhitespace: Boolean
    get() = !isAtEnd && text[position] in WHITESPACE

  fun skipWhitespace() {
    while (isAtWhitespace) {
      position += 1
    }
  }

  fun fail(reason: String): Nothing = throw JsonParseException("$reason at offset $position")

  private companion object {
    const val WHITESPACE = " \t\n\r"
  }
}
