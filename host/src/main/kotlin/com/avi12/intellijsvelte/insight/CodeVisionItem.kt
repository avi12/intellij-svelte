package com.avi12.intellijsvelte.insight

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** One entry above a line: the range it belongs to, its text, and the app's function a click runs. */
internal data class CodeVisionItem(
  val start: Int,
  val end: Int,
  val text: String,
  val tooltip: String?,
  val clickId: String?
) {
  companion object {
    /** Reads the answer to `codeVision`; an entry outside the text or with no text is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<CodeVisionItem> =
      answer.itemsOrEmpty().mapNotNull { value ->
        val start = value.member(Field.START).intOrNull() ?: return@mapNotNull null
        val end = value.member(Field.END).intOrNull() ?: return@mapNotNull null
        val text = value.member(Field.TEXT).stringOrNull() ?: return@mapNotNull null
        val isInside = start in 0..end && end <= textLength
        CodeVisionItem(
          start,
          end,
          text,
          value.member(Field.TOOLTIP).stringOrNull(),
          value.member(Field.CLICK_ID).stringOrNull()
        ).takeIf { isInside }
      }
  }
}
