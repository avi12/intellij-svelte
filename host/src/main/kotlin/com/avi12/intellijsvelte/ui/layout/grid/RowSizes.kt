package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.flex.Distribution
import com.avi12.intellijsvelte.ui.layout.flex.FlowAxis
import com.avi12.intellijsvelte.ui.layout.flex.packingOf
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedAxis
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedGrid
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackItem
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackSizer
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.grid.Breadth
import com.avi12.intellijsvelte.ui.style.grid.Track
import com.avi12.intellijsvelte.ui.style.isHeightOpen

/** How tall the rows of a grid are, its columns being sized. */
internal class RowSizes(
  private val grid: GridTracks
) {
  // A panel is often as tall as the tool window it fills, which no page is: rows nobody sized stay together at the top
  // unless `align-content` or a child with `flex-grow` asks for the rest
  private val isFilled =
    grid.panel.alignment.alignContent.keyword == AlignKeyword.STRETCH ||
      !grid.panel.grid.rows.isEmpty ||
      !grid.panel.isHeightOpen

  fun sized(
    placed: PlacedGrid,
    asks: List<TrackItem>,
    height: Int?
  ): AxisTracks {
    val room = grid.rowRoom(height)
    val axis = placed.rows
    val packing = packingOf(grid.panel.alignment.alignContent, FlowAxis(isInline = false), Distribution.STRETCH)
    val isStretched = packing.distribution == Distribution.STRETCH && isFilled
    val sizes = TrackSizer(growing(axis), room, axis.closed).sizes(asks, isStretched)
    return AxisTracks.laidOut(sizes, room, axis.closed, packing)
  }

  private fun growing(rows: PlacedAxis): List<Track> {
    val grown =
      grid.items.indices
        .filter { grid.items[it].style.grow > 0 }
        .map { rows.spans[it] }
    return rows.tracks.mapIndexed { index, track ->
      val isGrown = track == Track() && grown.any { index in it.first until it.end }
      Track(Breadth.Automatic, Breadth.Flexible(1.0)).takeIf { isGrown } ?: track
    }
  }

  /** What the children ask of the rows they are in, those of a subgrid for themselves. */
  fun asks(
    placed: PlacedGrid,
    cells: List<GridCell>
  ): List<TrackItem> {
    val shifts = baselineShifts(cells)
    return cells.flatMapIndexed { index, cell ->
      val span = placed.rows.spans[index]
      val width = cell.across().length
      val subgrid = grid.subgrids[index]?.takeIf { it.isOn(isColumns = false) }
      val inside = subgrid?.rowAsks(span, cell.vertical, width)
      inside?.takeIf { it.isNotEmpty() } ?: listOf(ask(cell, span, width, shifts[index]))
    }
  }

  private fun ask(
    cell: GridCell,
    span: TrackSpan,
    width: Int,
    shift: Int
  ): TrackItem {
    val margins = cell.vertical.total + shift
    val limits = cell.box.heightLimits(width)
    val wanted = (limits.hold(cell.box.setHeight(width) ?: cell.box.naturalHeight(width)) + margins).toDouble()
    return TrackItem(span, minOf((limits.least + margins).toDouble(), wanted), wanted, wanted)
  }
}
