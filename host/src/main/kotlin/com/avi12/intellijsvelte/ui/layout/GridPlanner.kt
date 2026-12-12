package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.style.Alignment
import com.avi12.intellijsvelte.ui.style.Style

/** The cells an area covers: its first column and row and how many it spans. */
private data class Area(
  val column: Int,
  val row: Int,
  val columns: Int,
  val rows: Int
)

/**
 * Places a grid's children: a child whose `grid-area` names an area of `grid-template-areas` covers it, the others
 * fill the free cells row by row. `grid-template-columns` and `grid-template-rows` share the spare space; with no rows
 * given, a growing child's row or else the last row takes the spare height.
 */
internal object GridPlanner {
  fun cells(
    panel: Style,
    children: List<Style>
  ): List<Cell> {
    val areas = place(panel, children)
    val hasGrowing = children.any { it.grow > 0 }
    val lastRow = areas.maxOfOrNull { it.row + it.rows - 1 } ?: 0
    return children.mapIndexed { index, child ->
      val area = areas[index]
      val rows = area.row until area.row + area.rows
      val isTall = child.grow > 0 || (!hasGrowing && lastRow in rows)
      val rowWeight =
        if (panel.rowWeights.isEmpty()) {
          1.0.takeIf { isTall } ?: 0.0
        } else {
          rows.sumOf { panel.rowWeights.getOrElse(it) { 0.0 } }
        }
      Cell(
        column = area.column,
        row = area.row,
        weightX = (area.column until area.column + area.columns).sumOf { panel.columnWeights.getOrElse(it) { 1.0 } },
        weightY = rowWeight,
        fill = CellFill.BOTH.takeIf { child.grow > 0 || area.rows > 1 } ?: CellFill.HORIZONTAL,
        anchor = CellAnchor(Alignment.START, Alignment.START),
        insets =
          child.margin.copy(
            top = child.margin.top + (panel.rowGap.takeIf { area.row > 0 } ?: 0),
            left = child.margin.left + (panel.columnGap.takeIf { area.column > 0 } ?: 0)
          ),
        style = child,
        columnSpan = area.columns,
        rowSpan = area.rows
      )
    }
  }

  private fun place(
    panel: Style,
    children: List<Style>
  ): List<Area> {
    val named = areasOf(panel.gridAreas)
    val columns = maxOf(panel.columnWeights.size, panel.gridAreas.firstOrNull()?.size ?: 0)
    val taken = HashSet<Pair<Int, Int>>()
    val placed = arrayOfNulls<Area>(children.size)
    children.forEachIndexed { index, child ->
      val area = child.placement.gridArea?.let { named[it] } ?: return@forEachIndexed
      placed[index] = area
      taken += area.covered()
    }
    var next = 0
    children.indices.filter { placed[it] == null }.forEach { index ->
      while (next.toCell(columns) in taken) {
        next++
      }
      placed[index] = Area(next % columns, next / columns, 1, 1)
      taken += next.toCell(columns)
    }
    return placed.filterNotNull()
  }

  // Each name covers the rectangle from its first cell to its last
  private fun areasOf(rows: List<List<String>>): Map<String, Area> {
    val cells = rows.flatMapIndexed { row, names -> names.mapIndexed { column, name -> name to (column to row) } }
    return cells
      .filter { (name) -> name.any { it != '.' } }
      .groupBy({ it.first }, { it.second })
      .mapValues { (_, spots) ->
        val firstColumn = spots.minOf { it.first }
        val firstRow = spots.minOf { it.second }
        Area(
          firstColumn,
          firstRow,
          spots.maxOf { it.first } - firstColumn + 1,
          spots.maxOf { it.second } - firstRow + 1
        )
      }
  }

  private fun Area.covered() =
    (row until row + rows).flatMap { cellRow -> (column until column + columns).map { it to cellRow } }

  private fun Int.toCell(columns: Int) = this % columns to this / columns
}
