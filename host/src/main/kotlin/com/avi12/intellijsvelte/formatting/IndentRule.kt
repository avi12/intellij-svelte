package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field

private const val MAX_COLUMNS = 16

/** What a code style entrypoint sets; null leaves the IDE's value. */
internal data class IndentRule(
  val tabWidth: Int?,
  val isUsingTabs: Boolean?,
  val continuationWidth: Int?
) {
  companion object {
    fun parse(settings: JsonValue): IndentRule =
      IndentRule(
        columnsOf(settings.member(Field.TAB_WIDTH)),
        settings.member(Field.USE_TABS).booleanOrNull(),
        columnsOf(settings.member(Field.CONTINUATION_WIDTH))
      )

    private fun columnsOf(value: JsonValue): Int? = value.intOrNull()?.takeIf { it in 1..MAX_COLUMNS }
  }
}
