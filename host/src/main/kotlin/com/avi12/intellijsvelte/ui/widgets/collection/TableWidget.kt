package com.avi12.intellijsvelte.ui.widgets.collection

import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.CellOwner
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.widgets.input.NO_SELECTION
import com.avi12.intellijsvelte.ui.widgets.input.SelectionReporter
import com.avi12.intellijsvelte.ui.widgets.input.clampIndex
import com.avi12.intellijsvelte.ui.widgets.input.selectedIndexPayload
import com.intellij.ui.DoubleClickListener
import com.intellij.ui.components.JBScrollPane
import com.intellij.ui.table.JBTable
import java.awt.Component
import java.awt.event.KeyEvent
import java.awt.event.MouseEvent
import javax.swing.JComponent
import javax.swing.JTable
import javax.swing.KeyStroke
import javax.swing.ListSelectionModel
import javax.swing.table.AbstractTableModel
import javax.swing.table.TableCellRenderer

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

/**
 * The IDE's table: `columns` and `rowCount` give its shape, and each cell is drawn from the cell the app keyed by
 * its row and column, or shown as the text of `values` when the app drew none. Selecting reports the row.
 */
internal class TableWidget(
  private val context: WidgetContext
) : Widget(),
  CellOwner {
  private val cells = CellStore()
  private val frame = CellFrame()
  private val model = SpecTableModel()
  private val table = JBTable(model)
  private val pane = JBScrollPane(table)
  private val selection = SelectionReporter(context, EventName.SELECT)
  private val defaultRowHeight = table.rowHeight
  private var wantedIndex: Int? = null

  override val component: JComponent = pane
  override val control: JComponent
    get() = table

  override val attributes: Map<String, AttributeSetter> =
    mapOf(
      Attribute.COLUMNS to {
        model.setColumns(TableSpec.columns(it))
        sizeColumns()
        select()
      },
      Attribute.ROW_COUNT to {
        model.setRows(it.intOrNull() ?: 0)
        select()
      },
      Attribute.VALUES to { model.setValues(TableSpec.values(it)) },
      Attribute.SELECTED_INDEX to {
        wantedIndex = it.intOrNull()
        select()
      }
    )

  init {
    table.setSelectionMode(ListSelectionModel.SINGLE_SELECTION)
    table.setShowGrid(false)
    table.setDefaultRenderer(Any::class.java, CellRenderer(table.getDefaultRenderer(Any::class.java)))
    table.selectionModel.addListSelectionListener { event ->
      if (!event.valueIsAdjusting) {
        selection.report(table.selectedRow)
      }
    }
    table.registerKeyboardAction({ activate() }, KeyStroke.getKeyStroke(KeyEvent.VK_ENTER, 0), JComponent.WHEN_FOCUSED)
    object : DoubleClickListener() {
      override fun onDoubleClick(event: MouseEvent): Boolean {
        activate()
        return true
      }
    }.installOn(table)
  }

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) = cells.adopt(children)

  override fun childHintsChanged(children: List<UiNode>) = cells.adopt(children)

  override fun commitApplied() {
    if (cells.hasChanged()) {
      sizeRows()
      model.refresh()
    }
    table.repaint()
  }

  private fun sizeColumns() {
    model.columns.forEachIndexed { index, column ->
      column.width?.let { table.columnModel.getColumn(index).preferredWidth = it }
    }
  }

  private fun sizeRows() {
    for (row in 0 until model.rows) {
      val tallest = (0 until model.columnCount).maxOfOrNull { cells.heightOf(CellKeys.table(row, it)) ?: 0 } ?: 0
      table.setRowHeight(row, maxOf(defaultRowHeight, tallest))
    }
  }

  private fun select() {
    selection.applyQuietly {
      val index = clampIndex(wantedIndex ?: NO_SELECTION, model.rows)
      val isCleared = index == NO_SELECTION
      if (isCleared) {
        table.clearSelection()
      } else {
        table.setRowSelectionInterval(index, index)
      }
      table.selectedRow
    }
  }

  private fun activate() {
    val row = table.selectedRow
    val hasSelection = row != NO_SELECTION
    if (hasSelection) {
      context.emit(EventName.ACTIVATE, selectedIndexPayload(row))
    }
  }

  private inner class CellRenderer(
    private val fallback: TableCellRenderer
  ) : TableCellRenderer {
    override fun getTableCellRendererComponent(
      table: JTable,
      value: Any?,
      isSelected: Boolean,
      hasFocus: Boolean,
      row: Int,
      column: Int
    ): Component {
      val cell = cells.componentFor(CellKeys.table(row, column))
      val background = table.selectionBackground.takeIf { isSelected }
      return cell?.let { frame.hold(it, background) }
        ?: fallback.getTableCellRendererComponent(table, value, isSelected, hasFocus, row, column)
    }
  }
}
