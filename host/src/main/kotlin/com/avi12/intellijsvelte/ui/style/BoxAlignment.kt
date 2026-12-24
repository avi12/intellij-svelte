package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** A word of the box alignment properties: a place, a baseline, or how the spare space is shared out. */
internal enum class AlignKeyword(
  val wireName: String
) {
  NORMAL("normal"),
  STRETCH("stretch"),
  START("start"),
  CENTER("center"),
  END("end"),
  FLEX_START("flex-start"),
  FLEX_END("flex-end"),
  SELF_START("self-start"),
  SELF_END("self-end"),

  /** Over the middle of the element a positioned one is placed by. */
  ANCHOR_CENTER("anchor-center"),
  LEFT("left"),
  RIGHT("right"),
  BASELINE("baseline"),
  LAST_BASELINE("last baseline"),
  SPACE_BETWEEN("space-between"),
  SPACE_AROUND("space-around"),
  SPACE_EVENLY("space-evenly")
}

/** `safe` keeps what does not fit at the start, where it can be seen; `unsafe` lets it go past both edges. */
internal enum class OverflowSafety { DEFAULT, SAFE, UNSAFE }

/** One value of a box alignment property. */
internal data class Align(
  val keyword: AlignKeyword = AlignKeyword.NORMAL,
  val safety: OverflowSafety = OverflowSafety.DEFAULT
) {
  companion object {
    private const val SAFE = "safe "
    private const val UNSAFE = "unsafe "

    /** The value as the engine writes it, or null for none and for a word this host does not know. */
    fun parse(text: String?): Align? {
      text ?: return null
      val safety =
        when {
          text.startsWith(SAFE) -> OverflowSafety.SAFE
          text.startsWith(UNSAFE) -> OverflowSafety.UNSAFE
          else -> OverflowSafety.DEFAULT
        }
      val word = text.removePrefix(SAFE).removePrefix(UNSAFE)
      return AlignKeyword.entries.firstOrNull { it.wireName == word }?.let { Align(it, safety) }
    }
  }
}

/** Where a panel puts its children and its lines, and what a child asks of its panel; `self` is null for `auto`. */
internal data class BoxAlignment(
  val alignContent: Align = Align(),
  val justifyContent: Align = Align(),
  val alignItems: Align = Align(),
  val justifyItems: Align = Align(),
  val alignSelf: Align? = null,
  val justifySelf: Align? = null
) {
  companion object {
    /** Where a table's cell puts its content, by its `vertical-align`. */
    private fun inCell(json: JsonValue): Align? {
      val isCell = json.member(StyleKey.DISPLAY).stringOrNull() == Display.TABLE_CELL.wireName
      return IN_CELL[json.member(StyleKey.VERTICAL_ALIGN).stringOrNull()]?.takeIf { isCell }?.let { Align(it) }
    }

    private val IN_CELL = mapOf("middle" to AlignKeyword.CENTER, "bottom" to AlignKeyword.END)

    fun parse(json: JsonValue): BoxAlignment {
      fun align(key: String) = Align.parse(json.member(key).stringOrNull())

      return BoxAlignment(
        alignContent = align(StyleKey.ALIGN_CONTENT) ?: inCell(json) ?: Align(),
        justifyContent = align(StyleKey.JUSTIFY_CONTENT) ?: Align(),
        alignItems = align(StyleKey.ALIGN_ITEMS) ?: Align(),
        justifyItems = align(StyleKey.JUSTIFY_ITEMS) ?: Align(),
        alignSelf = align(StyleKey.ALIGN_SELF),
        justifySelf = align(StyleKey.JUSTIFY_SELF)
      )
    }
  }
}
