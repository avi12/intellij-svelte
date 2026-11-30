package com.avi12.intellijsvelte.statusbar

import com.avi12.intellijsvelte.json.JsonValue
import com.intellij.openapi.Disposable
import com.intellij.openapi.components.Service
import com.intellij.openapi.util.Disposer
import java.util.concurrent.ConcurrentHashMap

/**
 * What the app last said about each status bar widget, by id, and who shows it. The app writes it from the wire and
 * the widget reads it as it is drawn, so drawing never asks the app.
 */
@Service(Service.Level.PROJECT)
class StatusBarWidgetStates {
  private val states = ConcurrentHashMap<String, WidgetState>()
  private val shown = ConcurrentHashMap<String, (WidgetState) -> Unit>()

  internal fun stateOf(widgetId: String): WidgetState = states[widgetId] ?: WidgetState()

  @Synchronized
  internal fun update(
    widgetId: String,
    update: JsonValue
  ) {
    val state = stateOf(widgetId).updatedBy(update)
    states[widgetId] = state
    shown[widgetId]?.invoke(state)
  }

  /** Calls [onChange] with the new state whenever the app updates the widget, until [parent] is disposed. */
  internal fun show(
    widgetId: String,
    parent: Disposable,
    onChange: (WidgetState) -> Unit
  ) {
    shown[widgetId] = onChange
    Disposer.register(parent) { shown.remove(widgetId) }
  }
}
