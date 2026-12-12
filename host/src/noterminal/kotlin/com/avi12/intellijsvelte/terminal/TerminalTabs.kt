package com.avi12.intellijsvelte.terminal

import com.intellij.openapi.project.Project

/**
 * A plugin built without the terminal: its build found no import of `intellij-svelte/terminal`, so the host was
 * compiled without the terminal plugin. Every call says how to get it.
 */
private object MissingTerminalTabs : TerminalTabs {
  override fun open(opening: TerminalOpening): TerminalEntry = missing()

  override fun list(): List<TerminalEntry> = missing()

  override fun show(
    terminalId: String,
    isFocused: Boolean
  ): Unit = missing()

  override fun send(
    terminalId: String,
    input: TerminalInput
  ): Unit = missing()

  override fun close(terminalId: String): Unit = missing()

  private fun missing(): Nothing =
    error("This plugin was built without the terminal: import it from \"intellij-svelte/terminal\" and build again")
}

/** No terminal in this build: every call fails with the step that adds it. */
internal fun Project.terminalTabs(): TerminalTabs = MissingTerminalTabs
