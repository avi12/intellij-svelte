package com.avi12.intellijsvelte.search

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class SearchHitTest {
  @Test
  fun `a result opens a place in a file or a web page, and nothing else`() {
    val json =
      """[{"label":"a","path":"/a.ts","start":3},{"label":"b","url":"https://example.com"},
        {"label":"c","url":"file:///etc/passwd"},{"label":"d"},{"label":"","path":"/e"}]"""
    val hits = SearchHit.parseAll(JsonReader(json).readDocument())
    assertEquals(
      listOf(SearchTarget.Place("/a.ts", 3), SearchTarget.Page("https://example.com")),
      hits.map { it.target }
    )
  }
}
