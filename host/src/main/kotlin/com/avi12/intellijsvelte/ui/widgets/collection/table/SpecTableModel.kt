package com.avi12.intellijsvelte.ui.widgets.collection.table

import javax.swing.table.AbstractTableModel

/** What a table shows when the app drew no cell: the columns, how many rows, and the text of each cell. */
internal class SpecTableModel : AbstractTableModel() {
  var columns = emptyList<TableColumn>()
    private set
  var rows = 0
    private set
  private var values = emptyList<List<String>>()

  override fun getRowCount() = rows

  override fun getColumnCount() = columns.size

  override fun getColumnName(column: Int) = columns.getOrNull(column)?.title.orEmpty()

  override fun getValueAt(
    row: Int,
    column: Int
  ): String = values.getOrNull(row)?.getOrNull(column).orEmpty()

  fun setColumns(next: List<TableColumn>) {
    columns = next
    fireTableStructureChanged()
  }

  fun setRows(count: Int) {
    rows = count
    fireTableDataChanged()
  }

  fun setValues(next: List<List<String>>) {
    values = next
    fireTableDataChanged()
  }

  fun refresh() {
    val hasRows = rows > 0
    if (hasRows) {
      fireTableRowsUpdated(0, rows - 1)
    }
  }
}
