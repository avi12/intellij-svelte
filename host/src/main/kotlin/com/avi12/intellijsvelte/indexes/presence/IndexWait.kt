package com.avi12.intellijsvelte.indexes.presence

import kotlinx.coroutines.withTimeoutOrNull
import kotlin.time.Duration
import kotlin.time.TimeSource

/**
 * What [read] finds once there is an index. It reads at once, and as long as it finds none it waits with [awaitIndex] and
 * reads again. Only the waiting is cut off, never a read, and [limit] covers all of it: zero reads what there is now,
 * [Duration.INFINITE] never gives up.
 *
 * @return What was found, or null when there was no index to read in that time.
 */
internal suspend fun <Found : Any> readOnceIndexed(
  limit: Duration,
  awaitIndex: suspend () -> Unit,
  read: suspend () -> Found?
): Found? {
  val deadline = TimeSource.Monotonic.markNow() + limit
  while (true) {
    read()?.let { return it }
    withTimeoutOrNull(-deadline.elapsedNow()) { awaitIndex() } ?: return null
  }
}
