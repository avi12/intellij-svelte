package com.avi12.intellijsvelte.ui.style.columns

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey
import kotlin.math.roundToInt

/** What a block panel says of the columns its children fill one after another; lengths are CSS pixels. */
internal data class ColumnStyle(
  val count: Int? = null,
  val width: Double? = null,
  val height: Double? = null,
  /** Whether the columns past the last one start a row of their own below. */
  val isWrapping: Boolean = false,
  /** `column-fill: auto`: each column is filled to the panel's height before the next one starts. */
  val isFilledInTurn: Boolean = false,
  /** Whether the panel says how far apart its columns are; they are one em apart when it does not. */
  val hasGap: Boolean = false
) {
  val isSet: Boolean
    get() = count != null || width != null

  companion object {
    fun parse(json: JsonValue): ColumnStyle {
      fun number(key: String) = json.member(key).doubleOrNull()
      val height = number(StyleKey.COLUMN_HEIGHT)
      val wrap = json.member(StyleKey.COLUMN_WRAP).stringOrNull()
      return ColumnStyle(
        count = number(StyleKey.COLUMN_COUNT)?.roundToInt()?.takeIf { it > 0 },
        width = number(StyleKey.COLUMN_WIDTH),
        height = height,
        isWrapping = wrap == "wrap" || (wrap == null && height != null),
        isFilledInTurn = json.member(StyleKey.COLUMN_FILL).stringOrNull() == "auto",
        hasGap = json.member(StyleKey.COLUMN_GAP) != JsonNull
      )
    }
  }
}
