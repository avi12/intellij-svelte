package com.avi12.intellijsvelte.ui.layout.grid.cells

/**
 * Where a child is to be: the tracks filled one after another are the `major` ones (the rows of a grid that fills row
 * by row), and each is gone along on the `minor` axis.
 */
internal class AskedCells(
  val minor: AxisRange,
  val major: AxisRange
)

internal class TakenCells(
  val minor: TrackSpan,
  val major: TrackSpan
) {
  fun overlaps(other: TakenCells) = minor.overlaps(other.minor) && major.overlaps(other.major)
}

/** Gives every child of a grid its cells: those with lines on them first, the others where there is room. */
internal class CellFiller(
  /** How many tracks the stylesheet lists along the minor axis. */
  private val listedCount: Int,
  private val isDense: Boolean,
  private val asked: List<AskedCells>
) {
  private val placed = arrayOfNulls<TakenCells>(asked.size)
  private val taken = mutableListOf<TakenCells>()

  fun fill(): List<TakenCells> {
    asked.forEachIndexed { index, child ->
      val minor = child.minor.span
      val major = child.major.span
      val isPlaced = minor != null && major != null
      if (isPlaced) {
        settle(index, TakenCells(minor, major))
      }
    }
    fillOwnTracks()
    fillFreeCells(minorTracks())
    return placed.filterNotNull()
  }

  private fun settle(
    index: Int,
    cells: TakenCells
  ) {
    placed[index] = cells
    taken += cells
  }

  private fun isFree(cells: TakenCells) = taken.none { it.overlaps(cells) }

  // A child with a row and no column goes after the ones already put into that row
  private fun fillOwnTracks() {
    val reached = HashMap<TrackSpan, Int>()
    asked.forEachIndexed { index, child ->
      val major = child.major.span?.takeIf { child.minor.span == null } ?: return@forEachIndexed
      val from = reached[major].takeIf { !isDense } ?: 0
      val cells =
        generateSequence(from) { it + 1 }.map { TakenCells(TrackSpan(it, child.minor.count), major) }.first(::isFree)
      settle(index, cells)
      reached[major] = cells.minor.end
    }
  }

  // As far as the listed tracks and the children placed so far go, and wide enough for every one that is left
  private fun minorTracks(): IntRange {
    val spans = taken.map { it.minor } + asked.mapNotNull { it.minor.span }
    val first = minOf(0, spans.minOfOrNull { it.first } ?: 0)
    val end = maxOf(listedCount, spans.maxOfOrNull { it.end } ?: 0, first + (asked.maxOfOrNull { it.minor.count } ?: 1))
    return first until end
  }

  private fun fillFreeCells(tracks: IntRange) {
    val firstMajor = minOf(0, taken.minOfOrNull { it.major.first } ?: 0)
    var cursor = tracks.first to firstMajor
    for (index in asked.indices.filter { placed[it] == null }) {
      val from = cursor.takeIf { !isDense } ?: (tracks.first to firstMajor)
      val cells = placesFrom(from, asked[index], tracks).first(::isFree)
      settle(index, cells)
      cursor = cells.minor.first to cells.major.first
    }
  }

  // Every place a child may take, in the order they are tried: along one track, then along the next
  private fun placesFrom(
    from: Pair<Int, Int>,
    child: AskedCells,
    tracks: IntRange
  ): Sequence<TakenCells> {
    val (minor, major) = from
    val fixed = child.minor.span
    val count = child.minor.count
    val starts = tracks.first..(tracks.last + 1 - count)
    val places =
      when {
        fixed != null -> {
          generateSequence(fixed.first to major + (1.takeIf { fixed.first < minor } ?: 0)) { (at, track) ->
            at to
              track + 1
          }
        }

        else -> {
          generateSequence(within(minor to major, starts)) { (at, track) -> within(at + 1 to track, starts) }
        }
      }
    return places.map { (at, track) -> TakenCells(TrackSpan(at, count), TrackSpan(track, child.major.count)) }
  }

  private fun within(
    place: Pair<Int, Int>,
    starts: IntRange
  ): Pair<Int, Int> = place.takeIf { it.first <= starts.last } ?: (starts.first to place.second + 1)
}
