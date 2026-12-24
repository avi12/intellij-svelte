package com.avi12.intellijsvelte.ui.widgets

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedLink
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedProgressBar
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedSeparator
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedSpinnerIcon
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.ProgressLook
import com.avi12.intellijsvelte.ui.paint.ProgressPainter
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.ui.JBColor
import com.intellij.ui.components.JBLabel
import java.awt.Color
import java.awt.Font

internal class LabelWidget : Widget() {
  override val component: JBLabel = OverflowTooltipLabel()
  private val icon = WidgetIcon { component.icon = it }
  override val attributes: Map<String, AttributeSetter>
    get() =
      icon.attributes +
        mapOf(
          Attribute.TEXT to { component.text = it.stringOrNull().orEmpty() },
          Attribute.IS_BOLD to {
            val isBold = it.booleanOrNull() == true
            val style = Font.BOLD.takeIf { isBold } ?: Font.PLAIN
            component.font = component.font.deriveFont(style)
          }
        )
}

internal class LinkWidget(
  context: WidgetContext
) : Widget() {
  override val component = PointedLink { context.emit(EventName.CLICK, JsonNull) }
  private val icon = WidgetIcon { component.icon = it }
  override val attributes: Map<String, AttributeSetter>
    get() =
      icon.attributes + mapOf(Attribute.TEXT to { component.text = it.stringOrNull().orEmpty() })
}

internal class SeparatorWidget : Widget() {
  override val component = PointedSeparator()
  private val lineColor = component.foreground
  override val attributes: Map<String, AttributeSetter> = emptyMap()

  override fun styleChanged(style: Style) {
    component.foreground = style.appearance.borderColor?.let { Color(it, true) } ?: lineColor
  }
}

internal class ProgressBarWidget : Widget() {
  override val component = PointedProgressBar(STEPS)
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.VALUE to {
          val fraction = (it.doubleOrNull() ?: 0.0).coerceIn(0.0, 1.0)
          component.value = (fraction * STEPS).toInt()
        },
        Attribute.IS_INDETERMINATE to { component.isIndeterminate = it.booleanOrNull() ?: false }
      )

  override fun styleChanged(style: Style) {
    ProgressPainter.apply(component, ProgressLook.from(style))
    BoxPainter.apply(component, BoxLook.from(style))
  }

  private companion object {
    const val STEPS = 1000
  }
}

/** The IDE's own spinning icon for work of unknown length; it spins while it is shown. */
internal class SpinnerWidget : Widget() {
  override val component = PointedSpinnerIcon("intellij-svelte spinner")
  override val attributes: Map<String, AttributeSetter> = emptyMap()
}

internal class UnknownWidget(
  tag: String
) : Widget() {
  override val component = JBLabel("Unknown tag <$tag>").apply { foreground = JBColor.RED }
  override val attributes: Map<String, AttributeSetter> = emptyMap()
}
