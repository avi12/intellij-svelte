package com.avi12.intellijsvelte.references

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ReferenceLinkTest {
  private fun parse(json: String) = ReferenceLink.parseAll(JsonReader(json).readDocument(), 10)

  @Test
  fun `reads a link to a stretch of a file and one to a whole file`() {
    val json =
      """[{"start":0,"end":4,"target":{"path":"/a.ts","start":7,"end":9}},
        {"start":5,"end":6,"target":{"path":"/b.md"}}]"""
    val links = parse(json)
    assertEquals(
      listOf(
        ReferenceLink(0, 4, LinkTarget("/a.ts", 7, 9)),
        ReferenceLink(5, 6, LinkTarget("/b.md", 0, 0))
      ),
      links
    )
    assertEquals(listOf(false, true), links.map { it.target.isWholeFile })
    assertEquals(listOf(true, true, false), listOf(0, 4, 5).map(links[0]::contains))
  }

  @Test
  fun `only a link that says so can be renamed`() {
    val json =
      """[{"start":0,"end":1,"target":{"path":"/a"},"canRename":true},{"start":2,"end":3,"target":{"path":"/a"}}]"""
    assertEquals(listOf(true, false), parse(json).map { it.canRename })
  }

  @Test
  fun `a link outside the text, empty or with no target is dropped`() {
    val json =
      """[{"start":8,"end":11,"target":{"path":"/a"}},{"start":2,"end":2,"target":{"path":"/a"}},
        {"start":0,"end":1,"target":{}},{"start":0,"end":1},
        {"start":0,"end":1,"target":{"path":"/a","start":5,"end":1}}]"""
    assertEquals(emptyList<ReferenceLink>(), parse(json))
  }
}
