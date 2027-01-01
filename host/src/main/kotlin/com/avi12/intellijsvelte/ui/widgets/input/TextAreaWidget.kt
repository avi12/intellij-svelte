package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.TextInputPaint
import com.avi12.intellijsvelte.ui.paint.TextLook
import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.openapi.actionSystem.CustomShortcutSet
import com.intellij.openapi.project.DumbAwareAction
import com.intellij.ui.components.JBTextArea
import java.awt.event.ActionEvent
import java.awt.event.InputEvent
import java.awt.event.KeyEvent
import javax.swing.AbstractAction
import javax.swing.JComponent
import javax.swing.KeyStroke
import javax.swing.text.DefaultEditorKit

internal const val SUBMIT_ACTION = "intellij-svelte.submit"
private const val NEXT_CONTROL_ACTION = "intellij-svelte.nextControl"
private const val PREVIOUS_CONTROL_ACTION = "intellij-svelte.previousControl"

internal class TextAreaWidget(
  context: WidgetContext
) : Widget() {
  private val area: JBTextArea = UiFontTextArea()
  private val pane = TextAreaPane(area)
  private val paint = TextInputPaint(area)
  override val component: JComponent = pane
  override val control: JComponent
    get() = area

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.VALUE to { setValue(area, it) },
        Attribute.ROWS to { area.rows = it.intOrNull() ?: 0 },
        Attribute.PLACEHOLDER to { paint.setPlaceholder(it.stringOrNull().orEmpty()) },
        Attribute.IS_SUBMITTED_ON_ENTER to { isSubmittedOnEnter = it.booleanOrNull() == true },
        Attribute.IS_READ_ONLY to { area.isEditable = it.booleanOrNull() != true }
      )

  private var isSubmittedOnEnter = false

  init {
    area.lineWrap = true
    area.wrapStyleWord = true
    emitInput(area, context)
    submitOnEnter(context)
    val tab = KeyStroke.getKeyStroke(KeyEvent.VK_TAB, 0)
    val shiftTab = KeyStroke.getKeyStroke(KeyEvent.VK_TAB, InputEvent.SHIFT_DOWN_MASK)
    bind(tab, NEXT_CONTROL_ACTION) { area.transferFocus() }
    bind(shiftTab, PREVIOUS_CONTROL_ACTION) { area.transferFocusBackward() }
  }

  /**
   * A binding, as Swing sets the traversal keys of a text area again at every theme change and every change of
   * `isEditable`, and leaves Tab out of them.
   */
  private fun bind(
    stroke: KeyStroke,
    name: String,
    onPress: () -> Unit
  ) {
    area.inputMap.put(stroke, name)
    area.actionMap.put(
      name,
      object : AbstractAction() {
        override fun actionPerformed(event: ActionEvent) = onPress()
      }
    )
    claim(stroke)
  }

  /** Enter submits when the app listens for it, and is the text area's own new line otherwise. */
  private fun submitOnEnter(context: WidgetContext) {
    val newLine = area.actionMap.get(DefaultEditorKit.insertBreakAction)
    val shiftEnter = KeyStroke.getKeyStroke(KeyEvent.VK_ENTER, InputEvent.SHIFT_DOWN_MASK)
    area.inputMap.put(shiftEnter, DefaultEditorKit.insertBreakAction)
    val enter = KeyStroke.getKeyStroke(KeyEvent.VK_ENTER, 0)
    area.inputMap.put(enter, SUBMIT_ACTION)
    claim(enter)
    claim(shiftEnter)
    area.actionMap.put(
      SUBMIT_ACTION,
      object : AbstractAction() {
        override fun actionPerformed(event: ActionEvent) {
          if (isSubmittedOnEnter) {
            context.emit(EventName.SUBMIT, valuePayload(area))
            return
          }
          newLine.actionPerformed(event)
        }
      }
    )
  }

  /**
   * The IDE runs its keymap before Swing's, and in an area embedded in an editor its Enter and its Tab would edit the file
   * behind.
   * A shortcut of the area's own comes first.
   */
  private fun claim(stroke: KeyStroke) {
    DumbAwareAction
      .create {
        val action = area.actionMap.get(area.inputMap.get(stroke))
        action.actionPerformed(ActionEvent(area, ActionEvent.ACTION_PERFORMED, null))
      }.registerCustomShortcutSet(CustomShortcutSet(stroke), area)
  }

  override fun styleChanged(style: Style) {
    paint.apply(TextLook.from(style))
    BoxPainter.apply(pane, BoxLook.from(style), TEXT_PADDING)
  }
}
