package com.avi12.intellijsvelte.mcp

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class ToolSpecTest {
  @Test
  fun `tools are read with their schema parts, and broken entries are left out`() {
    val json =
      """[{"provider":"count","description":"Counts","properties":{"text":{"type":"string"}},"required":["text"],""" +
        """"definitions":{}},{"provider":"no-description"},{"description":"no name"}]"""
    assertEquals(
      listOf(ToolSpec("count", "count", "Counts", """{"text":{"type":"string"}}""", setOf("text"), "{}")),
      ToolSpec.parseAll(json)
    )
    assertEquals(emptyList<ToolSpec>(), ToolSpec.parseAll("["))
    assertEquals(emptyList<ToolSpec>(), ToolSpec.parseAll(null))
  }

  @Test
  fun `a call carries the tool and the agent's arguments, an object or none`() {
    assertEquals(
      """{"provider":"count","input":{"text":"TODO"}}""",
      JsonWriter.write(toolRequest("count", """{"text":"TODO"}"""))
    )
    assertEquals("""{"provider":"count","input":{}}""", JsonWriter.write(toolRequest("count", "[1]")))
  }

  @Test
  fun `an answer gives text, structured JSON when there is some, and failure`() {
    val answer = JsonReader("""{"text":"2","structured":{"count":2},"isError":false}""").readDocument()
    assertEquals(ToolAnswer("2", """{"count":2}""", false), ToolAnswer.of(answer))
    assertEquals(ToolAnswer("", null, true), ToolAnswer.of(JsonReader("""{"isError":true}""").readDocument()))
  }
}
