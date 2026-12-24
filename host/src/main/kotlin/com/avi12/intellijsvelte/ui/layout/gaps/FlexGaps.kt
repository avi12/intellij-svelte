package com.avi12.intellijsvelte.ui.layout.gaps

import com.avi12.intellijsvelte.ui.layout.flex.FlexLine
import com.avi12.intellijsvelte.ui.layout.flex.FlexPlaces
import com.avi12.intellijsvelte.ui.layout.grid.Stretch

/** The gaps of a flex panel: between the children of each line, and between the lines, which run the whole [length]. */
internal class FlexGaps(
  private val places: FlexPlaces,
  private val isRow: Boolean,
  private val length: Int
) {
  fun all(): Gaps {
    val inside = places.lines.flatMap(::insideOf)
    val between = places.lines.zipWithNext().mapIndexed { index, (line, next) -> between(index, line, next) }
    return Gaps(GapKind.FLEX, inside + between)
  }

  private fun insideOf(line: FlexLine): List<Gap> {
    val boxes = places.boxes.slice(line.items)
    return boxes.zipWithNext().mapIndexed { index, (box, next) ->
      val across = spaceBetween(Stretch(box.main, box.mainSize), Stretch(next.main, next.mainSize))
      Gap(isRow, index, boxes.lastIndex, across, listOf(GapSegment(Stretch(line.cross, line.thickness))))
    }
  }

  // Broken where a gap of the line on either side ends at it
  private fun between(
    index: Int,
    line: FlexLine,
    next: FlexLine
  ): Gap {
    val across = spaceBetween(Stretch(line.cross, line.thickness), Stretch(next.cross, next.thickness))
    val met = (insideOf(line) + insideOf(next)).map { it.across }.sortedBy { it.start }.fold(emptyList(), ::joined)
    val starts = listOf(0) + met.map { it.start + it.length }
    val ends = met.map { it.start } + length
    return Gap(
      !isRow,
      index,
      places.lines.lastIndex,
      across,
      segments = starts.zip(ends) { start, end -> GapSegment(Stretch(start, (end - start).coerceAtLeast(0))) },
      junctions = met.map(::GapJunction)
    )
  }

  // Gaps of the two lines that overlap are one crossing
  private fun joined(
    found: List<Stretch>,
    next: Stretch
  ): List<Stretch> {
    val last = found.lastOrNull()
    val overlap = last?.takeIf { next.start <= it.start + it.length } ?: return found + next
    val end = maxOf(overlap.start + overlap.length, next.start + next.length)
    return found.dropLast(1) + Stretch(overlap.start, end - overlap.start)
  }

  private fun spaceBetween(
    one: Stretch,
    other: Stretch
  ): Stretch {
    val (first, second) = listOf(one, other).sortedBy { it.start }
    val start = first.start + first.length
    return Stretch(start, (second.start - start).coerceAtLeast(0))
  }
}
