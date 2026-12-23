package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.columnGapIn
import com.avi12.intellijsvelte.ui.layout.flex.Distribution
import com.avi12.intellijsvelte.ui.layout.flex.FlowAxis
import com.avi12.intellijsvelte.ui.layout.flex.packingOf
import com.avi12.intellijsvelte.ui.layout.rowGapIn
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.grid.Breadth
import com.avi12.intellijsvelte.ui.style.grid.Track
import com.avi12.intellijsvelte.ui.style.isHeightOpen
import com.intellij.ui.scale.JBUIScale

/** The columns and the rows of a grid of these children, as large as they are in the room there is. */
internal class GridTracks(
  private val panel: Style,
  private val items: List<LayoutItem>,
  private val measures: Measures
) {
  private val pixel = JBUIScale.scale(1f).toDouble()

  fun place(room: Room): PlacedGrid =
    PlacedGrid.of(panel.grid, items.map { it.style.placement.gridSpot }, columnRoom(room.width), rowRoom(room.height))

  private fun columnRoom(width: Int?) = AxisRoom(panel.columnGapIn(width).toDouble(), width?.toDouble(), pixel)

  private fun rowRoom(height: Int?) = AxisRoom(panel.rowGapIn(height).toDouble(), height?.toDouble(), pixel)

  fun columns(
    placed: PlacedGrid,
    width: Int?
  ): AxisTracks {
    val room = columnRoom(width)
    val axis = placed.columns
    val asked =
      items.mapIndexed { index, item ->
        val box = ChildBox(item, Room(), measures)
        val margins = MarginTrim.of(panel.box.marginTrim, placed, index).across(box.horizontal).total
        val limits = box.widthLimits()
        val set = box.setWidth()
        val least = (set?.let(limits::hold) ?: limits.least) + margins
        val most = limits.hold(set ?: box.naturalWidth()) + margins
        TrackItem(axis.spans[index], least.toDouble(), least.toDouble(), most.toDouble())
      }
    val axisOfText = FlowAxis(isInline = true, isRightToLeft = panel.box.isRightToLeft)
    val packing = packingOf(panel.alignment.justifyContent, axisOfText, Distribution.STRETCH)
    val isStretched = packing.distribution == Distribution.STRETCH
    val sizes = TrackSizer(axis.tracks, room, axis.closed).sizes(asked, isStretched)
    return AxisTracks.laidOut(sizes, room, axis.closed, packing)
  }

  /** The rows of a grid with these columns, in a height or as tall as their children ask when that is null. */
  fun rows(
    placed: PlacedGrid,
    columns: AxisTracks,
    height: Int?
  ): AxisTracks =
    rowsOf(placed, columns, height) { cell, width ->
      cell.box.heightLimits(width).hold(cell.box.setHeight(width) ?: cell.box.naturalHeight(width))
    }

  /** The rows as low as they can be. */
  fun leastRows(
    placed: PlacedGrid,
    columns: AxisTracks
  ): AxisTracks = rowsOf(placed, columns, null) { cell, width -> cell.box.heightLimits(width).least }

  private fun rowsOf(
    placed: PlacedGrid,
    columns: AxisTracks,
    height: Int?,
    heightOf: (GridCell, Int) -> Int
  ): AxisTracks {
    val room = rowRoom(height)
    val axis = placed.rows
    val cells = cells(placed, columns, null)
    val shifts = baselineShifts(cells)
    val asked =
      cells.mapIndexed { index, cell ->
        val margins = cell.vertical.total + shifts[index]
        val width = cell.across().length
        val wanted = (heightOf(cell, width) + margins).toDouble()
        val least = (cell.box.heightLimits(width).least + margins).toDouble()
        TrackItem(axis.spans[index], minOf(least, wanted), wanted, wanted)
      }
    val packing = packingOf(panel.alignment.alignContent, FlowAxis(isInline = false), Distribution.STRETCH)
    val isStretched = packing.distribution == Distribution.STRETCH && isFilled
    val sizes = TrackSizer(growing(axis), room, axis.closed).sizes(asked, isStretched)
    return AxisTracks.laidOut(sizes, room, axis.closed, packing)
  }

  /** Each child in its columns, and in its rows once these have a size. */
  fun cells(
    placed: PlacedGrid,
    columns: AxisTracks,
    rows: AxisTracks?
  ): List<GridCell> =
    items.mapIndexed { index, item ->
      val row = placed.rows.spans[index]
      val room = CellRoom(columns.stretch(placed.columns.spans[index]), rows?.stretch(row), row)
      GridCell(panel, item, room, MarginTrim.of(panel.box.marginTrim, placed, index), measures)
    }

  // A panel is often as tall as the tool window it fills, which no page is: rows nobody sized stay together at the top
  // unless `align-content` or a child with `flex-grow` asks for the rest
  private val isFilled =
    panel.alignment.alignContent.keyword == AlignKeyword.STRETCH || !panel.grid.rows.isEmpty || !panel.isHeightOpen

  private fun growing(rows: PlacedAxis): List<Track> {
    val grown = items.indices.filter { items[it].style.grow > 0 }.map { rows.spans[it] }
    return rows.tracks.mapIndexed { index, track ->
      val isGrown = track == Track() && grown.any { index in it.first until it.end }
      Track(Breadth.Automatic, Breadth.Flexible(1.0)).takeIf { isGrown } ?: track
    }
  }
}
