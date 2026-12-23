package com.avi12.intellijsvelte.ui.layout.lanes

import com.avi12.intellijsvelte.ui.layout.grid.cells.AxisRange
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan

/** What a child of a grid with lanes asks: the lanes it is on, or how many, and how long it is along them. */
internal class LaneItem(
  val range: AxisRange,
  val lengthOn: (TrackSpan) -> Int
)

/** Where a child went: its lanes, how far along them it starts, and how long it is. */
internal data class LanePlace(
  val lanes: TrackSpan,
  val start: Int,
  val length: Int
) {
  val end: Int
    get() = start + length
}

/** How children take lanes: [tolerance] is how much longer a lane may be and still count as no longer than another. */
internal class LaneRules(
  val laneCount: Int,
  val gap: Int,
  val tolerance: Double,
  val isDense: Boolean,
  /** How wide some lanes are together: a child only goes back into a hole as wide as where it would be. */
  val widthOf: (TrackSpan) -> Int
)

/** `display: grid-lanes`: each child goes to the lane that is filled least so far, the next in turn when several are. */
internal class LaneFlow(
  private val rules: LaneRules
) {
  private val filled = IntArray(rules.laneCount)
  private val placed = mutableListOf<LanePlace>()
  private var cursor = 0

  fun place(items: List<LaneItem>): List<LanePlace> {
    items.forEach(::place)
    return placed
  }

  private fun place(item: LaneItem) {
    val fixed = item.range.span
    val lanes = fixed ?: shortest(item.range.count.coerceAtMost(rules.laneCount))
    val length = item.lengthOn(lanes).coerceAtLeast(0)
    val hole = holeFor(lanes, length).takeIf { rules.isDense && fixed == null }
    val place = hole ?: LanePlace(lanes, startOn(lanes), length)
    placed += place
    cursor = lanes.end.takeIf { hole == null } ?: cursor
    for (lane in place.lanes.first until place.lanes.end) {
      filled[lane] = maxOf(filled[lane], place.end + rules.gap)
    }
  }

  private fun startOn(lanes: TrackSpan): Int = (lanes.first until lanes.end).maxOf { filled[it] }

  private fun spots(count: Int) = (0..rules.laneCount - count).map { TrackSpan(it, count) }

  private fun shortest(count: Int): TrackSpan {
    val spots = spots(count)
    val least = spots.minOf(::startOn)
    val equal = spots.filter { startOn(it) - least <= rules.tolerance }
    return equal.firstOrNull { it.first >= cursor } ?: equal.first()
  }

  // The highest place before the end of the lanes where nothing is in the way
  private fun holeFor(
    lanes: TrackSpan,
    length: Int
  ): LanePlace? {
    val width = rules.widthOf(lanes)
    val holes =
      spots(lanes.count).filter { rules.widthOf(it) == width }.mapNotNull { spot ->
        val inTheWay = placed.filter { it.lanes.overlaps(spot) }.sortedBy { it.start }
        val starts = listOf(0) + inTheWay.map { it.end + rules.gap }
        val start =
          starts.firstOrNull { at ->
            inTheWay.none {
              it.start < at + length + rules.gap &&
                it.end + rules.gap > at
            }
          }
        start?.takeIf { it < startOn(spot) }?.let { LanePlace(spot, it, length) }
      }
    return holes.minByOrNull { it.start }
  }
}
