package com.avi12.intellijsvelte.ui.layout.gaps

import com.avi12.intellijsvelte.ui.layout.columns.ColumnGrid
import com.avi12.intellijsvelte.ui.layout.columns.ColumnRow
import com.avi12.intellijsvelte.ui.layout.grid.Stretch

/** The gaps of a multi-column panel: between the columns of each row of them, and between the rows. */
internal fun columnGaps(
  grid: ColumnGrid,
  rows: List<ColumnRow>
): Gaps {
  val columns = rows.filterNot { it.isSpanning }.flatMap { gapsBeside(grid, it) }
  val pairs = rows.zipWithNext().filterNot { (row, next) -> row.isSpanning || next.isSpanning }
  val segments = List(grid.count) { GapSegment(Stretch(grid.start(it), grid.width)) }
  val crossings =
    List(grid.count - 1) { GapJunction(grid.gapAfter(it), crossing = it, crossingCount = grid.count - 1) }
  val between =
    pairs.mapIndexed { index, (row, next) ->
      val start = row.top + row.height
      Gap(false, index, pairs.size, Stretch(start, next.top - start), segments, crossings)
    }
  return Gaps(GapKind.COLUMNS, columns + between)
}

private fun ColumnGrid.gapAfter(column: Int) = Stretch(start(column) + width, gap)

private fun gapsBeside(
  grid: ColumnGrid,
  row: ColumnRow
): List<Gap> {
  val count = maxOf(grid.count, row.columns.size) - 1
  return List(count) { index ->
    val beside =
      GapSegment(
        Stretch(row.top, row.height),
        hasBefore = index in row.columns.indices,
        hasAfter = index + 1 in row.columns.indices
      )
    Gap(true, index, count, grid.gapAfter(index), listOf(beside))
  }
}
