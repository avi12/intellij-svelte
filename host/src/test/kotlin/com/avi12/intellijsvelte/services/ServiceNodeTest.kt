package com.avi12.intellijsvelte.services

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ServiceNodeTest {
  @Test
  fun `items nest, keep their look, and one with no id or label or a repeated id is dropped`() {
    val answer =
      JsonReader(
        """[
          {"id":"web","label":"Web","badge":":5173","color":"#00ff00","tooltip":"Vite","path":"vite.config.ts",
           "children":[{"id":"hmr","label":"HMR"},{"id":"web","label":"Again"}]},
          {"id":"api","label":""},
          {"label":"No id"}
        ]"""
      ).readDocument()
    val nodes = ServiceNode.parseAll(answer)
    assertEquals(listOf("web"), nodes.map { it.id })
    val web = nodes.single()
    assertEquals(":5173", web.badge?.text)
    assertEquals("#00ff00", web.badge?.color)
    assertEquals("Vite", web.tooltip)
    assertEquals("vite.config.ts", web.path)
    assertEquals(listOf("hmr"), web.children.map { it.id })
  }
}
