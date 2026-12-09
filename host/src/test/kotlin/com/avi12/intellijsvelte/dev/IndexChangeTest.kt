package com.avi12.intellijsvelte.dev

import com.avi12.intellijsvelte.dev.contributions.Contribution
import com.avi12.intellijsvelte.dev.contributions.ContributionKind
import com.avi12.intellijsvelte.dev.contributions.isIndexChange
import com.avi12.intellijsvelte.dev.contributions.planContributions
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class IndexChangeTest {
  private val index = indexOf("""<fileBasedIndex implementation="x.FileIndex_a" id="p.a.1"/>""")
  private val action = Contribution(ContributionKind.ACTION, """<action id="Greet" class="x.A"/>""", false)

  @Test
  fun `adding, editing and removing an index reload the indexes`() {
    val edited = indexOf("""<fileBasedIndex implementation="x.FileIndex_a" id="p.a.2"/>""")
    assertTrue(planContributions(emptyList(), emptyList(), emptyList(), listOf(index)).isIndexChange)
    assertTrue(planContributions(emptyList(), listOf(index.key), listOf(index), listOf(edited)).isIndexChange)
    assertTrue(planContributions(emptyList(), listOf(index.key), listOf(index), emptyList()).isIndexChange)
  }

  @Test
  fun `a change that leaves the indexes alone does not`() {
    val registered = listOf(index.key)
    val change = planContributions(emptyList(), registered, listOf(index), listOf(index, action))
    assertFalse(change.isIndexChange)
  }

  private fun indexOf(xml: String) =
    Contribution(ContributionKind.EXTENSION, xml, false, point = "com.intellij.fileBasedIndex")
}
