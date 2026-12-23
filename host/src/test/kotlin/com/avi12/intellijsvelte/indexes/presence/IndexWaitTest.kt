package com.avi12.intellijsvelte.indexes.presence

import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import kotlin.time.Duration
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds

private val SHORT = 20.milliseconds
private const val FOUND = "found"

class IndexWaitTest {
  private var reads = 0
  private var waits = 0

  /** Finds something from the read numbered [hit] on. */
  private fun findingAt(hit: Int): suspend () -> String? =
    {
      reads++
      FOUND.takeIf { reads >= hit }
    }

  @Test
  fun `an index that is there is read at once, whatever the limit`() =
    runBlocking {
      assertEquals(FOUND, readOnceIndexed(Duration.ZERO, { waits++ }, findingAt(hit = 1)))
      assertEquals(0, waits)
    }

  @Test
  fun `a limit of zero reads once and does not wait`() =
    runBlocking {
      assertNull(readOnceIndexed(Duration.ZERO, { waits++ }, findingAt(hit = 2)))
      assertEquals(1, reads)
      assertEquals(0, waits)
    }

  @Test
  fun `the wait ends at its limit when no index ever comes`() =
    runBlocking {
      assertNull(readOnceIndexed(SHORT, { awaitCancellation() }, findingAt(hit = 2)))
      assertEquals(1, reads)
    }

  @Test
  fun `an index that goes during a read is waited for again, with or without a limit`() =
    runBlocking {
      for (limit in listOf(10.seconds, Duration.INFINITE)) {
        reads = 0
        waits = 0
        assertEquals(FOUND, readOnceIndexed(limit, { waits++ }, findingAt(hit = 3)))
        assertEquals(2, waits)
      }
    }

  @Test
  fun `the limit covers all the waits together, and cuts no read off`() =
    runBlocking {
      val slowRead: suspend () -> String? = {
        reads++
        delay(SHORT * 2)
        null
      }
      assertNull(readOnceIndexed(SHORT, { waits++ }, slowRead))
      assertEquals(1, reads)
      assertEquals(0, waits)
    }
}
