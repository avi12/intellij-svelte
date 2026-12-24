package com.avi12.intellijsvelte.ui.widgets.button

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedRadioButton
import com.avi12.intellijsvelte.ui.paint.RadioPainter
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.wire.Field

/** One choice of a group the app keeps: the others uncheck as it sends them their state. */
internal class RadioWidget(
  context: WidgetContext
) : Widget() {
  override val component = PointedRadioButton()
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.TEXT to { component.text = it.stringOrNull().orEmpty() },
        Attribute.IS_SELECTED to { component.isSelected = it.booleanOrNull() ?: false }
      )

  override fun styleChanged(style: Style) =
    RadioPainter.apply(component, style.appearance.accentColor, style.interaction.nativeLook != null)

  init {
    component.addActionListener {
      // Without a Swing button group a second click would uncheck it
      component.isSelected = true
      context.emit(EventName.CHANGE, jsonObject(Field.IS_SELECTED to true.toJson()))
    }
  }
}
