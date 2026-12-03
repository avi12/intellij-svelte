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
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.openapi.ui.ComboBox
import com.intellij.ui.ComboboxSpeedSearch
import javax.swing.DefaultComboBoxModel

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
