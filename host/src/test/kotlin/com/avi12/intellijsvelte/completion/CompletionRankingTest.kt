package com.avi12.intellijsvelte.completion

import com.intellij.codeInsight.completion.PrioritizedLookupElement
import com.intellij.codeInsight.lookup.LookupElementBuilder
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class CompletionRankingTest {
  private fun item(
    label: String,
    priority: Double? = null,
    sortText: String? = null
  ) = CompletionItem(label, label, "", "", null, null, null, null, priority, sortText)

  private fun order(items: List<CompletionItem>): List<String> {
    val priorities = CompletionRanking.priorities(items)
    return items.sortedByDescending { priorities[it] ?: 0.0 }.map { it.label }
  }

  @Test
  fun `a smaller sortText comes first, whatever the order they arrive in`() {
    val items = listOf(item("b", sortText = "2"), item("a", sortText = "3"), item("c", sortText = "1"))
    assertEquals(listOf("c", "b", "a"), order(items))
  }

  @Test
  fun `a row without a sortText is ordered by its label among the others`() {
    val items = listOf(item("zeta"), item("beta", sortText = "m"), item("alpha"))
    assertEquals(listOf("alpha", "beta", "zeta"), order(items))
  }

  @Test
  fun `a higher priority wins over any sortText`() {
    val items = listOf(item("a", sortText = "1"), item("b", priority = 1.0, sortText = "9"))
    assertEquals(listOf("b", "a"), order(items))
  }

  @Test
  fun `nothing is ranked when no row has a priority or a sortText`() {
    assertTrue(CompletionRanking.priorities(listOf(item("a"), item("b"))).isEmpty())
  }

  @Test
  fun `an enriched IDE row is ordered by the item's priority, over the one the IDE gave it`() {
    val platform = PrioritizedLookupElement.withPriority(LookupElementBuilder.create("color"), IDE_PRIORITY)
    val enriched = EnrichedLookupElement(platform, item("color", priority = 1.0))
    val row = CompletionRanking.prioritized(enriched, 1.0)
    assertEquals(1.0, row.`as`(PrioritizedLookupElement.CLASS_CONDITION_KEY)?.priority)
    assertEquals(enriched, CompletionRanking.prioritized(enriched, null))
  }

  private companion object {
    const val IDE_PRIORITY = 5.0
  }
}
