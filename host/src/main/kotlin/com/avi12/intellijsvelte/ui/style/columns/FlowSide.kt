package com.avi12.intellijsvelte.ui.style.columns

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.StyleKey

/** A side of a block panel `float` puts a child at and `clear` starts one below. */
internal enum class FlowSide(
  val wireName: String
) {
  LEFT("left"),
  RIGHT("right"),
  INLINE_START("inline-start"),
  INLINE_END("inline-end"),
  BOTH("both");

  /** Whether it is about the left side of a panel whose text runs that way. */
  fun isLeft(isRightToLeft: Boolean): Boolean =
    when (this) {
      LEFT, BOTH -> true
      RIGHT -> false
      INLINE_START -> !isRightToLeft
      INLINE_END -> isRightToLeft
    }

  fun isRight(isRightToLeft: Boolean): Boolean = this == BOTH || !isLeft(isRightToLeft)
}

/** Whether the next column may start between two children: `break-before` and `break-after`. */
internal enum class ColumnBreak {
  FREE,
  AVOIDED,
  FORCED
}

/** What a child of a block panel asks of the flow it is in. */
internal data class FlowStyle(
  val float: FlowSide? = null,
  val clear: FlowSide? = null,
  /** `column-span: all`: it runs across every column, and the ones before and after it are filled apart. */
  val isAcrossColumns: Boolean = false,
  val shape: FloatShape? = null,
  val breakBefore: ColumnBreak = ColumnBreak.FREE,
  val breakAfter: ColumnBreak = ColumnBreak.FREE
) {
  /** What stands between this child and the one after it: a break one of them asks for wins over one the other avoids. */
  fun joinTo(next: FlowStyle): ColumnBreak = maxOf(breakAfter, next.breakBefore)

  companion object {
    fun parse(json: JsonValue): FlowStyle {
      fun side(key: String): FlowSide? {
        val name = json.member(key).stringOrNull()
        return FlowSide.entries.firstOrNull { it.wireName == name }
      }

      fun joint(key: String) =
        when (json.member(key).stringOrNull()) {
          "column" -> ColumnBreak.FORCED
          "avoid" -> ColumnBreak.AVOIDED
          else -> ColumnBreak.FREE
        }
      return FlowStyle(
        float = side(StyleKey.FLOAT)?.takeUnless { it == FlowSide.BOTH },
        clear = side(StyleKey.CLEAR),
        isAcrossColumns = json.member(StyleKey.COLUMN_SPAN).stringOrNull() == "all",
        shape = FloatShape.parse(json),
        breakBefore = joint(StyleKey.BREAK_BEFORE),
        breakAfter = joint(StyleKey.BREAK_AFTER)
      )
    }
  }
}
