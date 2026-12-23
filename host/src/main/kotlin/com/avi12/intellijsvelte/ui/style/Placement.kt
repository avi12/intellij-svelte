package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

internal enum class Position(
  val wireName: String
) {
  STATIC("static"),
  RELATIVE("relative"),
  ABSOLUTE("absolute")
}

internal enum class Wrap(
  val wireName: String
) {
  NOWRAP("nowrap"),
  WRAP("wrap"),
  WRAP_REVERSE("wrap-reverse"),
  BALANCE("balance"),
  BALANCE_REVERSE("wrap-reverse balance");

  val isReverse: Boolean
    get() = this == WRAP_REVERSE || this == BALANCE_REVERSE

  /** Whether the lines are to be about as long as each other. */
  val isBalanced: Boolean
    get() = this == BALANCE || this == BALANCE_REVERSE
}

/** The offsets of a positioned element, CSS pixels; null is `auto`. */
internal data class Offsets(
  val top: Int? = null,
  val right: Int? = null,
  val bottom: Int? = null,
  val left: Int? = null
)

/** Where a child goes among its siblings: its `order`, its `position` and offsets, its `z-index` and its grid area. */
internal data class Placement(
  val order: Int = 0,
  val position: Position = Position.STATIC,
  val offsets: Offsets = Offsets(),
  val zIndex: Int? = null,
  val gridArea: String? = null
) {
  val isPositioned: Boolean
    get() = position != Position.STATIC

  val isOutOfFlow: Boolean
    get() = position == Position.ABSOLUTE

  companion object {
    fun parse(json: JsonValue): Placement {
      fun int(key: String) = json.member(key).intOrNull()
      val position = json.member(StyleKey.POSITION).stringOrNull()
      return Placement(
        order = int(StyleKey.ORDER) ?: 0,
        position = Position.entries.firstOrNull { it.wireName == position } ?: Position.STATIC,
        offsets = Offsets(int(StyleKey.TOP), int(StyleKey.RIGHT), int(StyleKey.BOTTOM), int(StyleKey.LEFT)),
        zIndex = int(StyleKey.Z_INDEX),
        gridArea = json.member(StyleKey.GRID_AREA).stringOrNull()
      )
    }

    /** `grid-template-areas`: one list of names per row. */
    fun areasOf(json: JsonValue): List<List<String>> =
      json.member(StyleKey.GRID_AREAS).itemsOrEmpty().mapNotNull { row ->
        row.stringOrNull()?.split(' ')?.filter { it.isNotEmpty() }
      }

    fun wrapOf(json: JsonValue): Wrap {
      val wrap = json.member(StyleKey.FLEX_WRAP).stringOrNull()
      return Wrap.entries.firstOrNull { it.wireName == wrap } ?: Wrap.NOWRAP
    }
  }
}
