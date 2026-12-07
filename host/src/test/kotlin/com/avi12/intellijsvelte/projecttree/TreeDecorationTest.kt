package com.avi12.intellijsvelte.projecttree

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class TreeDecorationTest {
  private fun parse(json: String) = TreeDecoration.parseAll(JsonReader(json).readDocument())

  @Test
  fun `each node has an entry, and null leaves it alone`() {
    val (draft, untouched) = parse("""[{"badge":"draft","color":"#112233","isHidden":true},null]""")
    assertEquals(listOf(TreeBadge("draft", "#112233")), draft.badges)
    assertEquals(true, draft.isHidden)
    assertEquals(TreeDecoration.NONE, untouched)
  }

  @Test
  fun `decorators of one node add up`() {
    val (first, second) = parse("""[{"badge":"a","tooltip":"one"},{"badge":"b","tooltip":"two","isHidden":true}]""")
    val merged = first + second
    assertEquals(listOf("a", "b"), merged.badges.map { it.text })
    assertEquals("one", merged.tooltip)
    assertEquals(true, merged.isHidden)
  }
}
