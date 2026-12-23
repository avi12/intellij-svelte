package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.grid.GridSpotStyle
import com.avi12.intellijsvelte.ui.style.position.AnchorNames
import com.avi12.intellijsvelte.ui.style.position.AnchorStyle
import com.avi12.intellijsvelte.ui.style.position.Insets

internal enum class Position(
  val wireName: String
) {
  STATIC("static"),
  RELATIVE("relative"),
  ABSOLUTE("absolute"),
  FIXED("fixed"),
  STICKY("sticky")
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

/** Where a child goes among its siblings: its `order`, its `position` and insets, its `z-index`,
 * its grid lines and the elements it is placed by.. */
internal data class Placement(
  val order: Int = 0,
  val position: Position = Position.STATIC,
  val insets: Insets = Insets(),
  val zIndex: Int? = null,
  val gridSpot: GridSpotStyle = GridSpotStyle(),
  val anchorNames: AnchorNames = AnchorNames(),
  val anchoring: AnchorStyle = AnchorStyle()
) {
  val isPositioned: Boolean
    get() = position != Position.STATIC

  val isOutOfFlow: Boolean
    get() = position == Position.ABSOLUTE || position == Position.FIXED

  companion object {
    fun parse(json: JsonValue): Placement {
      fun int(key: String) = json.member(key).intOrNull()
      val position = json.member(StyleKey.POSITION).stringOrNull()
      return Placement(
        order = int(StyleKey.ORDER) ?: 0,
        position = Position.entries.firstOrNull { it.wireName == position } ?: Position.STATIC,
        insets = Insets.parse(json),
        zIndex = int(StyleKey.Z_INDEX),
        gridSpot = GridSpotStyle.parse(json),
        anchorNames = AnchorNames.parse(json),
        anchoring = AnchorStyle.parse(json)
      )
    }

    fun wrapOf(json: JsonValue): Wrap {
      val wrap = json.member(StyleKey.FLEX_WRAP).stringOrNull()
      return Wrap.entries.firstOrNull { it.wireName == wrap } ?: Wrap.NOWRAP
    }
  }
}
