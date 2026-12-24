package com.avi12.intellijsvelte.ui.interaction

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.requireInt
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.ui.EventName
import com.avi12.intellijsvelte.ui.Widget
import com.avi12.intellijsvelte.ui.interaction.scroll.IntoView
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollArea
import com.avi12.intellijsvelte.ui.interaction.scroll.ScrollGlide
import com.avi12.intellijsvelte.ui.widgets.input.TextAreaWidget
import com.avi12.intellijsvelte.ui.widgets.layout.ScrollPaneWidget
import com.avi12.intellijsvelte.wire.Field
import java.awt.event.FocusEvent
import java.awt.event.FocusListener
import javax.swing.text.JTextComponent

/**
 * The web's `focus`, `blur`, `scroll` and `selectionchange` of a widget, and `scrollTo` and `setSelectionRange`.
 * Kept outside the widget classes, so a development run that swaps this in changes the shape of none of them.
 */
internal object ControlEvents {
  fun install(
    widget: Widget,
    emit: (name: String, payload: JsonValue) -> Unit
  ) {
    widget.control.addFocusListener(
      object : FocusListener {
        override fun focusGained(event: FocusEvent) {
          emit(EventName.FOCUS, JsonNull)
          // As on the web, an element the user pressed is not moved under the pointer
          if (event.cause in REVEALED) {
            IntoView.reveal(widget.component)
          }
        }

        override fun focusLost(event: FocusEvent) = emit(EventName.BLUR, JsonNull)
      }
    )
    val area = textAreaOf(widget)
    area?.addCaretListener {
      val range =
        jsonObject(
          Field.SELECTION_START to area.selectionStart.toJson(),
          Field.SELECTION_END to area.selectionEnd.toJson()
        )
      emit(EventName.SELECTION_CHANGE, range)
    }
    scrollPaneOf(widget)?.verticalScrollBar?.addAdjustmentListener {
      emit(EventName.SCROLL, jsonObject(Field.SCROLL_TOP to it.value.toJson()))
    }
  }

  // The keyboard moved the focus, or the app asked for it; not a press, nor the window coming back
  private val REVEALED =
    setOf(
      FocusEvent.Cause.TRAVERSAL,
      FocusEvent.Cause.TRAVERSAL_FORWARD,
      FocusEvent.Cause.TRAVERSAL_BACKWARD,
      FocusEvent.Cause.TRAVERSAL_UP,
      FocusEvent.Cause.TRAVERSAL_DOWN,
      FocusEvent.Cause.UNKNOWN
    )

  /** Hands a message to what answers it here; every other widget takes its own. */
  fun receive(
    widget: Widget,
    message: JsonValue
  ) {
    val area = textAreaOf(widget)
    val pane = scrollPaneOf(widget)
    when {
      area != null -> select(area, message)
      pane != null -> scroll(pane, message)
      else -> widget.receive(message)
    }
  }

  /** Content the same commit added is measured first, or the bar would not reach that far yet. */
  private fun scroll(
    pane: ScrollArea,
    message: JsonValue
  ) {
    pane.validate()
    ScrollGlide.to(pane.verticalScrollBar, message.requireInt(Field.SCROLL_TOP), pane.scrolling.isSmooth)
  }

  /** The caret goes to the end of the range, which an equal start makes a caret alone. */
  private fun select(
    area: JTextComponent,
    message: JsonValue
  ) {
    val length = area.document.length
    val start = message.requireInt(Field.SELECTION_START).coerceIn(0, length)
    val end = message.requireInt(Field.SELECTION_END).coerceIn(start, length)
    area.caretPosition = start
    area.moveCaretPosition(end)
  }

  private fun textAreaOf(widget: Widget): JTextComponent? = (widget as? TextAreaWidget)?.control as? JTextComponent

  private fun scrollPaneOf(widget: Widget): ScrollArea? = (widget as? ScrollPaneWidget)?.component
}
