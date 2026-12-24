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
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedPanel
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ui.components.JBLabel
import com.intellij.ui.components.OnOffButton
import com.intellij.util.ui.JBUI
import java.awt.BorderLayout
import java.awt.event.MouseAdapter
import java.awt.event.MouseEvent

private const val LABEL_GAP = 8

/** The IDE's on/off switch with the text beside it; a click on either one flips it. */
internal class SwitchWidget(
  context: WidgetContext
) : Widget() {
  private val toggle = OnOffButton()
  private val label = JBLabel()
  override val component =
    PointedPanel(BorderLayout(JBUI.scale(LABEL_GAP), 0)).apply {
      add(toggle, BorderLayout.LINE_START)
      add(label, BorderLayout.CENTER)
    }
  override val control
    get() = toggle
  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.TEXT to {
          label.text = it.stringOrNull().orEmpty()
          toggle.accessibleContext.accessibleName = label.text
        },
        Attribute.IS_SELECTED to { toggle.isSelected = it.booleanOrNull() ?: false }
      )

  init {
    label.labelFor = toggle
    label.addMouseListener(
      object : MouseAdapter() {
        override fun mouseClicked(event: MouseEvent) = toggle.doClick()
      }
    )
    toggle.addItemListener {
      context.emit(EventName.CHANGE, jsonObject(Field.IS_SELECTED to toggle.isSelected.toJson()))
    }
  }
}
