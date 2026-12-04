package com.avi12.intellijsvelte.symbols

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class GoToEntryTest {
  private fun parse(json: String) = GoToEntry.parseAll(JsonReader(json).readDocument())

  @Test
  fun `reads entries, a symbol by default, and drops one of an unknown list or with no path`() {
    val json =
      """[{"name":"a","path":"/x.ts"},{"name":"B","path":"/y.ts","start":4,"goTo":"class"},
        {"name":"c","path":"/z.ts","goTo":"nowhere"},{"name":"d"}]"""
    val entries = parse(json)
    assertEquals(listOf("a" to GoToList.SYMBOL, "B" to GoToList.CLASS), entries.map { it.name to it.goTo })
  }

  @Test
  fun `a file entry goes by the file's name, as Go to File lists it`() {
    val entries = parse("""[{"name":"alias","path":"/out/side.md","goTo":"file"}]""")
    assertEquals(listOf("side.md"), entries.map { it.name })
  }

  @Test
  fun `the lists are spelled as the app spells them`() {
    assertEquals(listOf("symbol", "class", "file"), GoToList.entries.map { it.wire })
  }
}
