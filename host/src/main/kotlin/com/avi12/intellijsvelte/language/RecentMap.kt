package com.avi12.intellijsvelte.language

private const val INITIAL_CAPACITY = 16
private const val LOAD_FACTOR = 0.75f

/** A map that forgets its least recently used key past [capacity]. Not for several threads unless it is guarded. */
internal class RecentMap<Key, Value>(
  private val capacity: Int
) : LinkedHashMap<Key, Value>(INITIAL_CAPACITY, LOAD_FACTOR, true) {
  override fun removeEldestEntry(eldest: MutableMap.MutableEntry<Key, Value>): Boolean = size > capacity
}
