package com.avi12.intellijsvelte.run.tests

import java.util.concurrent.CompletableFuture

/**
 * Sends a process's output to be translated, one question at a time and in order: what arrives while one is out goes
 * with the next. Output that could not be translated is shown as it is.
 */
internal class OutputPipe(
  private val translate: (text: String, isDone: Boolean) -> CompletableFuture<String>,
  private val show: (String) -> Unit
) {
  private val waiting = StringBuilder()
  private var last: CompletableFuture<Unit> = CompletableFuture.completedFuture(Unit)

  @Synchronized
  fun add(text: String) {
    waiting.append(text)
    last = last.thenCompose { send(isDone = false) }
  }

  /** Ends the run; completes when everything has been shown. */
  @Synchronized
  fun finish(): CompletableFuture<Unit> {
    last = last.thenCompose { send(isDone = true) }
    return last
  }

  @Synchronized
  private fun take(): String {
    val text = waiting.toString()
    waiting.setLength(0)
    return text
  }

  private fun send(isDone: Boolean): CompletableFuture<Unit> {
    val text = take()
    val hasNothing = text.isEmpty() && !isDone
    if (hasNothing) {
      return CompletableFuture.completedFuture(Unit)
    }
    return translate(text, isDone).handle { translated, _ -> show(translated ?: text) }
  }
}
