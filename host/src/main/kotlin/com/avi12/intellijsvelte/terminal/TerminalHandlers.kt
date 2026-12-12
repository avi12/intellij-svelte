package com.avi12.intellijsvelte.terminal

import com.avi12.intellijsvelte.ide.IdeContext
import com.avi12.intellijsvelte.ide.IdeHandler
import com.avi12.intellijsvelte.json.JsonArray
import com.avi12.intellijsvelte.json.JsonNull
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import com.avi12.intellijsvelte.wire.MessageType
import com.intellij.openapi.application.EDT
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

private fun TerminalEntry.toJson(): JsonValue =
  jsonObject(
    Field.TERMINAL_ID to terminalId.toJson(),
    Field.NAME to name.toJson(),
    Field.IS_RUNNING to isRunning.toJson()
  )

/** The tabs of the Terminal tool window, on the UI thread, where the terminal plugin makes and changes them. */
internal fun IdeContext.terminalHandlers(): Map<String, IdeHandler> {
  val tabs = project.terminalTabs()

  suspend fun <Result> onUi(block: () -> Result): Result = withContext(Dispatchers.EDT) { block() }

  return mapOf(
    MessageType.CREATE_TERMINAL to { data -> onUi { tabs.open(TerminalOpening.of(data)).toJson() } },
    MessageType.LIST_TERMINALS to { onUi { JsonArray(tabs.list().map { it.toJson() }) } },
    MessageType.SHOW_TERMINAL to { data ->
      val isFocused = data.member(Field.IS_FOCUSED).booleanOrNull() ?: true
      onUi { tabs.show(data.requireString(Field.TERMINAL_ID), isFocused) }
      JsonNull
    },
    MessageType.SEND_TERMINAL_TEXT to { data ->
      onUi { tabs.send(data.requireString(Field.TERMINAL_ID), TerminalInput.of(data)) }
      JsonNull
    },
    MessageType.CLOSE_TERMINAL to { data ->
      onUi { tabs.close(data.requireString(Field.TERMINAL_ID)) }
      JsonNull
    }
  )
}
