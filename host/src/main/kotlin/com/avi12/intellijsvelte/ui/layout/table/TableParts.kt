package com.avi12.intellijsvelte.ui.layout.table

import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.itemsOf
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Visibility
import java.awt.Container

/** One row of a table: the panels it stands in, from the outermost, and its cells. */
internal class TableRow(
  /** The group and the row, where the markup has them; a cell alone in a table stands in neither. */
  val holders: List<LayoutItem>,
  val cells: List<LayoutItem>
)

/** What is in a `display: table` panel, a row of its own around cells that stand in none. */
internal class TableParts(
  items: List<LayoutItem>
) {
  val captions = items.filter { it.style.display == Display.TABLE_CAPTION }
  val columns =
    items.flatMap { item ->
      when (item.style.display) {
        Display.TABLE_COLUMN -> listOf(item)
        Display.TABLE_COLUMN_GROUP -> item.children()
        else -> emptyList()
      }
    }

  /** Panels that only say something of the columns: they have no place. */
  val unplaced = items.filter { it.style.display.isTableColumn }

  // Headers stand first and footers last, wherever the markup has them
  val rows =
    listOf(Display.TABLE_HEADER_GROUP, null, Display.TABLE_FOOTER_GROUP).flatMap { edge ->
      val isEdge = { item: LayoutItem -> item.style.display.takeIf { it in EDGES } == edge }
      rowsOf(items.filter { it !in captions && it !in unplaced && isEdge(it) }, emptyList())
    }

  private fun rowsOf(
    items: List<LayoutItem>,
    holders: List<LayoutItem>
  ): List<TableRow> {
    val rows = mutableListOf<TableRow>()
    val loose = mutableListOf<LayoutItem>()

    fun endLoose() {
      if (loose.isNotEmpty()) {
        rows += TableRow(holders, loose.toList())
        loose.clear()
      }
    }
    for (item in items.filter { it.style.box.visibility != Visibility.COLLAPSE }) {
      val display = item.style.display
      val isPart = display.isTableGroup || display == Display.TABLE_ROW
      if (isPart) {
        endLoose()
      }
      when {
        display.isTableGroup -> rows += rowsOf(item.children(), holders + item)
        display == Display.TABLE_ROW -> rows += TableRow(holders + item, item.children())
        else -> loose += item
      }
    }
    endLoose()
    return rows
  }

  private fun LayoutItem.children(): List<LayoutItem> {
    val panel = component as? Container
    return (panel?.layout as? FlexLayout)?.itemsOf(panel).orEmpty()
  }

  private companion object {
    val EDGES = setOf(Display.TABLE_HEADER_GROUP, Display.TABLE_FOOTER_GROUP)
  }
}
