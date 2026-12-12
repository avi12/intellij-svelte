package com.avi12.intellijsvelte.terminal

import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.requireString
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.wire.Field

/** A terminal tab to open: what `createTerminal` sent, the defaults filled in by the app's schema. */
internal data class TerminalOpening(
  val name: String,
  val commandLine: String?,
  val workingDirectory: String?,
  val environment: Map<String, String>,
  val icon: JsonValue,
  val isFocused: Boolean
) {
  companion object {
    fun of(data: JsonValue): TerminalOpening =
      TerminalOpening(
        name = data.requireString(Field.NAME),
        commandLine = data.member(Field.COMMAND_LINE).stringOrNull(),
        workingDirectory = data.member(Field.CWD).stringOrNull(),
        environment =
          (data.member(Field.ENV) as? JsonObject)
            ?.members
            ?.mapNotNull { (key, value) -> value.stringOrNull()?.let { key to it } }
            ?.toMap()
            .orEmpty(),
        icon = data.member(Field.ICON),
        isFocused = data.member(Field.IS_FOCUSED).booleanOrNull() ?: true
      )
  }
}

/** Text for a terminal's process: as typed, Enter pressed after it when [shouldExecute], as one paste when asked. */
internal data class TerminalInput(
  val text: String,
  val shouldExecute: Boolean,
  val isBracketedPaste: Boolean
) {
  /** What the process reads: a bracketed paste is marked so a prompt takes several lines as one. */
  fun bytes(): ByteArray {
    val pasted =
      if (isBracketedPaste) {
        "$PASTE_START$text$PASTE_END"
      } else {
        text
      }
    val typed =
      if (shouldExecute) {
        "$pasted$ENTER"
      } else {
        pasted
      }
    return typed.toByteArray(Charsets.UTF_8)
  }

  companion object {
    private const val PASTE_START = "\u001b[200~"
    private const val PASTE_END = "\u001b[201~"
    private const val ENTER = "\r"

    fun of(data: JsonValue): TerminalInput =
      TerminalInput(
        text = data.requireString(Field.TEXT),
        shouldExecute = data.member(Field.SHOULD_EXECUTE).booleanOrNull() ?: true,
        isBracketedPaste = data.member(Field.IS_BRACKETED_PASTE).booleanOrNull() ?: false
      )
  }
}

/** A terminal tab as the app sees it: the id the host gave it, its title, and whether its process runs. */
internal data class TerminalEntry(
  val terminalId: String,
  val name: String,
  val isRunning: Boolean
)

/** The tabs of a project's Terminal tool window; `Project.terminalTabs()` gives them (UI thread only). */
internal interface TerminalTabs {
  fun open(opening: TerminalOpening): TerminalEntry

  fun list(): List<TerminalEntry>

  fun show(
    terminalId: String,
    isFocused: Boolean
  )

  fun send(
    terminalId: String,
    input: TerminalInput
  )

  fun close(terminalId: String)
}
