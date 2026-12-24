package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.Justification
import com.avi12.intellijsvelte.ui.style.text.LineAlign
import com.avi12.intellijsvelte.ui.style.text.LineRules

private const val CENTER = 0.5

/** Where a line sits in its box, and which of its gaps grow when it is justified. */
internal class LineSpread(
  private val text: String,
  private val rules: LineRules,
  private val align: LineAlign,
  private val isRightToLeft: Boolean
) {
  /** The atoms after which a justified line may grow; none for a line that keeps its width. */
  fun growing(
    logical: List<Atom>,
    span: LineSpan,
    room: LineRoom
  ): Set<Int> {
    if (!isSpread(span, room)) {
      return emptySet()
    }
    return logical.indices.filter { isStretchable(logical, it) }.toSet()
  }

  /** Where a line of [width] pixels starts. */
  fun leftOf(
    room: LineRoom,
    width: Double
  ): Double {
    val own = rules.lastAlign.takeIf { room.isLast } ?: align
    val atStart = 1.0.takeIf { isRightToLeft } ?: 0.0
    val side =
      when (own) {
        LineAlign.LEFT -> 0.0
        LineAlign.RIGHT -> 1.0
        LineAlign.CENTER -> CENTER
        LineAlign.START, LineAlign.JUSTIFY -> atStart
        LineAlign.END -> 1.0 - atStart
      }
    val indent = room.indent.takeIf { !isRightToLeft } ?: 0.0
    return indent + (room.inner - width).coerceAtLeast(0.0) * side
  }

  private fun isSpread(
    span: LineSpan,
    room: LineRoom
  ): Boolean {
    val isEnding = span.isForced || room.isLast
    val isLastSpread = isEnding && rules.lastAlign == LineAlign.JUSTIFY
    val isInnerSpread = !isEnding && rules.isJustified
    return (isLastSpread || isInnerSpread) && rules.justification != Justification.NONE
  }

  // A space, or every letter of a script that has none
  private fun isStretchable(
    logical: List<Atom>,
    index: Int
  ): Boolean {
    val first = logical[index].start
    val isLast = index == logical.lastIndex
    val isIdeograph = rules.justification == null && Characters.isIdeograph(text.codePointAt(first))
    val isBetweenLetters = rules.justification == Justification.CHARACTERS || isIdeograph
    return text[first] == ' ' || (!isLast && isBetweenLetters)
  }
}
