package com.avi12.intellijsvelte.ui.layout.grid.cells

import com.avi12.intellijsvelte.ui.layout.grid.tracks.ExplicitAxis
import com.avi12.intellijsvelte.ui.style.grid.GridLine
import com.avi12.intellijsvelte.ui.style.grid.GridLines

/** Finds the lines of one axis a child names, by number, by name or by how many tracks it spans. */
internal class LineResolver(
  private val axis: ExplicitAxis
) {
  fun rangeOf(lines: GridLines): AxisRange {
    val start = lines.start
    val end = lines.end
    val startLine = lineOf(start, NamedAreas.START)
    val endLine = lineOf(end, NamedAreas.END)
    return when {
      startLine != null && endLine != null -> between(startLine, endLine)
      startLine != null -> between(startLine, spanFrom(startLine, end, 1))
      endLine != null -> between(endLine, spanFrom(endLine, start, -1))
      else -> AxisRange(null, (start.takeIf { it.isSpan } ?: end).number ?: 1)
    }
  }

  // Lines the wrong way round are swapped, and two on the same line leave one track
  private fun between(
    one: Int,
    other: Int
  ): AxisRange {
    val first = minOf(one, other)
    val count = (maxOf(one, other) - first).coerceAtLeast(1)
    return AxisRange(TrackSpan(first, count), count)
  }

  // The line a span ends at, going forwards or backwards from a known one
  private fun spanFrom(
    line: Int,
    span: GridLine,
    direction: Int
  ): Int {
    val steps = span.number ?: 1
    val name = span.name.takeIf { span.isSpan } ?: return line + direction * steps
    val passed =
      axis.names[name]
        .orEmpty()
        .filter { (it - line) * direction > 0 }
        .sortedBy { it * direction }
    val edge = maxOf(axis.count, line).takeIf { direction > 0 } ?: minOf(0, line)
    return passed.getOrNull(steps - 1) ?: (edge + direction * (steps - passed.size))
  }

  private fun lineOf(
    line: GridLine,
    side: String
  ): Int? {
    val isKnown = !line.isSpan && !line.isAutomatic
    return when {
      !isKnown -> null
      line.name != null -> namedLine(line.name, line.number, side)
      else -> numberedLine(line.number ?: 1)
    }
  }

  private fun numberedLine(number: Int): Int = (number - 1).takeIf { number > 0 } ?: (axis.count + number + 1)

  // `main` is the area's edge when there is one, then the first line of that name; past the last one of a name, every
  // line the grid adds has it
  private fun namedLine(
    name: String,
    number: Int?,
    side: String
  ): Int {
    val edge = axis.names[name + side]?.takeIf { number == null }?.first()
    val named = axis.names[name].orEmpty()
    val index = number ?: 1
    val counted =
      when {
        index > 0 -> named.getOrNull(index - 1) ?: (axis.count + index - named.size)
        else -> named.getOrNull(named.size + index) ?: (index + named.size)
      }
    return edge ?: counted
  }
}
