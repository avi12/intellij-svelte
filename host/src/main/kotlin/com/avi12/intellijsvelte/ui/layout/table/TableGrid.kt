package com.avi12.intellijsvelte.ui.layout.table

import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.flex.wholePixels
import com.avi12.intellijsvelte.ui.layout.scaled
import com.avi12.intellijsvelte.ui.paint.box.widthsOf
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.TableStyle
import kotlin.math.roundToInt

/** Measures the columns and the rows of a table from what its cells ask. */
internal class TableGrid(
  private val table: TableStyle,
  private val parts: TableParts,
  private val measures: Measures
) {
  private val count = maxOf(parts.columns.size, parts.rows.maxOfOrNull { it.cells.size } ?: 0)
  private val cells = parts.rows.flatMap { it.cells }

  /** How wide the border is that two neighbours share. */
  private val shared = cells.maxOfOrNull { widestBorder(it.style) }.takeIf { table.isCollapsed } ?: 0
  private val edgeAcross = scaled(table.spacingAcross).takeIf { !table.isCollapsed } ?: 0
  private val edgeDown = scaled(table.spacingDown).takeIf { !table.isCollapsed } ?: 0
  private val betweenAcross = edgeAcross - shared
  private val betweenDown = edgeDown - shared

  /** The least the columns take together. */
  fun leastWidth(): Int = asks(null).sumOf { it.least } + TableTracks.around(count, edgeAcross, betweenAcross)

  /** The columns of a table [width] pixels wide, or as wide as its cells like when that is null. */
  fun columns(width: Int?): TableTracks {
    val room = width?.let { it - TableTracks.around(count, edgeAcross, betweenAcross) }
    val isFixed = table.isFixed && room != null
    val lengths =
      ColumnWidths.fixed(asks(width), room ?: 0).takeIf { isFixed } ?: ColumnWidths.automatic(asks(width), room)
    return TableTracks(lengths, edgeAcross, betweenAcross)
  }

  /** The rows under these columns; what a [height] leaves after them is shared between them. */
  fun rows(
    columns: TableTracks,
    height: Int = 0
  ): TableTracks {
    val asked = parts.rows.map { heightOf(it, columns) }
    val spare = height - asked.sum() - TableTracks.around(asked.size, edgeDown, betweenDown)
    val extra = wholePixels(asked.map { spare.coerceAtLeast(0).toDouble() / asked.size })
    return TableTracks(asked.zip(extra, Int::plus), edgeDown, betweenDown)
  }

  // What the cells of each column, and a `table-column` over them, ask; a fixed table reads its first row alone
  private fun asks(width: Int?): List<ColumnAsk> {
    val rows = parts.rows.take(1).takeIf { table.isFixed && width != null } ?: parts.rows
    return List(count) { index ->
      val column = parts.columns.getOrNull(index)?.let { ColumnAsk(set = boxOf(it, width).setWidth()) }
      rows
        .mapNotNull {
          it.cells.getOrNull(index)
        }.map { askOf(boxOf(it, width)) }
        .fold(column ?: ColumnAsk(), ColumnAsk::with)
    }
  }

  private fun askOf(box: ChildBox) = ColumnAsk(box.widthLimits().least, box.naturalWidth(), box.setWidth())

  private fun heightOf(
    row: TableRow,
    columns: TableTracks
  ): Int {
    val heights =
      row.cells.mapIndexed { index, cell ->
        val width = columns.lengthOf(index)
        val box = boxOf(cell, columns.total)
        box.heightLimits(width).hold(box.setHeight(width) ?: box.naturalHeight(width))
      }
    val own = row.holders.lastOrNull()?.let { boxOf(it, columns.total).setHeight(columns.total) }
    return maxOf(own ?: 0, heights.maxOrNull() ?: 0)
  }

  private fun boxOf(
    item: LayoutItem,
    width: Int?
  ) = ChildBox(item, Room(width), measures)

  private fun widestBorder(style: Style): Int {
    val lines = widthsOf(style.effects.box.borders)
    return maxOf(maxOf(lines.top, lines.right), maxOf(lines.bottom, lines.left)).roundToInt()
  }
}
