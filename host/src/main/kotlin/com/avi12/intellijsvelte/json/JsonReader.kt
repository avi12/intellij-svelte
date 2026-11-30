package com.avi12.intellijsvelte.json

internal class JsonReader(
  text: String
) {
  private val scanner = JsonScanner(text)
  private var depth = 0

  fun readDocument(): JsonValue {
    val value = readValue()
    scanner.skipWhitespace()
    if (!scanner.isAtEnd) {
      scanner.fail("Unexpected text after the value")
    }
    return value
  }

  private fun readValue(): JsonValue {
    scanner.skipWhitespace()
    return when (scanner.peek()) {
      '{' -> nested(::readObject)
      '[' -> nested(::readArray)
      '"' -> JsonString(readString())
      't' -> readLiteral(TRUE, JsonBoolean(true))
      'f' -> readLiteral(FALSE, JsonBoolean(false))
      'n' -> readLiteral(NULL, JsonNull)
      else -> readNumber()
    }
  }

  private fun nested(read: () -> JsonValue): JsonValue {
    depth += 1
    val isTooDeep = depth > MAXIMUM_DEPTH
    if (isTooDeep) {
      scanner.fail("Nested deeper than $MAXIMUM_DEPTH levels")
    }
    val value = read()
    depth -= 1
    return value
  }

  private fun readObject(): JsonValue {
    val members = LinkedHashMap<String, JsonValue>()
    scanner.expect('{')
    scanner.skipWhitespace()
    if (scanner.consume('}')) {
      return JsonObject(members)
    }
    do {
      scanner.skipWhitespace()
      val name = readString()
      scanner.skipWhitespace()
      scanner.expect(':')
      members[name] = readValue()
      scanner.skipWhitespace()
    } while (scanner.consume(','))
    scanner.expect('}')
    return JsonObject(members)
  }

  private fun readArray(): JsonValue {
    val items = mutableListOf<JsonValue>()
    scanner.expect('[')
    scanner.skipWhitespace()
    if (scanner.consume(']')) {
      return JsonArray(items)
    }
    do {
      items += readValue()
      scanner.skipWhitespace()
    } while (scanner.consume(','))
    scanner.expect(']')
    return JsonArray(items)
  }

  private fun readString(): String {
    val builder = StringBuilder()
    scanner.expect('"')
    while (true) {
      val character = scanner.next()
      when {
        character == '"' -> return builder.toString()
        character == '\\' -> builder.append(readEscape())
        character < ' ' -> scanner.fail("Control character in a string")
        else -> builder.append(character)
      }
    }
  }

  private fun readEscape(): Char {
    val escape = scanner.next()
    val isUnicode = escape == 'u'
    if (isUnicode) {
      return readUnicode()
    }
    return ESCAPES[escape] ?: scanner.fail("Unknown escape '\\$escape'")
  }

  private fun readUnicode(): Char {
    val digits = scanner.take(UNICODE_DIGITS)
    val isHexadecimal = digits.all { it in HEXADECIMAL_DIGITS }
    if (!isHexadecimal) {
      scanner.fail("Bad unicode escape '$digits'")
    }
    return digits.toInt(HEXADECIMAL).toChar()
  }

  private fun readLiteral(
    literal: String,
    value: JsonValue
  ): JsonValue {
    val taken = scanner.takeMatch(WORD)
    val isMismatch = taken != literal
    if (isMismatch) {
      scanner.fail("Expected '$literal'")
    }
    return value
  }

  private fun readNumber(): JsonValue {
    val digits = scanner.takeMatch(NUMBER) ?: scanner.fail("Expected a value")
    return JsonNumber(digits.toDouble())
  }

  private companion object {
    const val TRUE = "true"
    const val FALSE = "false"
    const val NULL = "null"
    const val MAXIMUM_DEPTH = 256
    const val UNICODE_DIGITS = 4
    const val HEXADECIMAL = 16
    const val HEXADECIMAL_DIGITS = "0123456789abcdefABCDEF"
    val WORD = Regex("[a-z]+")
    val NUMBER = Regex("-?(0|[1-9][0-9]*)(\\.[0-9]+)?([eE][+-]?[0-9]+)?")
    val ESCAPES =
      mapOf(
        '"' to '"',
        '\\' to '\\',
        '/' to '/',
        'b' to '\b',
        'f' to '\u000C',
        'n' to '\n',
        'r' to '\r',
        't' to '\t'
      )
  }
}
