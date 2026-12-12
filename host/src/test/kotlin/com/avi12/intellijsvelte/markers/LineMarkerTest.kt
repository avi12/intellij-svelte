package com.avi12.intellijsvelte.markers

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.references.LinkTarget
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class LineMarkerTest {
  private fun parse(json: String) = LineMarker.parseAll(JsonReader(json).readDocument(), 10)

  @Test
  fun `reads the targets of a marker and drops the malformed ones`() {
    val json =
      """[{"offset":2,"icon":"AllIcons.General.Web","tooltip":"Go","target":[{"path":"/a","start":3,"end":5},{"path":""},{"path":"/b"}]},
        {"offset":11,"icon":"AllIcons.General.Web"},{}]"""
    val markers = parse(json)
    assertEquals(listOf(2), markers.map { it.offset })
    assertEquals("Go", markers.single().mark.tooltip)
    assertEquals(listOf(LinkTarget("/a", 3, 5), LinkTarget("/b", 0, 0)), markers.single().targets)
  }
}
