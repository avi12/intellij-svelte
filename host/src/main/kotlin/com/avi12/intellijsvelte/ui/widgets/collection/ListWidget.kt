package com.avi12.intellijsvelte.ui.widgets.collection

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.UiNode
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.nodes.CellOwner
import com.avi12.intellijsvelte.ui.ops.ChildEdit
import com.avi12.intellijsvelte.ui.paint.ScrollbarLook
import com.avi12.intellijsvelte.ui.paint.ScrollbarPainter
import com.avi12.intellijsvelte.ui.paint.TextLook
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.widgets.input.NO_SELECTION
import com.avi12.intellijsvelte.ui.widgets.input.clampIndex
import com.intellij.ui.DoubleClickListener
import com.intellij.ui.components.JBList
import com.intellij.ui.components.JBScrollPane
import java.awt.Color
import java.awt.Component
import java.awt.event.KeyEvent
import java.awt.event.MouseEvent
import javax.swing.AbstractListModel
import javax.swing.JComponent
import javax.swing.JList
import javax.swing.JViewport
import javax.swing.KeyStroke
import javax.swing.ListCellRenderer
import javax.swing.ListSelectionModel

/**
 * The IDE's list: `items` are its texts, and a row the app drew a cell for (keyed by its index) shows that cell
 * instead. Selecting and activating report the index.
 */
internal class ListWidget(
  private val context: WidgetContext
) : Widget(),
  CellOwner {
  private val model = ItemsModel()
  private val list = JBList(model)
  private val cells = CellStore()
  private val frame = CellFrame()
  private val selection = RowSelection(context)
  private var wantedIndex: Int? = null
  private var wantedIndices: List<Int> = emptyList()

  private val pane = JBScrollPane(list)
  override val component: JComponent = pane
  override val items = ListItems(list)
  override val control: JComponent
    get() = list

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.ITEMS to {
          model.items = it.stringsOrEmpty()
          select()
        },
        Attribute.SELECTED_INDEX to {
          wantedIndex = it.intOrNull()
          select()
        },
        Attribute.MULTIPLE to {
          list.selectionMode = selectionModeOf(it.booleanOrNull() == true)
          select()
        },
        Attribute.SELECTED_INDICES to {
          wantedIndices = it.intsOrEmpty()
          select()
        }
      )

  init {
    // Copying the shown rows on a scroll paints stale rows over what is above when this pane sits in another one
    pane.viewport.scrollMode = JViewport.SIMPLE_SCROLL_MODE
    list.selectionMode = ListSelectionModel.SINGLE_SELECTION
    list.cellRenderer = RowRenderer(list.cellRenderer)
    list.addListSelectionListener { event ->
      if (!event.valueIsAdjusting) {
        selection.report(list.selectedIndex, list.selectedIndices.toList())
      }
    }
    list.registerKeyboardAction({ activate() }, KeyStroke.getKeyStroke(KeyEvent.VK_ENTER, 0), JComponent.WHEN_FOCUSED)
    object : DoubleClickListener() {
      override fun onDoubleClick(event: MouseEvent): Boolean {
        activate()
        return true
      }
    }.installOn(list)
  }

  override fun childrenChanged(
    edits: List<ChildEdit<UiNode>>,
    children: List<UiNode>
  ) = cells.adopt(children)

  override fun childHintsChanged(children: List<UiNode>) = cells.adopt(children)

  override fun commitApplied() {
    if (cells.hasChanged()) {
      model.refresh()
    }
    list.repaint()
  }

  private val selectionBackground = list.selectionBackground
  private val selectionForeground = list.selectionForeground

  override fun styleChanged(style: Style) {
    val look = TextLook.from(style)
    list.selectionBackground = look.selectionBackground?.let { Color(it, true) } ?: selectionBackground
    list.selectionForeground = look.selectionForeground?.let { Color(it, true) } ?: selectionForeground
    ScrollbarPainter.apply(pane, ScrollbarLook.from(style))
  }

  private fun select() {
    val isMultiple = list.selectionMode != ListSelectionModel.SINGLE_SELECTION
    if (isMultiple) {
      selection.applyQuietly {
        list.selectedIndices = wantedIndices.filter { it < list.model.size }.toIntArray()
        list.selectedIndex to list.selectedIndices.toList()
      }
      return
    }
    val index = clampIndex(wantedIndex ?: NO_SELECTION, list.model.size)
    val isCleared = index == NO_SELECTION
    if (isCleared) {
      list.clearSelection()
    } else {
      list.selectedIndex = index
    }
    selection.report(list.selectedIndex, list.selectedIndices.toList())
  }

  private fun activate() {
    val index = list.selectedIndex
    val hasSelection = index != NO_SELECTION
    if (hasSelection) {
      context.emit(EventName.ACTIVATE, rowsPayload(index, list.selectedIndices.toList()))
    }
  }

  /** Paints the cell the app drew for a row, and the item's text when it drew none. */
  private inner class RowRenderer(
    private val fallback: ListCellRenderer<in String>
  ) : ListCellRenderer<String> {
    override fun getListCellRendererComponent(
      list: JList<out String>,
      value: String?,
      index: Int,
      isSelected: Boolean,
      hasFocus: Boolean
    ): Component {
      val cell = cells.componentFor(CellKeys.item(index))
      val background = list.selectionBackground.takeIf { isSelected }
      return cell?.let { frame.hold(it, background) }
        ?: fallback.getListCellRendererComponent(list, value, index, isSelected, hasFocus)
    }
  }
}

/** The items of a list, which can be told to measure its rows again when a cell changed. */
private class ItemsModel : AbstractListModel<String>() {
  var items = emptyList<String>()
    set(value) {
      val former = field.size
      field = value
      fireContentsChanged(this, 0, maxOf(former, value.size) - 1)
    }

  override fun getSize() = items.size

  override fun getElementAt(index: Int): String = items[index]

  fun refresh() {
    if (items.isNotEmpty()) {
      fireContentsChanged(this, 0, items.size - 1)
    }
  }
}
