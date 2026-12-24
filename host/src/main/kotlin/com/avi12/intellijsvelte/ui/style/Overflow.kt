package com.avi12.intellijsvelte.ui.style

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull

/** What a panel does along one axis with content larger than it. */
internal enum class OverflowKind(
  val wireName: String
) {
  VISIBLE("visible"),
  CLIP("clip"),
  HIDDEN("hidden"),
  AUTO("auto"),
  SCROLL("scroll");

  /** Whether the user can scroll it. */
  val isScrolling: Boolean
    get() = this == AUTO || this == SCROLL

  /** Whether its scroll bar shows when there is nothing to scroll, too. */
  val isAlwaysShown: Boolean
    get() = this == SCROLL
}

/** `overflow-x` and `overflow-y`, as they work together. */
internal data class Overflow(
  val across: OverflowKind = OverflowKind.VISIBLE,
  val down: OverflowKind = OverflowKind.VISIBLE
) {
  /** Whether a scroll pane is needed around the content. */
  val isScrolling: Boolean
    get() = across.isScrolling || down.isScrolling

  /** Whether the content never holds the panel open: a line short of room may cut it to nothing. */
  val isContainer: Boolean
    get() = isScrolling || across == OverflowKind.HIDDEN || down == OverflowKind.HIDDEN

  companion object {
    fun parse(json: JsonValue): Overflow {
      fun kind(key: String) =
        OverflowKind.entries.firstOrNull { it.wireName == json.member(key).stringOrNull() } ?: OverflowKind.VISIBLE
      return Overflow(kind(StyleKey.OVERFLOW_X), kind(StyleKey.OVERFLOW_Y))
    }
  }
}
