package com.avi12.intellijsvelte.cosmetics

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture

class LatestCacheTest {
  private val cache = LatestCache<String, Int, String>(2, "none")
  private val asked = mutableListOf<CompletableFuture<String>>()
  private var repaints = 0

  private fun get(stamp: Int) = cache.get("a", stamp, { CompletableFuture<String>().also(asked::add) }) { repaints++ }

  @Test
  fun `shows the last answer while a new stamp is asked about, and repaints only on a change`() {
    assertEquals("none", get(1))
    assertEquals("none", get(1))
    assertEquals(1, asked.size)
    asked[0].complete("one")
    assertEquals("one", get(1))
    assertEquals("one", get(2))
    asked[1].complete("one")
    assertEquals(1, repaints)
  }

  @Test
  fun `an answer for an older stamp is dropped`() {
    get(1)
    get(2)
    asked[0].complete("old")
    assertEquals("none", get(2))
    assertEquals(0, repaints)
  }
}
