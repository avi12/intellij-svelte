package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.itemsOrEmpty
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.paint.PickerColors
import com.avi12.intellijsvelte.ui.paint.PickerRenderer
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.NativeLook
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.ui.ComboboxSpeedSearch
import com.intellij.util.ui.UIUtil
import java.awt.Color
import javax.swing.DefaultComboBoxModel
import javax.swing.plaf.basic.ComboPopup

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
    val picker = style.part(Part.PICKER)
    val colors = PickerColors(style.appearance.accentColor, picker.backgroundColor, picker.color)
    component.renderer = defaultRenderer.takeIf { colors.isThemed } ?: PickerRenderer(defaultRenderer, colors)
    component.arrow.apply(arrowOf(style))
    // The list shows its own color around and below its rows
    val list = (component.accessibleContext.getAccessibleChild(0) as? ComboPopup)?.list
    list?.background = colors.background?.let { Color(it, true) } ?: UIUtil.getListBackground()
  }

  private fun select() {
    selection.applyQuietly {
      component.selectedIndex = clampIndex(wantedIndex ?: 0, component.itemCount)
      component.selectedIndex
    }
  }
}

/** What styles the arrow of a combo box: `::picker-icon`, and nothing of it is left with `appearance: none`. */
internal fun arrowOf(style: Style): Style {
  val arrow = style.part(Part.PICKER_ICON)
  val isArrowless = style.interaction.nativeLook == NativeLook.NONE
  return arrow.copy(display = Display.NONE).takeIf { isArrowless } ?: arrow
}
