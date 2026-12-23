package com.avi12.intellijsvelte.cosmetics

import com.avi12.intellijsvelte.language.RecentMap
import java.util.concurrent.CompletableFuture

/**
 * The last answer per key, for painting: [get] never waits. A key whose stamp changed is asked about once more and
 * keeps showing its last answer meanwhile. The least recently used keys are forgotten past [capacity].
 */
internal class LatestCache<Key : Any, Stamp : Any, Value : Any>(
  capacity: Int,
  private val empty: Value
) {
  private class Entry<Stamp, Value>(
    var stamp: Stamp?,
    var value: Value
  )

  private val entries = RecentMap<Key, Entry<Stamp, Value>>(capacity)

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
}
