package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.flex.Distribution
import com.avi12.intellijsvelte.ui.layout.flex.FlowAxis
import com.avi12.intellijsvelte.ui.layout.flex.packingOf
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedGrid
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackItem
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackSizer

/** How wide the columns of a grid are. */
internal class ColumnSizes(
  private val grid: GridTracks
) {
  fun sized(
    placed: PlacedGrid,
    width: Int?
  ): AxisTracks {
    val room = grid.columnRoom(width)
    val axis = placed.columns
    val axisOfText = FlowAxis(isInline = true, isRightToLeft = grid.panel.box.isRightToLeft)
    val packing = packingOf(grid.panel.alignment.justifyContent, axisOfText, Distribution.STRETCH)
    val isStretched = packing.distribution == Distribution.STRETCH
    val sizes = TrackSizer(axis.tracks, room, axis.closed).sizes(asks(placed), isStretched)
    return AxisTracks.laidOut(sizes, room, axis.closed, packing)
  }

  fun asks(placed: PlacedGrid): List<TrackItem> =
    grid.items.indices.flatMap { index ->
      val span = placed.columns.spans[index]
      val margins = grid.marginsAcross(placed, index)
      val inside = grid.subgrids[index]?.takeIf { it.isOn(isColumns = true) }?.columnAsks(span, margins)
      inside?.takeIf { it.isNotEmpty() } ?: listOf(ask(index, span, margins.total))
    }

  private fun ask(
    index: Int,
    span: TrackSpan,
    margins: Int
  ): TrackItem {
    val box = ChildBox(grid.items[index], Room(), grid.measures)
    val limits = box.widthLimits()
    val set = box.setWidth()
    val least = (set?.let(limits::hold) ?: limits.least) + margins
    val most = limits.hold(set ?: box.naturalWidth()) + margins
    return TrackItem(span, least.toDouble(), least.toDouble(), most.toDouble())
  }
}
