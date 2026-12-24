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
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedCheckBox
import com.avi12.intellijsvelte.ui.paint.CheckBoxPainter
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.wire.Field

internal class CheckBoxWidget(
  context: WidgetContext
) : Widget() {
  override val component = PointedCheckBox()
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.TEXT to { component.text = it.stringOrNull().orEmpty() },
        Attribute.IS_SELECTED to { component.isSelected = it.booleanOrNull() ?: false }
      )

  init {
    component.addItemListener {
      context.emit(EventName.CHANGE, jsonObject(Field.IS_SELECTED to component.isSelected.toJson()))
    }
  }

  override fun styleChanged(style: Style) =
    CheckBoxPainter.apply(
      component,
      style.appearance.accentColor,
      style.part(Part.CHECKMARK).color,
      isBare = style.interaction.nativeLook != null
    )
}
