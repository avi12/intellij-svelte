package com.avi12.intellijsvelte.ui.layout

import java.awt.Dimension
import java.awt.Insets

/** What one child of a grid asks: where it is, how big it wants and may be, and its margins. */
internal data class GridItem(
  val cell: Cell,
  val preferred: Dimension,
  val minimum: Dimension,
  val margins: Insets
)

/** One segment per column (or row) of a grid: as large as the largest child in it asks, with the heaviest weight. */
internal fun gridSegments(
  items: List<GridItem>,
  isRow: Boolean
): List<Segment> {
  val count = items.maxOf { it.index(isRow) + it.span(isRow) }
  return List(count) { index ->
    // A child across several tracks sizes none of them on its own
    val members = items.filter { it.index(isRow) == index && it.span(isRow) == 1 }
    Segment(
      preferred = members.maxOfOrNull { it.preferred.along(isRow) } ?: 0,
      minimum = members.maxOfOrNull { it.minimum.along(isRow) } ?: 0,
      weight = members.maxOfOrNull { it.weight(isRow) } ?: 0.0,
      margin = members.maxOfOrNull { it.margins.total(isRow) } ?: 0
    )
  }
}

/** Where each segment starts, [first] being the start of the first. */
internal fun segmentStarts(
  first: Int,
  lengths: List<Int>,
  segments: List<Segment>
): List<Int> = lengths.indices.map { index -> first + (0 until index).sumOf { lengths[it] + segments[it].margin } }

private fun GridItem.index(isRow: Boolean) = cell.column.takeIf { isRow } ?: cell.row

internal fun GridItem.span(isRow: Boolean) = cell.columnSpan.takeIf { isRow } ?: cell.rowSpan

private fun GridItem.weight(isRow: Boolean) = cell.weightX.takeIf { isRow } ?: cell.weightY

internal fun Dimension.along(isRow: Boolean): Int = width.takeIf { isRow } ?: height

internal fun Insets.total(isRow: Boolean): Int = (left + right).takeIf { isRow } ?: (top + bottom)
