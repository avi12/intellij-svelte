package com.avi12.intellijsvelte.process

import java.nio.file.Path

/**
 * In a development run, the wait for an edit after the app's process ended on its own: what it failed over is likely in
 * the code, so another is started as soon as that changes.
 */
internal class EditWait(
  private val log: (String) -> Unit,
  private val onEdited: () -> Unit
) {
  @Volatile
  private var waiting: NodeProcess? = null

  /** Runs [script], which ends well at the next edit. */
  fun begin(script: Path) {
    val started = NodeProcess.start(pluginPath(), script = script) { log("[revive] $it") }
    waiting = started
    started.onExit { exitCode ->
      val isEdited = exitCode == 0 && waiting === started
      if (isEdited) {
        onEdited()
      }
    }
  }

  fun end() {
    val ended = waiting
    waiting = null
    ended?.stop()
  }
}
