package com.avi12.intellijsvelte.debug.model

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.JsonWriter
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class DebugModelTest {
  private fun json(text: String): JsonValue = JsonReader(text).readDocument()

  @Test
  fun `a stop carries its threads and the stack of the one that stopped`() {
    val stop =
      DebugStop.from(
        json(
          """{"reason":"breakpoint","threadId":1,"threads":[{"id":1,"name":"main"}],""" +
            """"frames":[{"id":7,"name":"run","path":null,"line":2,"column":0}]}"""
        )
      )
    assertEquals(true, stop.isAtBreakpoint)
    assertEquals(listOf(DebugThread(1, "main")), stop.threads)
    assertEquals(listOf(DebugFrame(7, "run", null, 2, 0)), stop.frames)
    assertThrows(JsonShapeException::class.java) { DebugStop.from(json("""{"reason":"step"}""")) }
    assertThrows(JsonShapeException::class.java) { OutputCategory.from("other") }
  }

  @Test
  fun `breakpoints are found by file however the adapter writes its path`() {
    val table = BreakpointTable<String>()
    table.add("C:\\app\\Main.steps", SourceBreakpoint(3, condition = "a"), "third")
    table.add("C:\\app\\Main.steps", SourceBreakpoint(1), "first")
    assertEquals("third", table.at("c:/app/main.steps", 3))
    assertEquals(
      """[{"line":1},{"line":3,"condition":"a"}]""",
      JsonWriter.write(table.listOf("C:/app/Main.steps"))
    )
    table.remove("C:/app/Main.steps", 3)
    table.remove("C:/app/Main.steps", 1)
    assertNull(table.at("C:/app/Main.steps", 3))
    assertEquals("[]", JsonWriter.write(table.listOf("C:/app/Main.steps")))
  }
}
