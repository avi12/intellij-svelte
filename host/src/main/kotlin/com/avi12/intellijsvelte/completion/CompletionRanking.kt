package com.avi12.intellijsvelte.completion

import com.intellij.codeInsight.completion.PrioritizedLookupElement
import com.intellij.codeInsight.lookup.LookupElement

/**
 * Turns the suggestions' `priority` and `sortText` into the one number the IDE's list orders by. A higher `priority`
 * comes first; among rows of the same priority the smaller `sortText` comes first (a row without one counts as its
 * label, as in the Language Server Protocol). The rank only breaks ties, so it adds less than 1 to the priority.
 */
internal object CompletionRanking {
  /** The number each row that needs one is ordered by; rows with neither a priority nor a sortText are absent. */
  fun priorities(items: List<CompletionItem>): Map<CompletionItem, Double> {
    val isSorted = items.any { it.sortText != null }
    val ranks =
      when {
        isSorted -> rankOf(items)
        else -> emptyMap()
      }
    return items
      .mapNotNull { item ->
        val priority = item.priority
        val rank = ranks[item.sortText ?: item.label]
        val number = (priority ?: 0.0) + (rank ?: 0.0)
        item.takeIf { priority != null || rank != null }?.let { it to number }
      }.toMap()
  }

  /**
   * [element] ordered by [priority] when it has one. The wrapper is outermost, so it wins over a priority the element
   * already carried: an IDE row an item enriches is ordered by the item's priority.
   */
  fun prioritized(
    element: LookupElement,
    priority: Double?
  ): LookupElement = priority?.let { PrioritizedLookupElement.withPriority(element, it) } ?: element

  /** `1` for the smallest key down to just above `0` for the largest, so the smallest sorts first. */
  private fun rankOf(items: List<CompletionItem>): Map<String, Double> {
    val keys = items.map { it.sortText ?: it.label }.distinct().sorted()
    return keys.withIndex().associate { (index, key) -> key to 1.0 - (index + 1.0) / (keys.size + 1.0) }
  }
}
