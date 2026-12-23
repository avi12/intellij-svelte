package com.avi12.intellijsvelte.ui.layout.grid.cells

import com.avi12.intellijsvelte.ui.layout.grid.subgrid.InheritedTracks
import com.avi12.intellijsvelte.ui.layout.grid.tracks.AxisRoom
import com.avi12.intellijsvelte.ui.layout.grid.tracks.ExplicitAxis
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
  /** The lines that have a name, counted from the first track used. */
  val lines: Map<String, List<Int>> = axis.names.mapValues { (_, lines) -> lines.map { it + leading } }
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
      rowRoom: AxisRoom,
      inherited: InheritedTracks = InheritedTracks()
    ): PlacedGrid {
      val areas = NamedAreas(grid.areas)
      val columns =
        inherited.columns?.let { ExplicitAxis.inherited(it, grid.columns, areas.columns) }
          ?: ExplicitAxis.of(grid.columns, grid.addedColumns, areas.columns, columnRoom)
      val rows =
        inherited.rows?.let { ExplicitAxis.inherited(it, grid.rows, areas.rows) }
          ?: ExplicitAxis.of(grid.rows, grid.addedRows, areas.rows, rowRoom)
      val placement = GridPlacer(columns, rows, grid.isColumnFlow, grid.isDense).place(children).within(inherited)
      return PlacedGrid(
        PlacedAxis(columns, placement.columnCount, placement.leadingColumns, placement.spots.map { it.columns }),
        PlacedAxis(rows, placement.rowCount, placement.leadingRows, placement.spots.map { it.rows })
      )
    }
  }
}

/** A subgrid adds no tracks of its own: a child past the last one it has is in that. */
private fun GridPlacement.within(inherited: InheritedTracks): GridPlacement {
  fun held(
    span: TrackSpan,
    count: Int?
  ): TrackSpan {
    val most = count ?: return span
    val first = span.first.coerceIn(0, most - 1)
    return TrackSpan(first, span.count.coerceIn(1, most - first))
  }
  val columns = inherited.columns?.count
  val rows = inherited.rows?.count
  return copy(
    spots = spots.map { GridSpot(held(it.columns, columns), held(it.rows, rows)) },
    columnCount = columns ?: columnCount,
    rowCount = rows ?: rowCount
  )
}
