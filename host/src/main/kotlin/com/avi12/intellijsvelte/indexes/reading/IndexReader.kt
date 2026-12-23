package com.avi12.intellijsvelte.indexes.reading

import com.avi12.intellijsvelte.indexes.presence.ProjectIndex
import com.intellij.openapi.components.service
import com.intellij.openapi.progress.ProgressManager
import com.intellij.openapi.project.Project
import kotlinx.coroutines.sync.Semaphore
import kotlin.time.Duration

/** How many read actions of this project's queries run at once: enough to use the cores, few enough to leave some. Not measured. */
private const val PARALLEL_READS = 4

/**
 * Reads the plugin's indexes in short read actions: one lists the keys, then each looks up a chunk of them. A write (the
 * user typing) gets in between two of them, so what a key answers with is whole, but keys read before and after an edit
 * are not of one moment.
 *
 * Each call waits for an index up to its limit, and answers null when there was none to read. When the index goes while a
 * call reads, the call starts over with what is left of its limit.
 */
internal class IndexReader(
  private val project: Project
) {
  private val index: ProjectIndex = project.service()
  private val workers = Semaphore(PARALLEL_READS)

  /** Where [key] occurs, or every key when it is null: ordered by key, then path, then offset. */
  suspend fun occurrences(
    name: String,
    key: String?,
    limit: Duration
  ): List<Occurrence>? {
    val source = IndexSource(project, name)
    return index.readWithin(limit) {
      val wanted = key?.let(::listOf) ?: storedKeys(source)
      wanted?.let { keys -> lookUp(source, keys) { occurrences(it) } }
    }
  }

  /** The keys the project's files hold, sorted. */
  suspend fun keys(
    name: String,
    limit: Duration
  ): List<String>? {
    val source = IndexSource(project, name)
    return index.readWithin(limit) {
      storedKeys(source)?.let { keys -> lookUp(source, keys) { key -> listOf(key).filter(::isUsed) } }
    }
  }

  private suspend fun storedKeys(source: IndexSource): List<String>? =
    index.readNow { source.queries().storedKeys() }?.sorted()

  private suspend fun <Found> lookUp(
    source: IndexSource,
    keys: List<String>,
    find: IndexQueries.(key: String) -> List<Found>
  ): List<Found>? =
    readInChunks(keys, workers) { chunk ->
      index.readNow {
        val queries = source.queries()
        chunk.flatMap { key ->
          ProgressManager.checkCanceled()
          queries.find(key)
        }
      }
    }
}
