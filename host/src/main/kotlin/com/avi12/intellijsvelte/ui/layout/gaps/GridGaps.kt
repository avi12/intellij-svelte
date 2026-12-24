package com.avi12.intellijsvelte.ui.layout.gaps

import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedAxis
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedGrid
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks

/** The gaps of a grid: one between each two columns and one between each two rows, crossing each other. */
internal class GridGaps(
  private val placed: PlacedGrid,
  private val columns: AxisTracks,
  private val rows: AxisTracks
) {
  /** One axis of the grid: the tracks that are open, and the ones each child is in. */
  private class Lane(
    val axis: PlacedAxis,
    val tracks: AxisTracks
  ) {
    val open = axis.tracks.indices.filterNot { it in axis.closed }

    fun between(index: Int): Stretch {
      val end = tracks.ends[open[index]]
      return Stretch(end, tracks.starts[open[index + 1]] - end)
    }

    fun stretch(index: Int): Stretch = tracks.stretch(TrackSpan(open[index]))
  }

  fun all(): Gaps {
    val across = Lane(placed.columns, columns)
    val down = Lane(placed.rows, rows)
    return Gaps(GapKind.GRID, gapsOf(across, down, true) + gapsOf(down, across, false))
  }

  private fun gapsOf(
    own: Lane,
    other: Lane,
    isBetweenColumns: Boolean
  ): List<Gap> {
    val count = own.open.lastIndex.coerceAtLeast(0)
    return List(count) { index ->
      Gap(
        isBetweenColumns,
        index,
        count,
        own.between(index),
        segments = other.open.indices.map { segment(own, other, index, it) },
        junctions = List(other.open.lastIndex.coerceAtLeast(0)) { junction(own, other, index, it) }
      )
    }
  }

  private fun childrenAt(
    own: Lane,
    other: Lane,
    ownTrack: Int,
    otherTracks: List<Int>
  ): List<Int> =
    own.axis.spans.indices.filter { child ->
      ownTrack in own.axis.spans[child] && otherTracks.all { it in other.axis.spans[child] }
    }

  private operator fun TrackSpan.contains(track: Int) = track in first until end

  private fun segment(
    own: Lane,
    other: Lane,
    index: Int,
    along: Int
  ): GapSegment {
    val track = listOf(other.open[along])
    val before = childrenAt(own, other, own.open[index], track)
    val after = childrenAt(own, other, own.open[index + 1], track)
    return GapSegment(other.stretch(along), before.any { it in after }, before.isNotEmpty(), after.isNotEmpty())
  }

  private fun junction(
    own: Lane,
    other: Lane,
    index: Int,
    along: Int
  ): GapJunction {
    val tracks = listOf(other.open[along], other.open[along + 1])
    val before = childrenAt(own, other, own.open[index], tracks)
    val after = childrenAt(own, other, own.open[index + 1], tracks)
    return GapJunction(
      other.between(along),
      isCovered = before.any { it in after },
      isFlanked = before.isNotEmpty() && after.isNotEmpty(),
      crossing = along,
      crossingCount = other.open.lastIndex
    )
  }
}
