package com.avi12.intellijsvelte.projecttree

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture

class BatcherTest {
  private val scheduled = mutableListOf<() -> Unit>()
  private val sent = mutableListOf<Pair<String, List<Int>>>()
  private val batches =
    Batcher<Int, Int>(2, { scheduled.add(it) }) { group, items ->
      sent.add(group to items)
      CompletableFuture.completedFuture(items.filter { it > 0 }.map { it * 10 })
    }

  @Test
  fun `questions asked before the sending go together, in chunks per group`() {
    val answers = listOf(1, 2, 3).map { batches.ask("a", it) }
    val other = batches.ask("b", 4)
    assertEquals(1, scheduled.size)
    scheduled.removeAt(0)()
    assertEquals(listOf("a" to listOf(1, 2), "a" to listOf(3), "b" to listOf(4)), sent)
    assertEquals(listOf(10, 20, 30, 40), (answers + other).map { it.getNow(0) })
    batches.ask("a", 5)
    assertEquals(1, scheduled.size)
  }

  @Test
  fun `a node left unanswered fails`() {
    val answer = batches.ask("a", 0)
    scheduled.removeAt(0)()
    assertTrue(answer.isCompletedExceptionally)
  }
}
