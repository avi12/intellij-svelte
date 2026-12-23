package com.avi12.intellijsvelte.language.documents

import com.avi12.intellijsvelte.capabilities.FakeCapability
import com.avi12.intellijsvelte.language.VersionCache
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.util.concurrent.CompletableFuture

private const val HEADING = "Setup"

class StampTest {
  private val index = FakeCapability()
  private val cache = VersionCache<ProviderKey, Stamp, List<String>>(1)
  private var questions = 0

  /** What a provider that reads the index says about one version of a document, through the cache. */
  private fun answer(): List<String> {
    val stamp = Stamp(version = 1, generation = 1, refreshes = 0, arrivals = index.states.states.value.arrivals)
    val answer =
      cache.get(ProviderKey("README.md", "headings"), stamp) {
        questions += 1
        CompletableFuture.completedFuture(listOf(HEADING).filter { index.states.refresh().isAvailable })
      }
    return answer.get()
  }

  @Test
  fun `what a provider answered without the index is asked again once there is one`() {
    assertEquals(emptyList<String>(), answer())
    assertEquals(emptyList<String>(), answer())
    assertEquals(1, questions)
    index.change(isThere = true)
    assertEquals(listOf(HEADING), answer())
    assertEquals(2, questions)
  }

  @Test
  fun `what it found with the index holds while the index is gone, and is asked again when it is back`() {
    index.change(isThere = true)
    assertEquals(listOf(HEADING), answer())
    index.change(isThere = false)
    assertEquals(listOf(HEADING), answer())
    assertEquals(1, questions)
    index.change(isThere = true)
    assertEquals(listOf(HEADING), answer())
    assertEquals(2, questions)
  }
}
