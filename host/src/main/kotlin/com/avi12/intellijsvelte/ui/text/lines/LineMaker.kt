package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.LineRules

// What adding the widths of parts may differ from the width of the whole
private const val ROUNDING = 0.01

/** One line: the letters in it, and how it ends. */
internal data class LineSpan(
  val start: Int,
  val end: Int,
  val isForced: Boolean = false,
  val isHyphenated: Boolean = false
)

/** How far a line is moved in from the side it starts at. */
internal fun interface LineIndent {
  fun of(
    index: Int,
    isAfterBreak: Boolean
  ): Double
}

/** Fills lines with a text, as wide as they may be. */
internal class LineMaker(
  private val text: String,
  private val breaks: LineBreaks,
  private val atoms: Atoms,
  private val rules: LineRules,
  private val indent: LineIndent
) {
  private val places = breaks.find()
  private val hyphenWidth by lazy { hyphenWidth() }

  /** The lines at [width], null for as wide as the text is; each paragraph is a line then. */
  fun lines(width: Double?): List<LineSpan> {
    val room = width.takeIf { rules.isWrapping } ?: return fill(null)
    return EvenLines(text, ::fill) { widthOf(it.start, it.end) }.of(fill(room), room, rules.wrapStyle)
  }

  fun indentOf(
    index: Int,
    isAfterBreak: Boolean
  ): Double = indent.of(index, isAfterBreak)

  /** The width of the widest stretch no line can break. */
  fun narrowest(): Double {
    val isNarrowable = !rules.isWrapping || breaks.isBreakingAnywhere
    if (isNarrowable) {
      return 0.0
    }
    val starts = listOf(0) + places.map { it.at }
    return places.indices.maxOfOrNull { widthOf(starts[it], places[it].at) } ?: 0.0
  }

  /** How wide a line is without the spaces that hang past its end. */
  fun widthOf(
    start: Int,
    end: Int
  ): Double = atoms.widthOf(start, visibleEnd(start, end), 0.0)

  fun visibleEnd(
    start: Int,
    end: Int
  ): Int {
    val isKept = rules.space.collapse?.isBreaking == true
    val hanging = "\n".takeIf { isKept } ?: " \n"
    return start + text.substring(start, end).trimEnd { it in hanging }.length
  }

  /** The line that starts at [start], after [hyphens] lines that end in one. */
  fun lineFrom(
    start: Int,
    room: Double?,
    hyphens: Int
  ): LineSpan = next(start, room, rules.hyphenation.mostLines?.let { hyphens < it } ?: true)

  private fun fill(width: Double?): List<LineSpan> {
    val lines = ArrayList<LineSpan>()
    var start = 0
    var hyphens = 0
    var isLeft = text.isNotEmpty()
    while (isLeft) {
      val isAfterBreak = lines.lastOrNull()?.isForced == true
      val room = width?.let { it - indent.of(lines.size, isAfterBreak) }
      val line = lineFrom(start, room, hyphens)
      hyphens = (hyphens + 1).takeIf { line.isHyphenated } ?: 0
      lines.add(line)
      start = line.end
      isLeft = start < text.length
    }
    return lines.ifEmpty { listOf(LineSpan(0, 0, isForced = true)) }
  }

  // The line that starts at [start]: up to the last place that still fits, or the first when none does
  private fun next(
    start: Int,
    room: Double?,
    canHyphenate: Boolean
  ): LineSpan {
    var last: LineBreak? = null
    for (place in places.filter { it.at > start && (canHyphenate || !it.isHyphen) }) {
      val hyphen = hyphenWidth.takeIf { place.isHyphen } ?: 0.0
      val isFitting = room == null || widthOf(start, place.at) + hyphen <= room + ROUNDING
      if (!isFitting) {
        return last?.let { LineSpan(start, it.at, it.isForced, it.isHyphen) } ?: cut(start, place, room)
      }
      if (place.isForced) {
        return LineSpan(start, place.at, isForced = true)
      }
      last = place
    }
    return LineSpan(start, text.length, isForced = true)
  }

  // A word longer than the line: cut where it must be, or left to run past the end
  private fun cut(
    start: Int,
    place: LineBreak,
    room: Double
  ): LineSpan {
    if (!breaks.isBreakingAnywhere) {
      return LineSpan(start, place.at, place.isForced, place.isHyphen)
    }
    val ends =
      generateSequence(breaks.clusterAfter(start)) {
        breaks.clusterAfter(it).takeIf { next ->
          next <= place.at
        }
      }
    // One letter stands on every line, however narrow
    val end = ends.takeWhile { widthOf(start, it) <= room }.lastOrNull() ?: breaks.clusterAfter(start)
    return LineSpan(start, end, isForced = end == place.at && place.isForced)
  }

  private fun hyphenWidth(): Double {
    val look = atoms.of(0, 1).firstOrNull()?.look ?: return 0.0
    return atoms.layoutOf(rules.hyphenation.mark, look, isRightToLeft = false).advance.toDouble()
  }
}
