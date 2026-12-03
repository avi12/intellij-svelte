package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.intOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.ScrollbarLook
import com.avi12.intellijsvelte.ui.paint.ScrollbarPainter
import com.avi12.intellijsvelte.ui.paint.TextInputPaint
import com.avi12.intellijsvelte.ui.paint.TextLook
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.wire.Field
import com.intellij.openapi.actionSystem.CustomShortcutSet
import com.intellij.openapi.project.DumbAwareAction
import com.intellij.ui.DocumentAdapter
import com.intellij.ui.components.JBPasswordField
import com.intellij.ui.components.JBScrollPane
import com.intellij.ui.components.JBTextArea
import com.intellij.ui.components.fields.ExtendableTextField
import com.intellij.util.ui.ComponentWithEmptyText
import java.awt.event.ActionEvent
import java.awt.event.InputEvent
import java.awt.event.KeyEvent
import javax.swing.AbstractAction
import javax.swing.JComponent
import javax.swing.JTextField
import javax.swing.KeyStroke
import javax.swing.event.DocumentEvent
import javax.swing.text.DefaultEditorKit
import javax.swing.text.JTextComponent

private val TEXT_PADDING = Edges(3, 6, 3, 6)
private const val SUBMIT_ACTION = "intellij-svelte.submit"

internal fun valuePayload(input: JTextComponent): JsonValue = jsonObject(Field.VALUE to input.text.toJson())

/** Leaves the text, and with it the caret, alone when it already is what the app says. */
internal fun setValue(
  input: JTextComponent,
  value: JsonValue
) {
  val text = value.stringOrNull().orEmpty()
  val isChanged = input.text != text
  if (isChanged) {
    input.text = text
  }
}

internal fun emitInput(
  input: JTextComponent,
  context: WidgetContext
) {
  input.document.addDocumentListener(
    object : DocumentAdapter() {
      override fun textChanged(event: DocumentEvent) = context.emit(EventName.INPUT, valuePayload(input))
    }
  )
}

/** One line of text, shown as typed or masked; Enter is reported as a submit. */
internal open class SingleLineWidget<Field>(
  context: WidgetContext,
  final override val component: Field
) : Widget() where Field : JTextField, Field : ComponentWithEmptyText {
  private val paint = TextInputPaint(component)

  override val attributes: Map<String, AttributeSetter> by lazy { lineAttributes() }

  protected fun lineAttributes(): Map<String, AttributeSetter> =
    mapOf(
      Attribute.VALUE to { setValue(component, it) },
      Attribute.PLACEHOLDER to { paint.setPlaceholder(it.stringOrNull().orEmpty()) }
    )

  init {
    emitInput(component, context)
    component.addActionListener { context.emit(EventName.SUBMIT, valuePayload(component)) }
  }

  override fun styleChanged(style: Style) {
    paint.apply(TextLook.from(style))
    BoxPainter.apply(component, BoxLook.from(style), TEXT_PADDING)
  }
}

internal class TextFieldWidget(
  context: WidgetContext
) : SingleLineWidget<ExtendableTextField>(context, ExtendableTextField()) {
  private var completion: FieldSuggestions? = null

  override val attributes: Map<String, AttributeSetter> by lazy {
    val suggestions: AttributeSetter = {
      val items = it.stringsOrEmpty()
      val current =
        completion ?: FieldSuggestions(component) { context.emit(EventName.SUBMIT, valuePayload(component)) }
      current.items = items
      completion = current
      paintList(current)
    }
    lineAttributes() + (Attribute.SUGGESTIONS to suggestions)
  }

  private var style: Style? = null

  override fun styleChanged(style: Style) {
    super.styleChanged(style)
    this.style = style
    completion?.let(::paintList)
  }

  private fun paintList(list: FieldSuggestions) {
    val current = style ?: return
    val box = BoxLook.from(current)
    list.paint(box.background, current.color, TextLook.from(current))
  }
}

/** A field that shows dots for what is typed; its value is the text all the same. */
internal class PasswordFieldWidget(
  context: WidgetContext
) : SingleLineWidget<JBPasswordField>(context, JBPasswordField())

internal class TextAreaWidget(
  context: WidgetContext
) : Widget() {
  private val area: JBTextArea = UiFontTextArea()
  private val pane = JBScrollPane(area)
  private val paint = TextInputPaint(area)
  override val component: JComponent = pane
  override val control: JComponent
    get() = area

  override val attributes: Map<String, AttributeSetter> =
    mapOf(
      Attribute.VALUE to { setValue(area, it) },
      Attribute.ROWS to { area.rows = it.intOrNull() ?: 0 },
      Attribute.PLACEHOLDER to { area.emptyText.text = it.stringOrNull().orEmpty() },
      Attribute.IS_SUBMITTED_ON_ENTER to { isSubmittedOnEnter = it.booleanOrNull() == true },
      Attribute.IS_READ_ONLY to { area.isEditable = it.booleanOrNull() != true }
    )

  private var isSubmittedOnEnter = false

  init {
    area.lineWrap = true
    area.wrapStyleWord = true
    emitInput(area, context)
    submitOnEnter(context)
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
   * The IDE runs its keymap before Swing's, and in an area embedded in an editor its Enter would edit the file behind.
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
    ScrollbarPainter.apply(pane, ScrollbarLook.from(style))
  }
}
