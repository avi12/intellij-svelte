package com.avi12.intellijsvelte.folding

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** One stretch the app lets the editor fold. */
internal data class FoldRange(
  val start: Int,
  val end: Int,
  val placeholder: String,
  val isCollapsed: Boolean
) {
  companion object {
    const val DEFAULT_PLACEHOLDER = "..."

    /** Reads the answer to `foldingRanges`; a range that is empty or outside the text is dropped. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<FoldRange> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): FoldRange? {
      val start = value.member(Field.START).intOrNull() ?: return null
      val end = value.member(Field.END).intOrNull() ?: return null
      val placeholder = value.member(Field.PLACEHOLDER).stringOrNull()?.takeIf { it.isNotEmpty() }
      val isCollapsed = value.member(Field.IS_COLLAPSED).booleanOrNull() == true
      val isInside = start in 0..<end && end <= textLength
      return FoldRange(start, end, placeholder ?: DEFAULT_PLACEHOLDER, isCollapsed).takeIf { isInside }
    }
  }
}
