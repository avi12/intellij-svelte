package com.avi12.intellijsvelte.rename

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class RenameAnswersTest {
  private fun read(json: String) = JsonReader(json).readDocument()

  @Test
  fun `a target inside the text with a name can be renamed`() {
    assertEquals(RenameTarget(0, 3, "say"), RenameTarget.parse(read("""{"start":0,"end":3,"name":"say"}"""), 3))
    assertNull(RenameTarget.parse(read("""{"start":0,"end":4,"name":"say"}"""), 3))
    assertNull(RenameTarget.parse(read("null"), 3))
  }

  @Test
  fun `edits name their file, and an error refuses`() {
    val answer = read("""{"edits":[{"start":0,"end":1,"text":"a"},{"path":"/b.md","start":2,"end":2,"text":"c"}]}""")
    val expected =
      listOf(FileEdit(null, TextEdit(0, 1, "a")), FileEdit("/b.md", TextEdit(2, 2, "c")))
    assertEquals(RenameOutcome.Edits(expected), RenameOutcome.parse(answer))
    assertEquals(RenameOutcome.Refused("Taken"), RenameOutcome.parse(read("""{"edits":[],"error":"Taken"}""")))
  }

  @Test
  fun `one malformed edit refuses the whole rename`() {
    val answer = read("""{"edits":[{"start":0,"end":1,"text":"a"},{"start":3,"end":1,"text":"b"}]}""")
    assertEquals(RenameOutcome.Refused("The plugin answered with a malformed edit"), RenameOutcome.parse(answer))
  }
}
