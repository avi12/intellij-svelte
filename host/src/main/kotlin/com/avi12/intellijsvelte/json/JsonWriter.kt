package com.avi12.intellijsvelte.json

import kotlin.math.abs

internal object JsonWriter {
  private const val LARGEST_EXACT_INTEGER = 9_007_199_254_740_992.0
  private const val UNICODE_ESCAPE = "\\u"
  private const val UNICODE_DIGITS = 4
  private const val HEXADECIMAL = 16
  private const val LINE_SEPARATOR = '\u2028'
  private const val PARAGRAPH_SEPARATOR = '\u2029'
  private val SHORT_ESCAPES =
    mapOf(
      '"' to "\\\"",
      '\\' to "\\\\",
      '\b' to "\\b",
      '\u000C' to "\\f",
      '\n' to "\\n",
      '\r' to "\\r",
      '\t' to "\\t"
    )

  fun write(value: JsonValue): String = StringBuilder().also { append(it, value) }.toString()

  private fun append(
    builder: StringBuilder,
    value: JsonValue
  ) {
    when (value) {
      JsonNull -> {
        builder.append("null")
      }

      is JsonBoolean -> {
        builder.append(value.isTrue)
      }

      is JsonNumber -> {
        builder.append(numberText(value.value))
      }

      is JsonString -> {
        appendString(builder, value.value)
      }

      is JsonArray -> {
        appendSequence(builder, "[]", value.items) { append(builder, it) }
      }

      is JsonObject -> {
        appendSequence(builder, "{}", value.members.entries) { (name, member) ->
          appendString(builder, name)
          builder.append(':')
          append(builder, member)
        }
      }
    }
  }

  private fun <Item> appendSequence(
    builder: StringBuilder,
    brackets: String,
    items: Collection<Item>,
    appendItem: (Item) -> Unit
  ) {
    builder.append(brackets.first())
    items.forEachIndexed { index, item ->
      val isSubsequent = index > 0
      if (isSubsequent) {
        builder.append(',')
      }
      appendItem(item)
    }
    builder.append(brackets.last())
  }

  private fun numberText(number: Double): String {
    if (!number.isFinite()) {
      return "null"
    }
    val isExactInteger = number == Math.rint(number) && abs(number) < LARGEST_EXACT_INTEGER
    return if (isExactInteger) {
      number.toLong().toString()
    } else {
      number.toString()
    }
  }

  private fun appendString(
    builder: StringBuilder,
    text: String
  ) {
    builder.append('"')
    for (character in text) {
      val short = SHORT_ESCAPES[character]
      val isLineBreaking = character < ' ' || character == LINE_SEPARATOR || character == PARAGRAPH_SEPARATOR
      when {
        short != null -> {
          builder.append(short)
        }

        isLineBreaking -> {
          val digits = character.code.toString(HEXADECIMAL).padStart(UNICODE_DIGITS, '0')
          builder.append(UNICODE_ESCAPE).append(digits)
        }

        else -> {
          builder.append(character)
        }
      }
    }
    builder.append('"')
  }
}
