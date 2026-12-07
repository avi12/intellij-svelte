package com.avi12.intellijsvelte.projecttree

import java.util.concurrent.CompletableFuture

/**
 * Gathers the questions asked in a short while into one per group: [schedule] runs the sending later, and [send]
 * answers a group's items in their order.
 */
internal class Batcher<Item : Any, Value : Any>(
  private val limit: Int,
  private val schedule: (() -> Unit) -> Unit,
  private val send: (String, List<Item>) -> CompletableFuture<List<Value>>
) {
  private class Waiting<Item, Value>(
    val item: Item,
    val answer: CompletableFuture<Value>
  )

  private val queued = LinkedHashMap<String, MutableList<Waiting<Item, Value>>>()

  fun ask(
    group: String,
    item: Item
  ): CompletableFuture<Value> {
    val answer = CompletableFuture<Value>()
    val isFirst =
      synchronized(queued) {
        val wasEmpty = queued.isEmpty()
        queued.getOrPut(group) { mutableListOf() }.add(Waiting(item, answer))
        wasEmpty
      }
    if (isFirst) {
      schedule(::flush)
    }
    return answer
  }

  private fun flush() {
    val taken = synchronized(queued) { LinkedHashMap(queued).also { queued.clear() } }
    for ((group, waiting) in taken) {
      waiting.chunked(limit).forEach { sendChunk(group, it) }
    }
  }

  private fun sendChunk(
    group: String,
    chunk: List<Waiting<Item, Value>>
  ) {
    send(group, chunk.map { it.item }).whenComplete { values, failure ->
      chunk.forEachIndexed { index, waiting ->
        val value = values?.getOrNull(index)
        val isUnanswered = value == null
        if (isUnanswered) {
          waiting.answer.completeExceptionally(failure ?: IllegalStateException("$group left a node unanswered"))
        } else {
          waiting.answer.complete(value)
        }
      }
    }
  }
}
