package com.avi12.intellijsvelte.cosmetics

import java.util.concurrent.CompletableFuture

/**
 * The last answer per key, for painting: [get] never waits. A key whose stamp changed is asked about once more and
 * keeps showing its last answer meanwhile. The least recently used keys are forgotten past [capacity].
 */
internal class LatestCache<Key : Any, Stamp : Any, Value : Any>(
  private val capacity: Int,
  private val empty: Value
) {
  private class Entry<Stamp, Value>(
    var stamp: Stamp?,
    var value: Value
  )

  private val entries =
    object : LinkedHashMap<Key, Entry<Stamp, Value>>(INITIAL_CAPACITY, LOAD_FACTOR, true) {
      override fun removeEldestEntry(eldest: MutableMap.MutableEntry<Key, Entry<Stamp, Value>>): Boolean =
        size > capacity
    }

  /** [onChanged] runs when an answer asked for now differs from what was shown. */
  @Synchronized
  fun get(
    key: Key,
    stamp: Stamp,
    load: () -> CompletableFuture<Value>,
    onChanged: () -> Unit
  ): Value {
    val entry = entries.getOrPut(key) { Entry(null, empty) }
    val isOutdated = entry.stamp != stamp
    if (isOutdated) {
      entry.stamp = stamp
      load().thenAccept {
        val isChanged = store(entry, stamp, it)
        if (isChanged) {
          onChanged()
        }
      }
    }
    return entry.value
  }

  @Synchronized
  private fun store(
    entry: Entry<Stamp, Value>,
    stamp: Stamp,
    value: Value
  ): Boolean {
    val isChanged = entry.stamp == stamp && entry.value != value
    if (isChanged) {
      entry.value = value
    }
    return isChanged
  }

  private companion object {
    const val INITIAL_CAPACITY = 16
    const val LOAD_FACTOR = 0.75f
  }
}
