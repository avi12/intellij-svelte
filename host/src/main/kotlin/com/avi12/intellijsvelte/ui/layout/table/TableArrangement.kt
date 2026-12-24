package com.avi12.intellijsvelte.ui.layout.table

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Dimension
import java.awt.Point
import java.awt.Rectangle

/**
 * `display: table`: every row has the same columns, as wide as their cells ask, and is as tall as its tallest cell. The
 * panels of rows and groups lie around their cells, whose places the table gives.
 */
internal class TableArrangement(
  panel: Style,
  items: List<LayoutItem>,
  private val measures: Measures
) : Arrangement {
  private val parts = TableParts(items)
  private val grid = TableGrid(panel.box.table, parts, measures)

  override fun sizeAt(width: Int?): Dimension {
    val columns = grid.columns(width)
    return Dimension(columns.total, grid.rows(columns).total + captionsHeight(parts.captions, columns.total))
  }

  override fun leastAt(width: Int?): Dimension {
    val least = grid.leastWidth()
    return Dimension(least, sizeAt(maxOf(least, width ?: 0)).height)
  }

  override fun arrange(
    content: Rectangle,
    isHeightKnown: Boolean
  ) {
    val (below, above) = parts.captions.partition { it.style.box.table.isCaptionBelow }
    val columns = grid.columns(content.width)
    val top = content.y + captionsHeight(above, content.width)
    val rows = grid.rows(columns, content.height - captionsHeight(parts.captions, content.width))
    placeCaptions(above, content, content.y)
    placeRows(columns, rows, Point(content.x, top))
    placeCaptions(below, content, top + rows.total)
    parts.unplaced.forEach { it.component.setBounds(0, 0, 0, 0) }
  }

  private fun captionsHeight(
    captions: List<LayoutItem>,
    width: Int
  ): Int = captions.sumOf { measures.heightAt(it.component, width) }

  private fun placeCaptions(
    captions: List<LayoutItem>,
    content: Rectangle,
    from: Int
  ) {
    var top = from
    for (caption in captions) {
      val height = measures.heightAt(caption.component, content.width)
      caption.component.setBounds(content.x, top, content.width, height)
      top += height
    }
  }

  private fun placeRows(
    columns: TableTracks,
    rows: TableTracks,
    corner: Point
  ) {
    val around = LinkedHashMap<LayoutItem, Rectangle>()
    parts.rows.forEachIndexed { index, row ->
      val place = Rectangle(corner.x, corner.y + rows.startOf(index), columns.total, rows.lengthOf(index))
      row.holders.forEach { around.merge(it, place, Rectangle::union) }
      val holder = around[row.holders.lastOrNull()]?.location ?: Point()
      row.cells.forEachIndexed { column, cell ->
        val left = corner.x + columns.startOf(column) - holder.x
        cell.component.setBounds(left, place.y - holder.y, columns.lengthOf(column), place.height)
      }
    }
    for (row in parts.rows) {
      row.holders.forEachIndexed { depth, holder ->
        val outer =
          row.holders
            .getOrNull(depth - 1)
            ?.let(around::get)
            ?.location ?: Point()
        holder.component.bounds = Rectangle(around.getValue(holder)).apply { translate(-outer.x, -outer.y) }
      }
    }
  }
}
