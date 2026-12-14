package com.avi12.intellijsvelte.dev

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class LinkedParentsTest {
  private class Module(
    val pluginId: String,
    val contentModule: String?
  )

  private val core = Module("com.intellij", null)
  private val searchEverywhere = Module("com.intellij", "intellij.platform.searchEverywhere")
  private val searchFrontend = Module("com.intellij", "intellij.platform.searchEverywhere.frontend")
  private val coverage = Module("com.intellij", "intellij.platform.coverage")

  private fun keyOf(module: Module) = module.pluginId to module.contentModule

  @Test
  fun `linking a content module of the core plugin keeps its other modules`() {
    val parents = listOf(core, searchEverywhere, searchFrontend)
    val linked = linkedParents(parents, listOf(coverage), ::keyOf)
    assertEquals(listOf(core, searchEverywhere, searchFrontend, coverage), linked)
  }

  @Test
  fun `a module loaded again replaces its stale descriptor alone`() {
    val stale = Module("dev.other", null)
    val reloaded = Module("dev.other", null)
    val linked = linkedParents(listOf(core, searchEverywhere, stale), listOf(reloaded), ::keyOf)
    assertEquals(listOf(core, searchEverywhere, reloaded), linked)
  }

  @Test
  fun `parents that hold every wanted module stay as they are`() {
    assertNull(linkedParents(listOf(core, searchEverywhere), listOf(searchEverywhere), ::keyOf))
  }
}
