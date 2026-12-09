package com.avi12.intellijsvelte.ui.widgets.collection

import com.avi12.intellijsvelte.ui.interaction.ItemHit
import com.avi12.intellijsvelte.ui.interaction.ItemTargets
import com.avi12.intellijsvelte.ui.interaction.ItemsSelected
import com.avi12.intellijsvelte.ui.widgets.collection.tree.treeSpecOf
import com.avi12.intellijsvelte.ui.widgets.input.NO_SELECTION
import java.awt.Point
import java.awt.Rectangle
import javax.swing.JList
import javax.swing.JTable
import javax.swing.JTree

/** The rows of a list, as the pointer meets them. */
internal class ListItems(
  private val list: JList<*>
) : ItemTargets {
  override fun itemAt(point: Point): ItemHit {
    val index = list.locationToIndex(point)
    val bounds = index.takeIf { it != NO_SELECTION }?.let { list.getCellBounds(it, it) }
    val isOnRow = bounds?.contains(point) == true
    return if (isOnRow) {
      ItemHit(index = index, bounds = bounds)
    } else {
      ItemHit()
    }
  }

  override fun selectedItems(): ItemsSelected = ItemsSelected(indices = list.selectedIndices.toList())

  override fun selectForMenu(point: Point) {
    val index = itemAt(point).index ?: return
    if (!list.isSelectedIndex(index)) {
      list.selectedIndex = index
    }
  }
}

/** The rows of a table, as the pointer meets them. */
internal class TableItems(
  private val table: JTable
) : ItemTargets {
  override fun itemAt(point: Point): ItemHit {
    val row = table.rowAtPoint(point)
    val isOnRow = row != NO_SELECTION
    if (!isOnRow) {
      return ItemHit()
    }
    val cell = table.getCellRect(row, 0, true)
    return ItemHit(index = row, bounds = Rectangle(0, cell.y, table.width, cell.height))
  }

  override fun selectedItems(): ItemsSelected = ItemsSelected(indices = table.selectedRows.toList())

  override fun selectForMenu(point: Point) {
    val row = itemAt(point).index ?: return
    if (!table.isRowSelected(row)) {
      table.setRowSelectionInterval(row, row)
    }
  }
}

/** The nodes of a tree, as the pointer meets them. */
internal class TreeItems(
  private val tree: JTree
) : ItemTargets {
  override fun itemAt(point: Point): ItemHit {
    val row = tree.getClosestRowForLocation(point.x, point.y)
    val bounds = tree.getRowBounds(row)
    val isOnRow = bounds != null && point.y >= bounds.y && point.y < bounds.y + bounds.height
    if (!isOnRow) {
      return ItemHit()
    }
    val id = treeSpecOf(tree.getPathForRow(row).lastPathComponent)?.id
    return ItemHit(id = id, bounds = Rectangle(0, bounds.y, tree.width, bounds.height))
  }

  override fun selectedItems(): ItemsSelected =
    ItemsSelected(ids = tree.selectionPaths.orEmpty().mapNotNull { treeSpecOf(it.lastPathComponent)?.id })

  override fun selectForMenu(point: Point) {
    val bounds = itemAt(point).bounds ?: return
    val row = tree.getClosestRowForLocation(point.x, bounds.y)
    if (!tree.isRowSelected(row)) {
      tree.setSelectionRow(row)
    }
  }
}
