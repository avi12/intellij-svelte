package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.json.stringsOrEmpty
import com.avi12.intellijsvelte.ui.Attribute
import com.avi12.intellijsvelte.ui.AttributeSetter
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.WidgetContext
import com.avi12.intellijsvelte.ui.interaction.pointer.PointedSearchField
import com.avi12.intellijsvelte.ui.paint.BoxLook
import com.avi12.intellijsvelte.ui.paint.BoxPainter
import com.avi12.intellijsvelte.ui.paint.TextInputPaint
import com.avi12.intellijsvelte.ui.paint.TextLook
import com.avi12.intellijsvelte.ui.style.Style
import javax.swing.JComponent

/** The IDE's search search (magnifier, clear and a history list); Enter reports a submit. */
internal class SearchFieldWidget(
  context: WidgetContext
) : Widget() {
  private val search = PointedSearchField()
  private val paint = TextInputPaint(search.textEditor)

  override val component = search
  override val control: JComponent
    get() = search.textEditor

  override val attributes: Map<String, AttributeSetter>
    get() =
      mapOf(
        Attribute.VALUE to { setValue(search.textEditor, it) },
        Attribute.PLACEHOLDER to { paint.setPlaceholder(it.stringOrNull().orEmpty()) },
        Attribute.HISTORY to { search.setHistory(it.stringsOrEmpty()) }
      )

  init {
    emitInput(search.textEditor, context)
    search.textEditor.addActionListener {
      search.addCurrentTextToHistory()
      context.emit(EventName.SUBMIT, valuePayload(search.textEditor))
    }
  }

  override fun styleChanged(style: Style) {
    paint.apply(TextLook.from(style))
    // The box around it is painted as any element's is; the outline is the input's own
    val box = BoxLook.from(Style(interaction = style.interaction))
    BoxPainter.apply(search.textEditor, box, TEXT_PADDING)
  }
}
