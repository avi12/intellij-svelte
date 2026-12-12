package com.avi12.intellijsvelte.settings

import com.intellij.ide.ui.search.SearchableOptionProcessor
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class HostSearchableOptionsTest {
  @Test
  fun `every keyword of a page opens that page`() {
    val added = mutableListOf<List<String?>>()
    val processor =
      object : SearchableOptionProcessor() {
        override fun addOptions(
          text: String,
          path: String?,
          hit: String?,
          configurableId: String,
          configurableDisplayName: String?,
          applyStemming: Boolean
        ) {
          added += listOf(text, configurableId, configurableDisplayName)
        }
      }
    HostSearchableOptions(
      listOf(SearchedPage("a.settings.x", "Todo", listOf("tasks", "reminder")))
    ).processOptions(processor)
    assertEquals(
      listOf(listOf("tasks", "a.settings.x", "Todo"), listOf("reminder", "a.settings.x", "Todo")),
      added
    )
  }
}
