package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.paint.AccentRenderer
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.ui.ComboboxSpeedSearch
import javax.swing.DefaultComboBoxModel

internal class ComboBoxWidget(
  context: WidgetContext
) : Widget() {
  override val component = TruncationComboBox()
  private val selection = SelectionReporter(context, EventName.CHANGE)
  private var wantedIndex: Int? = null

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.ITEMS to {
          selection.applyQuietly {
            component.model = DefaultComboBoxModel(it.itemsOrEmpty().mapNotNull(ComboChoice::of).toTypedArray())
            component.selectedIndex
          }
          select()
        },
        Attribute.SELECTED_INDEX to {
          wantedIndex = it.intOrNull()
          select()
        },
        Attribute.HAS_OWN_POPUP to { component.putClientProperty(Attribute.HAS_OWN_POPUP, it.booleanOrNull() == true) },
        Attribute.IS_CUT_OFF_VALUE_IN_TOOLTIP to {
          component.putClientProperty(Attribute.IS_CUT_OFF_VALUE_IN_TOOLTIP, it.booleanOrNull() == true)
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

  private val defaultRenderer = comboChoiceRenderer()

  init {
    component.renderer = defaultRenderer
    component.addPopupMenuListener(OwnPopupListener(component, context))
    component.addPopupMenuListener(ContentWidthPopup(component))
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
