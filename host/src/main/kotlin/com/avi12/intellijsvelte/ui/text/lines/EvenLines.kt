package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.WrapStyle

private const val SEARCH_STEPS = 12
private const val NARROWEST_PRETTY = 0.75
private const val PRETTY_STEPS = 8
private val EVENED = 2..10

/** What `text-wrap-style` makes of lines that are filled one after the other: lines of a narrower width. */
internal class EvenLines(
  private val text: String,
  private val fill: (Double) -> List<LineSpan>,
  private val widthOf: (LineSpan) -> Double
) {
  fun of(
    filled: List<LineSpan>,
    width: Double,
    style: WrapStyle?
  ): List<LineSpan> {
    val isEvened = filled.size in EVENED
    return when (style.takeIf { isEvened }) {
      WrapStyle.BALANCE -> balanced(filled, width)
      WrapStyle.PRETTY -> pretty(filled, width)
      else -> filled
    }
  }

  // The narrowest width that takes no more lines makes them even
  private fun balanced(
    filled: List<LineSpan>,
    width: Double
  ): List<LineSpan> {
    var narrow = 0.0
    var wide = width
    var best = filled
    repeat(SEARCH_STEPS) {
      val middle = (narrow + wide) / 2
      val tried = fill(middle)
      val isAsShort = tried.size <= filled.size && tried.all { line -> widthOf(line) <= width }
      if (isAsShort) {
        best = tried
        wide = middle
      } else {
        narrow = middle
      }
    }
    return best
  }

  // A last line of one word takes another from the line before
  private fun pretty(
    filled: List<LineSpan>,
    width: Double
  ): List<LineSpan> {
    if (!isOrphaned(filled)) {
      return filled
    }
    val narrower = (1..PRETTY_STEPS).map { width * (1 - (1 - NARROWEST_PRETTY) * it / PRETTY_STEPS) }
    return narrower.map(fill).firstOrNull { it.size == filled.size && !isOrphaned(it) } ?: filled
  }

  private fun isOrphaned(lines: List<LineSpan>): Boolean {
    val last = lines.last()
    return ' ' !in text.substring(last.start, last.end).trim()
  }
}
