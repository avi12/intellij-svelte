package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.wire.Field
import com.intellij.psi.codeStyle.CommonCodeStyleSettings

private const val MAX_COLUMNS = 16

/** What a code style entrypoint sets; null leaves the IDE's value. */
internal data class IndentRule(
  val tabWidth: Int?,
  val isUsingTabs: Boolean?,
  val continuationWidth: Int?,
  val rightMargin: Int?
) {
  fun applyTo(options: CommonCodeStyleSettings.IndentOptions) {
    tabWidth?.let {
      options.INDENT_SIZE = it
      options.TAB_SIZE = it
    }
    isUsingTabs?.let { options.USE_TAB_CHARACTER = it }
    continuationWidth?.let { options.CONTINUATION_INDENT_SIZE = it }
  }

  companion object {
    fun parse(settings: JsonValue): IndentRule =
      IndentRule(
        columnsOf(settings.member(Field.TAB_WIDTH)),
        settings.member(Field.USE_TABS).booleanOrNull(),
        columnsOf(settings.member(Field.CONTINUATION_WIDTH)),
        settings.member(Field.RIGHT_MARGIN).intOrNull()?.takeIf { it > 0 }
      )

    private fun columnsOf(value: JsonValue): Int? = value.intOrNull()?.takeIf { it in 1..MAX_COLUMNS }
  }
}
