package com.avi12.intellijsvelte.ide

import com.intellij.openapi.components.Service
import java.util.concurrent.CopyOnWriteArrayList

/**
 * What the app made in the IDE that must not outlive it (highlighters, embeds, listeners): each area says how to
 * take its own away, and all of it goes when the app's process ends.
 */
@Service(Service.Level.PROJECT)
internal class SessionResources {
  private val cleanups = CopyOnWriteArrayList<() -> Unit>()

  fun onEnd(cleanup: () -> Unit) {
    cleanups += cleanup
  }

  fun end() = cleanups.forEach { runCatching(it) }
}
