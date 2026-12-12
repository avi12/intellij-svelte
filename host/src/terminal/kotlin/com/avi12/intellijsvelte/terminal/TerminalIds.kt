package com.avi12.intellijsvelte.terminal

import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.process.HostService
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.components.Service
import com.intellij.openapi.components.service
import com.intellij.openapi.project.Project
import com.intellij.openapi.util.Disposer
import com.intellij.terminal.ui.TerminalWidget
import com.intellij.ui.content.Content
import java.util.WeakHashMap
import java.util.concurrent.atomic.AtomicInteger

/**
 * The ids the app knows the project's terminal tabs by, given the first time the app sees a tab (one it opened, or
 * one the user did), for as long as the tab lives; a new run of the app finds the same tab under the same id. Each
 * tab with an id tells the app, whichever run is current, when its process ends and when it closes. UI thread only.
 */
@Service(Service.Level.PROJECT)
internal class TerminalIds(
  private val project: Project
) {
  private val ids = WeakHashMap<TerminalWidget, String>()
  private val counter = AtomicInteger()

  fun peek(widget: TerminalWidget): String? = ids[widget]

  fun idOf(
    widget: TerminalWidget,
    content: Content
  ): String = ids[widget] ?: counter.incrementAndGet().toString().also { id -> watch(widget, content, id) }

  private fun watch(
    widget: TerminalWidget,
    content: Content,
    terminalId: String
  ) {
    ids[widget] = terminalId
    val exited = { tell(MessageType.TERMINAL_EXITED, exitReport(terminalId, exitCodeOf(widget))) }
    widget.addTerminationCallback(exited, content)
    Disposer.register(
      content
    ) { tell(MessageType.TERMINAL_CLOSED, jsonObject(Field.TERMINAL_ID to terminalId.toJson())) }
  }

  // The process has ended: waiting for it returns at once
  private fun exitCodeOf(widget: TerminalWidget): Int? =
    widget.ttyConnector?.let { runCatching { it.waitFor() }.getOrNull() }

  private fun exitReport(
    terminalId: String,
    exitCode: Int?
  ): JsonValue =
    jsonObject(
      Field.TERMINAL_ID to terminalId.toJson(),
      Field.EXIT_CODE to (exitCode?.toJson() ?: JsonNull)
    )

  private fun tell(
    type: String,
    data: JsonValue
  ) {
    if (!project.isDisposed) {
      project.service<HostService>().send(type, data)
    }
  }
}
