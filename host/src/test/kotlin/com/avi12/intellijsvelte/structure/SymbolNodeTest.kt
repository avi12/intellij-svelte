package com.avi12.intellijsvelte.structure

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class SymbolNodeTest {
  private fun parse(json: String) = SymbolNode.parseAll(JsonReader(json).readDocument(), 20)

  @Test
  fun `reads a nested outline and drops a part that is outside the text or has no name`() {
    val json =
      """[{"name":"A","start":0,"end":10,"nameStart":2,"children":[{"name":"B","start":4,"end":8},{"name":"","start":0,"end":1}]},
        {"name":"C","start":15,"end":25}]"""
    val outline = parse(json)
    assertEquals(listOf("A"), outline.map { it.name })
    assertEquals(2, outline.single().nameStart)
    assertEquals(listOf("B"), outline.single().children.map { it.name })
  }

  @Test
  fun `the breadcrumbs of an offset are the parts it is inside, outermost first`() {
    val json =
      """[{"name":"A","start":0,"end":10,"children":[{"name":"B","start":4,"end":8}]},{"name":"C","start":10,"end":20}]"""
    val outline = parse(json)

    fun namesAt(offset: Int) = SymbolNode.pathTo(outline, offset).map { it.name }

    assertEquals(listOf("A", "B"), namesAt(5))
    assertEquals(listOf("A"), namesAt(8))
    assertEquals(listOf("C"), namesAt(10))
    assertEquals(emptyList<String>(), namesAt(20))
  }
}
