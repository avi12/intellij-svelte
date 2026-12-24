package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedSlider
import com.avi12.intellijsvelte.ui.paint.SliderPainter
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.wire.Field
import kotlin.math.roundToInt

private const val DEFAULT_MAX = 100.0

/** A number picked by dragging, from min to max in steps; it reports the number once the drag or key press ends. */
internal class SliderWidget(
  context: WidgetContext
) : Widget() {
  override val component = PointedSlider()
  private var min = 0.0
  private var max = DEFAULT_MAX
  private var step = 1.0
  private var value = 0.0
  private var isUpdating = false

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.MIN to {
          min = it.doubleOrNull() ?: 0.0
          place()
        },
        Attribute.MAX to {
          max = it.doubleOrNull() ?: DEFAULT_MAX
          place()
        },
        Attribute.STEP to {
          step = it.doubleOrNull()?.takeIf { size -> size > 0 } ?: 1.0
          place()
        },
        Attribute.VALUE to {
          value = it.doubleOrNull() ?: value
          place()
        }
      )

  init {
    component.snapToTicks = true
    component.paintTicks = true
    component.minorTickSpacing = 1
    component.addChangeListener {
      val chosen = min + component.value * step
      val isChosen = !isUpdating && !component.valueIsAdjusting && chosen != value
      if (isChosen) {
        value = chosen
        context.emit(EventName.INPUT, jsonObject(Field.VALUE to JsonNumber(chosen)))
      }
    }
  }

  override fun styleChanged(style: Style) = SliderPainter.apply(component, style.appearance.accentColor)

  /** The Swing slider counts whole steps from min. */
  private fun place() {
    isUpdating = true
    component.model.setRangeProperties(
      ((value - min) / step).roundToInt(),
      0,
      0,
      ((max - min) / step).roundToInt().coerceAtLeast(0),
      false
    )
    isUpdating = false
  }
}
