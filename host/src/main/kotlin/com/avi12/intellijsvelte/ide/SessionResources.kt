package com.avi12.intellijsvelte.ide

import com.intellij.openapi.components.Service
import java.util.concurrent.CopyOnWriteArrayList

/**
 * What the app made in the IDE that must not outlive it (highlighters, embeds, listeners): each area says how to
 * take its own away, and all of it goes when the app's process ends. A development run, which
 * starts the app again, keeps what the next run takes over.
 */
@Service(Service.Level.PROJECT)
internal class SessionResources {
  /** A cleanup a development run leaves out between two runs of the app. In the same list, which keeps its shape. */
  private class FinalCleanup(
    private val cleanup: () -> Unit
  ) : () -> Unit {
    override fun invoke() = cleanup()
  }

  private val cleanups = CopyOnWriteArrayList<() -> Unit>()

  fun onEnd(cleanup: () -> Unit) {
    cleanups += cleanup
  }

  /** As [onEnd], but what [cleanup] would take away stays for a development run's next app, which takes it over. */
  fun onFinalEnd(cleanup: () -> Unit) {
    cleanups += FinalCleanup(cleanup)
  }

  /** The app's process ended; [isAppReturning] when a development run is about to start another. */
  fun end(isAppReturning: Boolean = false) {
    for (cleanup in cleanups) {
      val isKept = isAppReturning && cleanup is FinalCleanup
      if (!isKept) {
        runCatching(cleanup)
      }
    }
  }
}
