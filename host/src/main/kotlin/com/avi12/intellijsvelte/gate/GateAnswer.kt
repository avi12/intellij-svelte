package com.avi12.intellijsvelte.gate

import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference

/**
 * Whether the plugin is active, as it was found last. An answer holds for the changes heard before it was looked for, so
 * a change that comes during the search is not lost: the next question searches again. Any thread.
 */
internal class GateAnswer {
  private data class Known(
    val isActive: Boolean,
    val asOf: Long
  )

  private val changes = AtomicLong()
  private val known = AtomicReference<Known?>(null)

  /** Something the answer depends on changed. */
  fun forget() {
    changes.incrementAndGet()
  }

  /** The answer, from [find] when a change was heard since the last one; [onTurned] runs when it is not what it was. */
  fun get(
    find: () -> Boolean,
    onTurned: () -> Unit
  ): Boolean {
    val asOf = changes.get()
    known.get()?.takeIf { it.asOf == asOf }?.let { return it.isActive }
    val found = Known(find(), asOf)
    val last = known.getAndUpdate { kept -> kept?.takeIf { it.asOf > asOf } ?: found } ?: return found.isActive
    // Another thread asked after a later change, and its answer stands
    val isOutrun = last.asOf > asOf
    if (isOutrun) {
      return last.isActive
    }

    val isTurned = last.isActive != found.isActive
    if (isTurned) {
      onTurned()
    }
    return found.isActive
  }
}
