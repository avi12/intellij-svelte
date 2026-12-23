package com.avi12.intellijsvelte.bridge.values

import java.util.concurrent.ConcurrentLinkedQueue

/** What numbers the objects of an answer. */
internal interface HandleKeeper {
  fun put(value: Any): Int
}

/**
 * The objects one call puts into the [table]. The app lets go of those it was told of; [release] is for a call that
 * failed or was given up, whose objects nobody knows.
 */
internal class CallHandles(
  private val table: HandleTable
) : HandleKeeper {
  private val ids = ConcurrentLinkedQueue<Int>()

  override fun put(value: Any): Int = table.put(value).also(ids::add)

  fun release() = table.release(ids)
}
