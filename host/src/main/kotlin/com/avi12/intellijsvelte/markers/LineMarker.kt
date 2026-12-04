package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.references.LinkTarget
import com.avi12.intellijsvelte.wire.Field

/** One gutter icon the app asked for: the character its line is found by, the icon, and where a click leads. */
internal data class LineMarker(
  val offset: Int,
  val icon: JsonValue,
  val tooltip: String?,
  val targets: List<LinkTarget>
) {
  companion object {
    /** Reads the answer to `lineMarkers`; a marker outside the text is dropped, and so is a malformed target. */
    fun parseAll(
      answer: JsonValue,
      textLength: Int
    ): List<LineMarker> = answer.itemsOrEmpty().mapNotNull { parse(it, textLength) }

    private fun parse(
      value: JsonValue,
      textLength: Int
    ): LineMarker? {
      val offset = value.member(Field.OFFSET).intOrNull()?.takeIf { it in 0..textLength } ?: return null
      return LineMarker(
        offset,
        value.member(Field.ICON),
        value.member(Field.TOOLTIP).stringOrNull(),
        value.member(Field.TARGET).itemsOrEmpty().mapNotNull(LinkTarget::of)
      )
    }
  }
}
