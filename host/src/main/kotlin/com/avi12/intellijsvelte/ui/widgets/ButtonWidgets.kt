package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.ButtonPainter
import com.avi12.intellijsvelte.ui.paint.CheckBoxPainter
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ide.ui.laf.darcula.ui.DarculaButtonUI
import com.intellij.ui.components.JBCheckBox
import javax.swing.JButton

internal class ButtonWidget(
  context: WidgetContext
) : Widget() {
  override val component = JButton()
  private val icon = WidgetIcon { component.icon = it }
  override val attributes: Map<String, AttributeSetter> =
    icon.attributes +
      mapOf(
        Attribute.TEXT to { component.text = it.stringOrNull().orEmpty() },
        Attribute.IS_DEFAULT to {
          component.putClientProperty(DarculaButtonUI.DEFAULT_STYLE_KEY, it.booleanOrNull() ?: false)
          component.repaint()
        }
      )

  init {
    component.addActionListener { context.emit(EventName.CLICK, JsonNull) }
  }

  override fun styleChanged(style: Style) = ButtonPainter.apply(component, BoxLook.from(style), style.color)
}

internal class CheckBoxWidget(
  context: WidgetContext
) : Widget() {
  override val component = JBCheckBox()
  override val attributes: Map<String, AttributeSetter> =
    mapOf(
      Attribute.TEXT to { component.text = it.stringOrNull().orEmpty() },
      Attribute.IS_SELECTED to { component.isSelected = it.booleanOrNull() ?: false }
    )

  init {
    component.addItemListener {
      context.emit(EventName.CHANGE, jsonObject(Field.IS_SELECTED to component.isSelected.toJson()))
    }
  }

  override fun styleChanged(style: Style) = CheckBoxPainter.apply(component, style.appearance.accentColor)
}
