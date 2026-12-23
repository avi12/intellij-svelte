package com.avi12.intellijsvelte.indexes.presence

import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.jsonObject
import com.avi12.intellijsvelte.json.toJson
import com.avi12.intellijsvelte.wire.Field
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first

/** Whether a project has an index, and how often that changed before: of two states the app keeps the later one. */
internal data class IndexState(
  val hasIndex: Boolean,
  val revision: Int
) {
  fun toJson(): JsonValue =
    jsonObject(
      Field.HAS_INDEX to hasIndex.toJson(),
      Field.REVISION to revision.toJson()
    )
}

/**
 * Follows whether there is an index. It does not listen by itself: whoever hears of a change calls [refresh], from any
 * thread and as often as it likes, and what [readHasIndex] says then is the state.
 */
internal class IndexStates(
  private val readHasIndex: () -> Boolean
) {
  private val newest = MutableStateFlow(IndexState(readHasIndex(), revision = 0))

  /** The state after the last refresh; a collector gets the latest one, so it may skip some it was too slow for. */
  val states: StateFlow<IndexState> = newest.asStateFlow()

  /**
   * Takes over what is true now. Reading and writing are one step under the lock, so of two threads the one that writes
   * last also read last, and a state that is over never replaces a newer one.
   */
  @Synchronized
  fun refresh(): IndexState {
    val known = newest.value
    val hasIndex = readHasIndex()
    val isChanged = hasIndex != known.hasIndex
    if (isChanged) {
      newest.value = IndexState(hasIndex, known.revision + 1)
    }
    return newest.value
  }

  /**
   * Returns once there is an index. It refreshes first: a caller that just found none may be ahead of the event that
   * says so, and would otherwise be sent back to look again at once. A cancelled wait leaves nothing behind.
   */
  suspend fun awaitIndex() {
    refresh()
    states.first { it.hasIndex }
  }
}
