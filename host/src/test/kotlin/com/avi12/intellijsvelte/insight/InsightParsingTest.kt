package com.avi12.intellijsvelte.insight

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.run.console.ConsoleLink
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class InsightParsingTest {
  private fun json(text: String) = JsonReader(text).readDocument()

  @Test
  fun `parameters are found in order and the active signature comes first`() {
    val help =
      SignatureHelp.parse(
        json(
          """{"signatures":[{"label":"a()","parameters":[]},{"label":"f(x, x)","parameters":["x","x"]}],""" +
            """"activeSignature":1,"activeParameter":1}"""
        ),
        9
      )
    assertEquals("f(x, x)", help?.signatures?.first()?.label)
    assertEquals(5..5, help?.signatures?.first()?.highlight(help.activeParameter))
    assertEquals(9, help?.start)
  }

  @Test
  fun `no help outside a call`() {
    assertNull(SignatureHelp.parse(json("null"), 0))
  }

  @Test
  fun `entries and links outside their text are dropped`() {
    val entries = json("""[{"start":0,"end":2,"text":"a"},{"start":0,"end":20,"text":"b"}]""")
    assertEquals(listOf("a"), CodeVisionItem.parseAll(entries, 5).map { it.text })
    val links = json("""[{"start":1,"end":3},{"start":4,"end":4}]""")
    assertEquals(listOf(1), ConsoleLink.parseAll(links, 5).map { it.start })
  }

  @Test
  fun `a provider with contains is asked only about matching lines`() {
    assertEquals(false, ConsoleLink.isWanted("done", listOf("TODO-")))
    assertEquals(true, ConsoleLink.isWanted("done", emptyList()))
  }
}
