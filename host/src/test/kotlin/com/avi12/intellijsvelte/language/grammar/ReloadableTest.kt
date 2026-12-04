package com.avi12.intellijsvelte.language.grammar

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

class ReloadableTest {
  private var generation = 0
  private var file: String? = "first"
  private var reads = 0

  private val tables =
    Reloadable({ generation }) {
      reads += 1
      checkNotNull(file)
    }

  @Test
  fun `an added or edited grammar is read once per generation`() {
    assertEquals("first", tables.get())
    file = "edited"
    assertEquals("first", tables.get())
    generation += 1
    assertEquals("edited", tables.get())
    assertEquals("edited", tables.get())
    assertEquals(2, reads)
  }

  @Test
  fun `a removed grammar keeps what is held, and one added again is read`() {
    tables.get()
    file = null
    generation += 1
    assertEquals("first", tables.get())
    file = "back"
    generation += 1
    assertEquals("back", tables.get())
  }

  @Test
  fun `only a change of the tables asks open files to be parsed again`() {
    assertTrue(isGrammarChange(listOf("icons/run.svg", "grammars/calc.json")))
    assertFalse(isGrammarChange(listOf("intellij-svelte.properties", "META-INF/plugin.xml")))
  }
}
