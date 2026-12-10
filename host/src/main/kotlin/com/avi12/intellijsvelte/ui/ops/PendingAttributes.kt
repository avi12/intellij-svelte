package com.avi12.intellijsvelte.ui.ops

import com.avi12.intellijsvelte.json.JsonValue

/**
 * The values no widget took. In a development run the component that sends a new attribute can arrive before the class
 * that reads it, and it never sends the value again, so each is kept until a later try takes it.
 */
internal class PendingAttributes {
  private val waiting = LinkedHashMap<Pair<Int, String>, JsonValue>()

  val isEmpty: Boolean
    get() = waiting.isEmpty()

  /** Keeps the newest value of a node's attribute while it is not taken. */
  fun note(
    id: Int,
    name: String,
    value: JsonValue,
    isTaken: Boolean
  ) {
    val key = id to name
    if (isTaken) {
      waiting.remove(key)
      return
    }
    waiting[key] = value
  }

  /** Offers every value again, and forgets those [isSettled] says need no further try. */
  fun retry(isSettled: (id: Int, name: String, value: JsonValue) -> Boolean) {
    waiting.entries.removeIf { (key, value) -> isSettled(key.first, key.second, value) }
  }

  fun clear() = waiting.clear()
}
