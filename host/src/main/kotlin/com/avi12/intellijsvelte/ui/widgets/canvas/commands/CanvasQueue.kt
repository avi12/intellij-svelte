package com.avi12.intellijsvelte.ui.widgets.canvas.commands

import com.intellij.openapi.diagnostic.logger
import com.intellij.util.concurrency.AppExecutorUtil
import kotlinx.coroutines.asCoroutineDispatcher

/**
 * The one thread every canvas is painted on, off the UI thread. One for all of them keeps the order of the plugin's
 * calls, so a canvas drawn onto another one is read as it was then.
 */
internal object CanvasQueue {
  private val executor by lazy {
    AppExecutorUtil.createBoundedApplicationPoolExecutor("intellij-svelte canvas", 1)
  }

  val dispatcher by lazy { executor.asCoroutineDispatcher() }

  fun submit(work: () -> Unit) {
    executor.execute {
      runCatching(work).onFailure { logger<CanvasQueue>().warn("A canvas could not be painted", it) }
    }
  }
}
