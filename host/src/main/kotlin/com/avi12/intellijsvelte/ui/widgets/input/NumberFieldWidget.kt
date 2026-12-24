package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedSpinner
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.TextInputPaint
import com.avi12.intellijsvelte.ui.paint.TextLook
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.wire.Field
import javax.swing.JComponent
import javax.swing.JSpinner
import javax.swing.SpinnerNumberModel

/** A number the user types or steps; it reports the value as a number, and keeps what the app says inside min and max. */
internal class NumberFieldWidget(
  context: WidgetContext
) : Widget() {
  private val model = SpinnerNumberModel(0.0, -Double.MAX_VALUE, Double.MAX_VALUE, 1.0)
  override val component = PointedSpinner(model)
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.MIN to { model.minimum = it.doubleOrNull() ?: -Double.MAX_VALUE },
        Attribute.MAX to { model.maximum = it.doubleOrNull() ?: Double.MAX_VALUE },
        Attribute.STEP to { model.stepSize = it.doubleOrNull() ?: 1.0 },
        Attribute.VALUE to ::setValue
      )

  // Colors and fonts belong to the box the number is typed in, not to the spinner around it
  override val control: JComponent
    get() = (component.editor as? JSpinner.DefaultEditor)?.textField ?: component

  private val paint = (component.editor as? JSpinner.DefaultEditor)?.textField?.let(::TextInputPaint)

  override fun styleChanged(style: Style) {
    paint?.apply(TextLook.from(style))
    BoxPainter.apply(component, BoxLook.from(style))
  }

  init {
    component.addChangeListener { context.emit(EventName.INPUT, jsonObject(Field.VALUE to JsonNumber(current()))) }
  }

  private fun current(): Double = (model.number as Number).toDouble()

  private fun setValue(value: JsonValue) {
    val number = value.doubleOrNull() ?: return
    val isChanged = number != current()
    if (isChanged) {
      model.value = number
    }
  }
}
