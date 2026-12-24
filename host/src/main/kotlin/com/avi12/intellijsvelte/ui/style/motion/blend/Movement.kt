package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.StyleKey
import com.avi12.intellijsvelte.ui.style.motion.PartKey

private const val NONE = "none"
private const val HIDDEN = "hidden"

/**
 * A style key on its way from one value to another, a null one being the key left out. [resting] gives what the element
 * shows where a side says nothing; with none, a value that has no other to move from or to changes at once.
 */
internal data class Movement(
  val key: String,
  val from: JsonValue,
  val to: JsonValue,
  val isOklab: Boolean,
  private val resting: Resting
) {
  private val part = PartKey.split(key).first
  private val name = PartKey.split(key).second

  // A part of a component is painted, not laid out, so it has no size to measure
  private val isMeasured: Boolean
    get() = part == null && resting.isMeasured(name)
  private val start: JsonValue? by lazy { from.takeUnless(::isWord) ?: standIn(to, isEnd = false) }
  private val end: JsonValue? by lazy { to.takeUnless(::isWord) ?: standIn(from, isEnd = true) }

  // A size may be a word too (`min-content`), which only a measured one stands in for
  private fun isWord(value: JsonValue): Boolean = value == JsonNull || (isMeasured && !LengthBlend.isLength(value))

  private fun standIn(
    other: JsonValue,
    isEnd: Boolean
  ): JsonValue? =
    if (isMeasured) {
      resting.sizeOf(name, isEnd)
    } else {
      resting.of(name, other)
    }

  /** Whether something lies between the two, so that they move without `allow-discrete`. */
  val isSmooth: Boolean by lazy {
    val isTurningVisible = name == StyleKey.VISIBILITY && shownBetween != null
    isTurningVisible || isMeasured || at(Mix(HALF_WAY, isOklab)) != null
  }

  /** The value [share] of the way; one with nothing between changes half way, or shows all the way when it may hide. */
  fun value(share: Double): JsonValue {
    val mix = Mix(share, isOklab)
    val isUnderWay = share > 0 && share < 1
    val shown = shownBetween
    val isShownBetween = shown != null && isUnderWay
    if (isShownBetween) {
      return shown
    }
    val isArrived = share >= 1 || (shown == null && mix.isPastHalf)
    val nearest = to.takeIf { isArrived } ?: from
    return at(mix) ?: nearest
  }

  private fun at(mix: Mix): JsonValue? {
    val first = start ?: return null
    // An end that has to be measured waits until it is needed
    val isAtStart = mix.share == 0.0
    return if (isAtStart) {
      first
    } else {
      JsonBlend.blend(name, first, end ?: return null, mix)
    }
  }

  // An element on its way to be hidden, or back, is there until it is gone
  private val shownBetween: JsonValue?
    get() {
      val hidden =
        when (name) {
          StyleKey.DISPLAY -> JsonString(NONE)
          StyleKey.VISIBILITY, StyleKey.CONTENT_VISIBILITY -> JsonString(HIDDEN)
          else -> return null
        }
      val isHiding = (from == hidden) != (to == hidden)
      return to.takeIf { isHiding && from == hidden } ?: from.takeIf { isHiding }
    }
}
