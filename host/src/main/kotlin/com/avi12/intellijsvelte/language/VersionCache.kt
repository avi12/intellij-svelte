package com.avi12.intellijsvelte.language

import java.util.concurrent.CompletableFuture

/**
 * What the app answered, per key (a file and a provider) and for one version at a time: an answer is asked for once
 * however many callers want it, and an answer for another version is replaced, never served. The least recently
 * used keys are forgotten past [capacity]. An answer that failed stays until the version changes, so a broken
 * provider is not asked again and again.
 */
internal class VersionCache<Key : Any, Version : Any, Value : Any>(
  capacity: Int
) {
  private class Entry<Version, Value>(
    val version: Version,
    val answer: CompletableFuture<Value>
  )

  private val entries = RecentMap<Key, Entry<Version, Value>>(capacity)

  /** The answer for exactly this version when it has arrived, else null; never waits. */
  @Synchronized
  fun peek(
    key: Key,
    version: Version
  ): Value? {
    val answer = entries[key]?.takeIf { it.version == version }?.answer ?: return null
    val hasArrived = answer.isDone && !answer.isCompletedExceptionally
    return answer.takeIf { hasArrived }?.getNow(null)
  }

  /** The answer for this version: the one already asked for, or the one [load] asks for now. */
  @Synchronized
  fun get(
    key: Key,
    version: Version,
    load: () -> CompletableFuture<Value>
  ): CompletableFuture<Value> {
    entries[key]?.takeIf { it.version == version }?.let { return it.answer }
    val answer = load()
    entries[key] = Entry(version, answer)
    return answer
  }
}
