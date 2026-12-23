package com.avi12.intellijsvelte.indexes.reading

import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Deferred
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit

/** How many keys one read action looks up: small, since a write waits for it or makes it start over. Not measured. */
internal const val KEYS_PER_READ = 64

/** Starts [read] now, which runs once [workers] lets it in. */
private fun <Found> CoroutineScope.inTurn(
  workers: Semaphore,
  read: suspend () -> Found
): Deferred<Found> = async { workers.withPermit { read() } }

/**
 * Hands [keys] to [read] a chunk at a time, as many chunks at once as [workers] lets in, and joins what they found in the
 * order of [keys], whichever chunk ended first.
 *
 * @return What the chunks found, or null when one of them had no index to read.
 */
internal suspend fun <Found> readInChunks(
  keys: List<String>,
  workers: Semaphore,
  read: suspend (chunk: List<String>) -> List<Found>?
): List<Found>? {
  val answers =
    coroutineScope {
      val reads = keys.chunked(KEYS_PER_READ).map { chunk -> inTurn(workers) { read(chunk) } }
      reads.awaitAll()
    }
  val found = answers.filterNotNull()
  val isComplete = found.size == answers.size
  return found.flatten().takeIf { isComplete }
}
