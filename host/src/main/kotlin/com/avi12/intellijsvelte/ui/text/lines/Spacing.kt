package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.Autospace

private const val TAB_SPACES = 8.0
private const val AUTOSPACE = 0.125
private const val WIDE_TRIM = 0.5

/** How wide the gaps of a text are, in pixels. */
internal data class Spacing(
  val word: Double = 0.0,
  /** The width of a tab stop, null for so many spaces. */
  val tab: Double? = null,
  val tabSpaces: Double = TAB_SPACES,
  val autospace: Autospace? = null,
  /** `text-spacing-trim`, null to leave full-width punctuation as the font has it. */
  val trim: String? = null
)

/** The side of the square an East Asian letter fills. */
internal val Atom.square: Double
  get() = look.font.size2D.toDouble()

/** The room between atoms: a gap where scripts meet, and less where full-width punctuation is half empty. */
internal class AtomGaps(
  private val text: String,
  private val spacing: Spacing
) {
  fun between(
    before: Atom,
    after: Atom
  ): Double = autospace(before, after) - trimBetween(before, after)

  fun trimAtStart(atom: Atom): Double {
    val isTrimmed = spacing.trim == "trim-start" && WidePunctuation.isOpening(text[atom.start])
    return (WIDE_TRIM * atom.square).takeIf { isTrimmed } ?: 0.0
  }

  private fun autospace(
    before: Atom,
    after: Atom
  ): Double {
    val rules = spacing.autospace ?: return 0.0
    val left = text.codePointBefore(before.end)
    val right = text.codePointAt(after.start)
    val isMeeting = Characters.isSpaced(left) != Characters.isSpaced(right)
    val other = right.takeIf { Characters.isSpaced(left) } ?: left
    val isLetterGap = rules.hasLetters && Character.isLetter(other)
    val isDigitGap = rules.hasDigits && Character.isDigit(other)
    val isGapped = isMeeting && (isLetterGap || isDigitGap)
    return (AUTOSPACE * before.square).takeIf { isGapped } ?: 0.0
  }

  // Two brackets beside each other share the empty half between them
  private fun trimBetween(
    before: Atom,
    after: Atom
  ): Double {
    val isTrimmed = spacing.trim != null && spacing.trim != "space-all"
    val left = text[before.end - 1]
    val right = text[after.start]
    val isAfterOpening = WidePunctuation.isOpening(left) && WidePunctuation.isOpening(right)
    val isAfterClosing = WidePunctuation.isClosing(left) && WidePunctuation.isHalfEmpty(right)
    val isShared = isTrimmed && (isAfterOpening || isAfterClosing)
    return (WIDE_TRIM * before.square).takeIf { isShared } ?: 0.0
  }
}
