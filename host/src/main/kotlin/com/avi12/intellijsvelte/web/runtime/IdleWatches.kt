package com.avi12.intellijsvelte.web.runtime

import com.avi12.intellijsvelte.ide.IdeContext
import java.util.concurrent.ConcurrentHashMap

/** One watcher for each of the app's detectors, by the id the app gave it. */
internal class IdleWatches(
  private val context: IdeContext
) {
  private val watchers = ConcurrentHashMap<Int, IdleWatcher>()

  fun watch(
    watchId: Int,
    threshold: Int
  ) {
    end(watchId)
    watchers[watchId] = IdleWatcher(context, watchId, threshold.toLong()).also(IdleWatcher::start)
  }

  fun end(watchId: Int) {
    watchers.remove(watchId)?.stop()
  }

  fun stop() {
    watchers.values.forEach(IdleWatcher::stop)
    watchers.clear()
  }
}
