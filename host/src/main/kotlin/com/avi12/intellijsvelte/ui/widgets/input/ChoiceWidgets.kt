package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.paint.AccentRenderer
import com.avi12.intellijsvelte.ui.paint.ScrollbarLook
import com.avi12.intellijsvelte.ui.paint.ScrollbarPainter
import com.avi12.intellijsvelte.ui.paint.TextLook
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.openapi.ui.ComboBox
import com.intellij.ui.ComboboxSpeedSearch
import com.intellij.ui.DoubleClickListener
import com.intellij.ui.components.JBList
import com.intellij.ui.components.JBScrollPane
import java.awt.Color
import java.awt.event.KeyEvent
import java.awt.event.MouseEvent
import javax.swing.DefaultComboBoxModel
import javax.swing.JComponent
import javax.swing.KeyStroke
import javax.swing.ListSelectionModel

internal class ComboBoxWidget(
  context: WidgetContext
) : Widget() {
  override val component = ComboBox<String>()
  private val selection = SelectionReporter(context, EventName.CHANGE)
  private var wantedIndex: Int? = null

  override val attributes: Map<String, AttributeSetter> =
    mapOf(
      Attribute.ITEMS to {
        selection.applyQuietly {
          component.model = DefaultComboBoxModel(it.stringsOrEmpty().toTypedArray())
          component.selectedIndex
        }
        select()
      },
      Attribute.SELECTED_INDEX to {
        wantedIndex = it.intOrNull()
        select()
      },
      Attribute.IS_SEARCHABLE to {
        val shouldInstall = it.booleanOrNull() == true && !isSearchInstalled
        if (shouldInstall) {
          isSearchInstalled = true
          ComboboxSpeedSearch.installOn(component)
        }
      }
    )

  private var isSearchInstalled = false

  private val defaultRenderer = component.renderer

  init {
    component.addActionListener { selection.report(component.selectedIndex) }
  }

  override fun styleChanged(style: Style) {
    val accent = style.appearance.accentColor
    component.renderer = accent?.let { AccentRenderer(defaultRenderer, it) } ?: defaultRenderer
  }

  private fun select() {
    selection.applyQuietly {
      component.selectedIndex = clampIndex(wantedIndex ?: 0, component.itemCount)
      component.selectedIndex
    }
  }
}

internal class ListWidget(
  private val context: WidgetContext
) : Widget() {
  private val list = JBList<String>()
  private val selection = SelectionReporter(context, EventName.SELECT)
  private var wantedIndex: Int? = null

  private val pane = JBScrollPane(list)
  override val component: JComponent = pane
  override val control: JComponent
    get() = list

  override val attributes: Map<String, AttributeSetter> =
    mapOf(
      Attribute.ITEMS to {
        list.setListData(it.stringsOrEmpty().toTypedArray())
        select()
      },
      Attribute.SELECTED_INDEX to {
        wantedIndex = it.intOrNull()
        select()
      }
    )

  init {
    list.selectionMode = ListSelectionModel.SINGLE_SELECTION
    list.addListSelectionListener { event ->
      if (!event.valueIsAdjusting) {
        selection.report(list.selectedIndex)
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

  private val selectionBackground = list.selectionBackground
  private val selectionForeground = list.selectionForeground

  override fun styleChanged(style: Style) {
    val look = TextLook.from(style)
    list.selectionBackground = look.selectionBackground?.let { Color(it, true) } ?: selectionBackground
    list.selectionForeground = look.selectionForeground?.let { Color(it, true) } ?: selectionForeground
    ScrollbarPainter.apply(pane, ScrollbarLook.from(style))
  }

  private fun select() {
    val index = clampIndex(wantedIndex ?: NO_SELECTION, list.model.size)
    val isCleared = index == NO_SELECTION
    if (isCleared) {
      list.clearSelection()
    } else {
      list.selectedIndex = index
    }
    selection.report(list.selectedIndex)
  }

  private fun activate() {
    val index = list.selectedIndex
    val hasSelection = index != NO_SELECTION
    if (hasSelection) {
      context.emit(EventName.ACTIVATE, selectedIndexPayload(index))
    }
  }
}
