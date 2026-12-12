package com.avi12.intellijsvelte.gutter.text

import com.avi12.intellijsvelte.gutter.GutterMenuItem
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** One line of a gutter text column as the app sent it; colours stay as the app spelled them until they are drawn. */
internal data class GutterTextLine(
  val line: Int,
  val text: String,
  val tooltip: String?,
  val color: JsonValue,
  val background: JsonValue,
  val isBold: Boolean,
  val isItalic: Boolean,
  val clickId: String?,
  val menu: List<GutterMenuItem>
) {
  companion object {
    /** Reads the answer to `gutterText`; a line without a number or a text is dropped. */
    fun parseAll(answer: JsonValue): List<GutterTextLine> = answer.itemsOrEmpty().mapNotNull(::parse)

    private fun parse(value: JsonValue): GutterTextLine? {
      val line = value.member(Field.LINE).intOrNull()?.takeIf { it >= 0 } ?: return null
      val text = value.member(Field.TEXT).stringOrNull() ?: return null
      return GutterTextLine(
        line,
        text,
        value.member(Field.TOOLTIP).stringOrNull(),
        value.member(Field.COLOR),
        value.member(Field.BACKGROUND),
        value.member(Field.IS_BOLD).booleanOrNull() ?: false,
        value.member(Field.IS_ITALIC).booleanOrNull() ?: false,
        value.member(Field.CLICK_ID).stringOrNull(),
        value.member(Field.MENU).itemsOrEmpty().mapNotNull(GutterMenuItem::parse)
      )
    }
  }
}
