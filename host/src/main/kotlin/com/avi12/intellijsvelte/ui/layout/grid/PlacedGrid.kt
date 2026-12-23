package com.avi12.intellijsvelte.ui.layout.grid

import com.avi12.intellijsvelte.ui.style.grid.GridSpotStyle
import com.avi12.intellijsvelte.ui.style.grid.GridStyle
import com.avi12.intellijsvelte.ui.style.grid.Track

/** The tracks of one axis once every child has its cells, those the grid added among them. */
internal class PlacedAxis(
  private val axis: ExplicitAxis,
  count: Int,
  leading: Int,
  /** The tracks each child is in. */
  val spans: List<TrackSpan>
) {
  val tracks: List<Track> = List(count) { axis.track(it - leading) }

  /** The tracks of an `auto-fit` with nothing in them: they and their gap take no room. */
  val closed: Set<Int> =
    axis.closing
      .map { it + leading }
      .filterNot { track -> spans.any { track in it.first until it.end } }
      .toSet()
}

/** A grid with its children on it, before any track has a size. */
internal class PlacedGrid(
  val columns: PlacedAxis,
  val rows: PlacedAxis
) {
  companion object {
    fun of(
      grid: GridStyle,
      children: List<GridSpotStyle>,
      columnRoom: AxisRoom,
      rowRoom: AxisRoom
    ): PlacedGrid {
      val areas = NamedAreas(grid.areas)
      val columns = ExplicitAxis.of(grid.columns, grid.addedColumns, areas.columns, columnRoom)
      val rows = ExplicitAxis.of(grid.rows, grid.addedRows, areas.rows, rowRoom)
      val placement = GridPlacer(columns, rows, grid.isColumnFlow, grid.isDense).place(children)
      return PlacedGrid(
        PlacedAxis(columns, placement.columnCount, placement.leadingColumns, placement.spots.map { it.columns }),
        PlacedAxis(rows, placement.rowCount, placement.leadingRows, placement.spots.map { it.rows })
      )
    }
  }
}
