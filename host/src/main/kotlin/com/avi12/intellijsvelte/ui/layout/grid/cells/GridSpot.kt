package com.avi12.intellijsvelte.ui.layout.grid.cells

/** Some tracks of one axis: the first, counted from the first track, and how many. */
internal data class TrackSpan(
  val first: Int,
  val count: Int = 1
) {
  val end: Int
    get() = first + count

  fun overlaps(other: TrackSpan) = first < other.end && other.first < end
}

/** The cells of one child. */
internal data class GridSpot(
  val columns: TrackSpan,
  val rows: TrackSpan
)

/** Where a child is to be on one axis: on known tracks, or anywhere with room for [count] of them. */
internal class AxisRange(
  val span: TrackSpan?,
  val count: Int
)
