package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.text.letters.Letters
import java.text.Bidi
import java.util.BitSet

private const val GAPS = " \t\n"

/** Which way the letters of a text run. */
internal data class Flowing(
  /** Whether the text runs from the right. */
  val isRightToLeft: Boolean,
  /** Whether its order is what is written, whatever its letters are (`bidi-override`). */
  val isOverridden: Boolean = false,
  /** Whether a letter stands or lies in a vertical line; null for a line that runs across. */
  val isUpright: ((Int) -> Boolean)? = null
)

/** The places a text is cut at to be drawn: at its gaps, and where its look or its direction changes. */
internal class AtomCuts(
  private val letters: Letters,
  private val spacing: Spacing,
  private val flowing: Flowing
) {
  private val text = letters.text
  private val levels by lazy { bidi() }
  private val cuts: BitSet by lazy { cuts() }

  /** The first cut after [index], the end of the text when there is none. */
  fun after(index: Int): Int = cuts.nextSetBit(index + 1).takeIf { it >= 0 } ?: text.length

  fun isUpright(index: Int): Boolean = flowing.isUpright?.invoke(text.codePointAt(index)) == true

  fun isRightToLeft(index: Int): Boolean = levelOf(index) % 2 == 1

  fun levelOf(index: Int): Int = levels?.getLevelAt(index) ?: 1.takeIf { flowing.isRightToLeft } ?: 0

  private fun bidi(): Bidi? {
    val isPlain = !flowing.isRightToLeft && !Bidi.requiresBidi(text.toCharArray(), 0, text.length)
    val isOneWay = isPlain || flowing.isOverridden || text.isEmpty()
    if (isOneWay) {
      return null
    }
    val direction = Bidi.DIRECTION_RIGHT_TO_LEFT.takeIf { flowing.isRightToLeft } ?: Bidi.DIRECTION_LEFT_TO_RIGHT
    return Bidi(text, direction)
  }

  private fun cuts(): BitSet {
    val places = BitSet()
    for (index in 1 until text.length) {
      places.set(index, isCut(index))
    }
    return places
  }

  private fun isCut(index: Int): Boolean {
    if (text[index].isLowSurrogate()) {
      return false
    }
    val isGap = text[index - 1] in GAPS || text[index] in GAPS
    val isOtherLook = letters.lookAt(index) !== letters.lookAt(index - 1) || letters.lookAt(index).picture != null
    // A letter that stands has a square of its own
    val isTurned = isUpright(index) || isUpright(text.offsetByCodePoints(index, -1))
    val isOtherWay = levelOf(index) != levelOf(index - 1)
    return isGap || isOtherLook || isTurned || isOtherWay || isSpacedApart(index)
  }

  private fun isSpacedApart(index: Int): Boolean {
    val isMeeting = Characters.isSpaced(text.codePointBefore(index)) != Characters.isSpaced(text.codePointAt(index))
    val isWide = WidePunctuation.isHalfEmpty(text[index]) || WidePunctuation.isHalfEmpty(text[index - 1])
    return (spacing.autospace != null && isMeeting) || (spacing.trim != null && isWide)
  }
}
