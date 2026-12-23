package com.avi12.intellijsvelte.indexes.reading

import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.sync.Semaphore
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import java.util.concurrent.atomic.AtomicInteger

private const val WORKERS = 3
private const val CHUNKS = 10

class KeyChunksTest {
  private val workers = Semaphore(WORKERS)
  private val keys = List(KEYS_PER_READ * CHUNKS - 1) { "key $it" }

  private fun onManyThreads(
    dispatcher: CoroutineDispatcher = Dispatchers.Default,
    block: suspend CoroutineScope.() -> Unit
  ) = runBlocking(dispatcher, block)

  @Test
  fun `the results keep the order of the keys, whichever chunk ends first`() =
    onManyThreads {
      val found =
        readInChunks(keys, workers) { chunk ->
          val isFirst = chunk.first() == keys.first()
          if (isFirst) {
            delay(20)
          }
          chunk.map(String::uppercase)
        }
      assertEquals(keys.map(String::uppercase), found)
    }

  @Test
  fun `no more chunks are read at once than there are workers, and none is larger than one read`() =
    onManyThreads {
      val running = AtomicInteger()
      val most = AtomicInteger()
      val sizes =
        readInChunks(keys, workers) { chunk ->
          most.accumulateAndGet(running.incrementAndGet(), ::maxOf)
          delay(1)
          running.decrementAndGet()
          listOf(chunk.size)
        }
      assertTrue(most.get() <= WORKERS)
      assertEquals(CHUNKS, sizes?.size)
      assertEquals(KEYS_PER_READ, sizes?.max())
    }

  @Test
  fun `one chunk with no index to read leaves no answer, and no keys are an empty one`() =
    runBlocking {
      val found = readInChunks(keys, workers) { chunk -> chunk.takeIf { keys.last() !in it } }
      assertNull(found)
      assertEquals(emptyList<String>(), readInChunks(emptyList(), workers) { it })
    }
}
