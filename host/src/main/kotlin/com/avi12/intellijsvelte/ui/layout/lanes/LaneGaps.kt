package com.avi12.intellijsvelte.ui.layout.lanes

import com.avi12.intellijsvelte.ui.layout.gaps.Gap
import com.avi12.intellijsvelte.ui.layout.gaps.GapJunction
import com.avi12.intellijsvelte.ui.layout.gaps.GapKind
import com.avi12.intellijsvelte.ui.layout.gaps.GapSegment
import com.avi12.intellijsvelte.ui.layout.gaps.Gaps
import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks

/**
 * The gaps of a grid with lanes: one between each two lanes, which runs all the way down, and in each lane one before
 * every child but the first, [distance] long.
 */
internal class LaneGaps(
  private val lanes: AxisTracks,
  private val places: List<LanePlace>,
  private val distance: Int,
  private val isInColumns: Boolean
) {
  private val length = places.maxOfOrNull { it.end } ?: 0
  private val count = lanes.starts.size

  fun all(): Gaps =
    Gaps(GapKind.GRID, List((count - 1).coerceAtLeast(0), ::between) + (0 until count).flatMap(::inside))

  private fun placesOn(lane: Int) = places.filter { lane in it.lanes.first until it.lanes.end }

  private fun before(lane: Int): List<Stretch> =
    placesOn(lane).filter { it.start > 0 }.map { Stretch(it.start - distance, distance) }.sortedBy { it.start }

  private fun inside(lane: Int): List<Gap> {
    val gaps = before(lane)
    val along = Stretch(lanes.starts[lane], lanes.ends[lane] - lanes.starts[lane])
    return gaps.mapIndexed { index, across -> Gap(!isInColumns, index, gaps.size, across, listOf(GapSegment(along))) }
  }

  // Met by the gaps in the lanes on both sides, and covered by a child on both of them, which keeps its distance too
  private fun between(index: Int): Gap {
    val across = Stretch(lanes.ends[index], lanes.starts[index + 1] - lanes.ends[index])
    val covering = placesOn(index).filter { index + 1 < it.lanes.end }
    val after = covering.filter { it.end + distance < length }.map { Stretch(it.end, distance) }
    val met = (before(index) + before(index + 1) + after).sortedBy { it.start }.fold(emptyList(), ::joined)
    val starts = listOf(0) + met.map { it.end }
    val ends = met.map { it.start } + length
    return Gap(
      isInColumns,
      index,
      count - 1,
      across,
      segments = starts.zip(ends) { start, end -> segment(index, Stretch(start, (end - start).coerceAtLeast(0))) },
      junctions = met.mapIndexed { crossing, along -> GapJunction(along, false, false, crossing, met.size) }
    )
  }

  private fun segment(
    index: Int,
    along: Stretch
  ): GapSegment {
    val before = placesOn(index).filter { it.start < along.end && it.end > along.start }
    val after = placesOn(index + 1).filter { it.start < along.end && it.end > along.start }
    return GapSegment(along, before.any { it in after }, before.isNotEmpty(), after.isNotEmpty())
  }

  // Gaps on the two sides that overlap are one crossing
  private fun joined(
    found: List<Stretch>,
    next: Stretch
  ): List<Stretch> {
    val overlap = found.lastOrNull()?.takeIf { next.start <= it.end } ?: return found + next
    return found.dropLast(1) + Stretch(overlap.start, maxOf(overlap.end, next.end) - overlap.start)
  }

  private val Stretch.end: Int
    get() = start + length
}
