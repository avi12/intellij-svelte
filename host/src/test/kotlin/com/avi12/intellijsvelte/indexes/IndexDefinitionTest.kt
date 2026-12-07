package com.avi12.intellijsvelte.indexes

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private const val SETTING =
  """[{"name":"headings","id":"com.example.headings","version":12,"filePatterns":["*.md"],""" +
    """"patterns":["(?<![^\\n])# (?<key>[^\\n]*)","@(?<key>\\w+)"]}]"""

class IndexDefinitionTest {
  private val definition = readIndexDefinitions(SETTING).single()

  @Test
  fun `a definition is read from the setting`() {
    assertEquals("headings", definition.name)
    assertEquals("com.example.headings", definition.id)
    assertEquals(12, definition.version)
    assertTrue(definition.covers("Notes.MD"))
    assertFalse(definition.covers("notes.txt"))
    assertEquals(emptyList<IndexDefinition>(), readIndexDefinitions(null))
  }

  @Test
  fun `each match is kept under its key with the offsets of the key group`() {
    var checks = 0
    val entries = definition.entriesOf("# A\n# \n@bo # not\n# A") { checks++ }
    assertEquals(mapOf("A" to listOf(2, 3, 19, 20), "bo" to listOf(8, 10)), entries)
    assertEquals(4, checks)
  }
}
