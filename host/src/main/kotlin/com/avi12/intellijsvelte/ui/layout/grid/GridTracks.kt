package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.columnGapIn
import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.layout.grid.cells.PlacedGrid
import com.avi12.intellijsvelte.ui.layout.grid.subgrid.InheritedTracks
import com.avi12.intellijsvelte.ui.layout.grid.subgrid.Subgrid
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisRoom
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisTracks
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackItem
import com.avi12.intellijsvelte.ui.layout.rowGapIn
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.ui.scale.JBUIScale

/** The columns and the rows of a grid of these children, as large as they are in the room there is. */
internal class GridTracks(
  val panel: Style,
  val items: List<LayoutItem>,
  val measures: Measures,
  private val inherited: InheritedTracks = InheritedTracks()
) {
  private val pixel = JBUIScale.scale(1f).toDouble()
  private val columnSizes = ColumnSizes(this)
  private val rowSizes = RowSizes(this)
  val subgrids: List<Subgrid?> = items.map { Subgrid.of(it, measures) }

  fun place(room: Room): PlacedGrid {
    val spots = items.map { it.style.placement.gridSpot }
    val placed = PlacedGrid.of(panel.grid, spots, columnRoom(room.width), rowRoom(room.height), inherited)
    subgrids.forEachIndexed { index, subgrid -> subgrid?.settle(placed, index) }
    return placed
  }

  fun columnRoom(width: Int?) = AxisRoom(panel.columnGapIn(width).toDouble(), width?.toDouble(), pixel)

  fun rowRoom(height: Int?) = AxisRoom(panel.rowGapIn(height).toDouble(), height?.toDouble(), pixel)

  fun columns(
    placed: PlacedGrid,
    width: Int?
  ): AxisTracks {
    val tracks = inherited.columns?.tracks?.takeIf { width != null } ?: columnSizes.sized(placed, width)
    subgrids.forEachIndexed { index, subgrid ->
      subgrid?.adopt(tracks, placed.columns.spans[index], marginsAcross(placed, index), isColumns = true)
    }
    return tracks
  }

  fun marginsAcross(
    placed: PlacedGrid,
    index: Int
  ): AxisMargins =
    MarginTrim.of(panel.box.marginTrim, placed, index).across(ChildBox(items[index], Room(), measures).horizontal)

  /** What each child asks of the columns it is in, those of a subgrid for themselves. */
  fun columnAsks(placed: PlacedGrid): List<TrackItem> = columnSizes.asks(placed)

  /** The rows of a grid with these columns, in a height or as tall as their children ask when that is null. */
  fun rows(
    placed: PlacedGrid,
    columns: AxisTracks,
    height: Int?
  ): AxisTracks {
    val tracks =
      inherited.rows?.tracks?.takeIf { height != null } ?: rowSizes.sized(placed, rowAsks(placed, columns), height)
    val cells = cells(placed, columns, null)
    subgrids.forEachIndexed { index, subgrid ->
      subgrid?.adopt(tracks, placed.rows.spans[index], cells[index].vertical, isColumns = false)
    }
    return tracks
  }

  /** The rows as low as they can be. */
  fun leastRows(
    placed: PlacedGrid,
    columns: AxisTracks
  ): AxisTracks {
    val asks = rowAsks(placed, columns).map { it.copy(least = it.smallest, most = it.smallest) }
    return rowSizes.sized(placed, asks, null)
  }

  /** What each child asks of the rows it is in at the width its columns give it. */
  fun rowAsks(
    placed: PlacedGrid,
    columns: AxisTracks
  ): List<TrackItem> = rowSizes.asks(placed, cells(placed, columns, null))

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
}
