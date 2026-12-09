package com.avi12.intellijsvelte.split

import java.util.function.Consumer

/** The backend's switchboard between the app and a frontend, holding the lines of whichever is not there yet. */
internal class SplitRelay(
  private val isBackend: Boolean
) {
  private var frontend: Consumer<String>? = null
  private var app: Consumer<String>? = null
  private var hasStarted = false
  private val forFrontend = ArrayDeque<String>()
  private val forApp = ArrayDeque<String>()

  /** A frontend that connects takes the place of the one before it. Returns what takes its lines. */
  @Synchronized
  fun connectFrontend(sink: Consumer<String>): Consumer<String> {
    frontend = sink
    drain(forFrontend, sink)
    return Consumer(::fromFrontend)
  }

  /** The app greeted: what the frontend said meanwhile reaches it. */
  @Synchronized
  fun appStarted(sink: Consumer<String>) {
    app = sink
    val isRestart = hasStarted
    hasStarted = true
    if (isRestart) {
      // What was said to the process before says nothing to this one
      forApp.clear()
      toFrontend(SplitRouting.restartedLine())
    }
    drain(forApp, sink)
  }

  @Synchronized
  fun appStopped() {
    app = null
  }

  /** Takes a line of the app that is for the screen; false for one the backend handles itself. */
  @Synchronized
  fun fromApp(line: String): Boolean {
    val isForFrontend = isBackend && SplitRouting.isForFrontend(line)
    if (isForFrontend) {
      toFrontend(line)
    }
    return isForFrontend
  }

  @Synchronized
  private fun fromFrontend(line: String) {
    app?.accept(line) ?: hold(forApp, line)
  }

  private fun toFrontend(line: String) {
    frontend?.accept(line) ?: hold(forFrontend, line)
  }

  private fun hold(
    queue: ArrayDeque<String>,
    line: String
  ) {
    queue.addLast(line)
    val isOverfull = queue.size > HELD_LINES
    if (isOverfull) {
      queue.removeFirst()
    }
  }

  private fun drain(
    queue: ArrayDeque<String>,
    sink: Consumer<String>
  ) {
    queue.forEach(sink::accept)
    queue.clear()
  }

  private companion object {
    const val HELD_LINES = 1000
  }
}
