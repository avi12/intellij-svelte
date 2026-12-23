package com.avi12.intellijsvelte.ui.layout.grid.cells

import com.avi12.intellijsvelte.ui.layout.grid.tracks.ExplicitAxis
import com.avi12.intellijsvelte.ui.style.grid.GridSpotStyle

/** Where every child of a grid sits, in tracks counted from the first one used, listed or added. */
internal data class GridPlacement(
  val spots: List<GridSpot>,
  /** How many tracks the grid added before the listed ones. */
  val leadingColumns: Int,
  val leadingRows: Int,
  val columnCount: Int,
  val rowCount: Int
)

/** Places the children of a grid as CSS does: those with lines on them, the others into the free cells. */
internal class GridPlacer(
  private val columns: ExplicitAxis,
  private val rows: ExplicitAxis,
  private val isColumnFlow: Boolean,
  private val isDense: Boolean
) {
  fun place(children: List<GridSpotStyle>): GridPlacement {
    val spots = spotsOf(children)
    val leadingColumns = -minOf(0, spots.minOfOrNull { it.columns.first } ?: 0)
    val leadingRows = -minOf(0, spots.minOfOrNull { it.rows.first } ?: 0)
    return GridPlacement(
      spots.map { GridSpot(it.columns.movedBy(leadingColumns), it.rows.movedBy(leadingRows)) },
      leadingColumns,
      leadingRows,
      maxOf(columns.count, spots.maxOfOrNull { it.columns.end } ?: 0) + leadingColumns,
      maxOf(rows.count, spots.maxOfOrNull { it.rows.end } ?: 0) + leadingRows
    )
  }

  private fun TrackSpan.movedBy(count: Int) = copy(first = first + count)

  private fun spotsOf(children: List<GridSpotStyle>): List<GridSpot> {
    val columnLines = LineResolver(columns)
    val rowLines = LineResolver(rows)
    val ranges = children.map { columnLines.rangeOf(it.columns) to rowLines.rangeOf(it.rows) }
    if (isColumnFlow) {
      val asked = ranges.map { (column, row) -> AskedCells(minor = row, major = column) }
      return CellFiller(rows.count, isDense, asked).fill().map { GridSpot(it.major, it.minor) }
    }
    val asked = ranges.map { (column, row) -> AskedCells(minor = column, major = row) }
    return CellFiller(columns.count, isDense, asked).fill().map { GridSpot(it.minor, it.major) }
  }
}
