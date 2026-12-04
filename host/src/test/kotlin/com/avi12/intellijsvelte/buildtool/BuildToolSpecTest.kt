package com.avi12.intellijsvelte.buildtool

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class BuildToolSpecTest {
  private val make = BuildToolSpec("make", "Make", listOf("Makefile"))
  private val just = BuildToolSpec("just", "Just", listOf("justfile"))

  private fun changesTo(vararg wanted: BuildToolSpec) = planChanges(mapOf("make" to make), wanted.toList())

  private fun changes(
    removed: Set<String> = emptySet(),
    added: List<BuildToolSpec> = emptyList(),
    updated: List<BuildToolSpec> = emptyList()
  ) = BuildToolChanges(removed, added, updated)

  @Test
  fun `a tool is added on its own`() {
    assertEquals(changes(added = listOf(just)), changesTo(make, just))
  }

  @Test
  fun `other files to watch update a tool in place`() {
    val watched = make.copy(settingsFiles = listOf("Makefile", "rules.mk"))
    assertEquals(changes(updated = listOf(watched)), changesTo(watched))
  }

  @Test
  fun `a renamed tool is registered again and a removed one taken back`() {
    val renamed = make.copy(name = "GNU Make")
    assertEquals(changes(removed = setOf("make"), added = listOf(renamed)), changesTo(renamed))
    assertEquals(changes(removed = setOf("make")), changesTo())
  }
}
