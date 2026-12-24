package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedPasswordField
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedTextField
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.TextInputPaint
import com.avi12.intellijsvelte.ui.paint.TextLook
import com.avi12.intellijsvelte.ui.style.Edges
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.wire.Field
import com.intellij.ui.DocumentAdapter
import com.intellij.util.ui.ComponentWithEmptyText
import javax.swing.JTextField
import javax.swing.event.DocumentEvent
import javax.swing.text.JTextComponent

internal val TEXT_PADDING = Edges(3, 6, 3, 6)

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

  override val attributes: Map<String, AttributeSetter>
    get() = lineAttributes()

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
  private val context: WidgetContext
) : SingleLineWidget<PointedTextField>(context, PointedTextField()) {
  private var completion: FieldSuggestions? = null

  override val attributes: Map<String, AttributeSetter>
    get() = lineAttributes() + (Attribute.SUGGESTIONS to ::suggest)

  private var style: Style? = null

  override fun styleChanged(style: Style) {
    super.styleChanged(style)
    this.style = style
    completion?.let(::paintList)
  }

  private fun suggest(value: JsonValue) {
    val current = completion ?: FieldSuggestions(component) { context.emit(EventName.SUBMIT, valuePayload(component)) }
    current.items = value.stringsOrEmpty()
    completion = current
    paintList(current)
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
) : SingleLineWidget<PointedPasswordField>(context, PointedPasswordField())
