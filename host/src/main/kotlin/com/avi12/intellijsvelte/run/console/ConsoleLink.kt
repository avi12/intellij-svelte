package com.avi12.intellijsvelte.run.console

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** A link inside one printed line, and what a click opens or runs. */
internal data class ConsoleLink(
  val start: Int,
  val end: Int,
  val url: String?,
  val path: String?,
  val line: Int,
  val column: Int,
  val isClickable: Boolean
) {
  companion object {
    /** Reads the answer to `consoleLinks`; a link outside the line is dropped. */
    fun parseAll(
      answer: JsonValue,
      lineLength: Int
    ): List<ConsoleLink> =
      answer.itemsOrEmpty().mapNotNull { value ->
        val start = value.member(Field.START).intOrNull() ?: return@mapNotNull null
        val end = value.member(Field.END).intOrNull() ?: return@mapNotNull null
        val isInside = start in 0..<end && end <= lineLength
        ConsoleLink(
          start,
          end,
          value.member(Field.URL).stringOrNull(),
          value.member(Field.PATH).stringOrNull(),
          value.member(Field.LINE).intOrNull() ?: 0,
          value.member(Field.COLUMN).intOrNull() ?: 0,
          value.member(Field.IS_CLICKABLE).booleanOrNull() == true
        ).takeIf { isInside }
      }

    /** Whether a provider with these `contains` strings is asked about the line. */
    fun isWanted(
      line: String,
      contains: List<String>
    ): Boolean = contains.isEmpty() || contains.any { it in line }
  }
}
