package com.avi12.intellijsvelte.ui.style.position

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringsOrEmpty

/** Which of the three stretches of one axis (before the anchor, beside it, after it) an area covers. */
internal enum class AreaSpan(
  val isBefore: Boolean,
  val isBeside: Boolean,
  val isAfter: Boolean
) {
  BEFORE(true, false, false),
  CENTER(false, true, false),
  AFTER(false, false, true),
  TO_BEFORE(true, true, false),
  TO_AFTER(false, true, true),
  ALL(true, true, true);

  fun swapped(): AreaSpan =
    when (this) {
      BEFORE -> AFTER
      AFTER -> BEFORE
      TO_BEFORE -> TO_AFTER
      TO_AFTER -> TO_BEFORE
      CENTER, ALL -> this
    }
}

/** `position-area`: the cells around an anchor a positioned element goes into. */
internal data class PositionArea(
  val down: AreaSpan,
  val across: AreaSpan
) {
  companion object {
    private const val WORDS = 2

    /** The engine's two words, down the surface and then across it, each `start`, `span-end`, `left` and so on. */
    fun parse(
      json: JsonValue,
      isRightToLeft: Boolean
    ): PositionArea? {
      val words = json.stringsOrEmpty().takeIf { it.size == WORDS } ?: return null
      return PositionArea(
        down = span(words.first(), false) ?: return null,
        across = span(words.last(), isRightToLeft) ?: return null
      )
    }

    private fun span(
      word: String,
      isRightToLeft: Boolean
    ): AreaSpan? {
      val isSpan = word.startsWith("span-")
      val side = word.removePrefix("span-").removePrefix("self-")
      val before = AreaSpan.TO_BEFORE.takeIf { isSpan } ?: AreaSpan.BEFORE
      val start = before.swapped().takeIf { isRightToLeft } ?: before
      return mapOf(
        "center" to AreaSpan.CENTER,
        "all" to AreaSpan.ALL,
        "left" to before,
        "right" to before.swapped(),
        "start" to start,
        "end" to start.swapped()
      )[side]
    }
  }
}
