package com.avi12.intellijsvelte.language

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertSame
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture

class VersionCacheTest {
  private val cache = VersionCache<String, Int, String>(2)
  private var loads = 0

  private fun pending(): CompletableFuture<String> {
    loads += 1
    return CompletableFuture()
  }

  @Test
  fun `one version is asked for once and served only once it arrived`() {
    val answer = cache.get("a", 1, ::pending)
    assertSame(answer, cache.get("a", 1, ::pending))
    assertEquals(1, loads)
    assertNull(cache.peek("a", 1))
    answer.complete("one")
    assertEquals("one", cache.peek("a", 1))
  }

  @Test
  fun `an answer for another version is never served`() {
    cache.get("a", 1, ::pending).complete("one")
    assertNull(cache.peek("a", 2))
    val newer = cache.get("a", 2, ::pending)
    assertEquals(2, loads)
    assertNull(cache.peek("a", 1))
    newer.complete("two")
    assertEquals("two", cache.peek("a", 2))
  }

  @Test
  fun `a failed answer is kept for its version and is not a value`() {
    cache.get("a", 1, ::pending).completeExceptionally(IllegalStateException("no"))
    assertNull(cache.peek("a", 1))
    cache.get("a", 1, ::pending)
    assertEquals(1, loads)
  }

  @Test
  fun `the least recently used key is forgotten past the capacity`() {
    cache.get("a", 1, ::pending).complete("a")
    cache.get("b", 1, ::pending).complete("b")
    assertEquals("a", cache.peek("a", 1))
    cache.get("c", 1, ::pending).complete("c")
    assertNull(cache.peek("b", 1))
    assertEquals("a", cache.peek("a", 1))
  }
}
