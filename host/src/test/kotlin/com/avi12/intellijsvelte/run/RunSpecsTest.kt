package com.avi12.intellijsvelte.run

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonShapeException
import com.avi12.intellijsvelte.json.JsonValue
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class RunSpecsTest {
  private fun json(text: String): JsonValue = JsonReader(text).readDocument()

  @Test
  fun `the types are read by name, and an added or removed one is simply there or not`() {
    val script =
      """{"type":"script","id":"x.run.script","name":"Script","description":"Runs","filePatterns":["*.mjs"]}"""
    val specs = RunSpec.parseAll("[$script]")
    assertEquals(setOf("script"), specs.keys)
    assertEquals(listOf("*.mjs"), specs.getValue("script").filePatterns)
    assertNull(specs.getValue("script").editorSurface)
    assertEquals(emptyList<String>(), specs.getValue("script").debugFilePatterns)
    assertEquals(emptyMap<String, RunSpec>(), RunSpec.parseAll(null))
  }

  @Test
  fun `a command carries its arguments, folder and environment`() {
    val command = RunCommand.from(json("""{"command":"node","args":["a.mjs"],"env":{"A":"1"}}"""))
    assertEquals(RunCommand("node", listOf("a.mjs"), null, mapOf("A" to "1")), command)
    assertThrows(JsonShapeException::class.java) { RunCommand.from(json("""{"command":"node","env":{"A":1}}""")) }
    assertThrows(JsonShapeException::class.java) { RunCommand.from(json("""{"args":[]}""")) }
  }

  @Test
  fun `a producer's answer is a configuration or nothing`() {
    assertNull(Production.from(json("""{"produced":null}""")))
    assertEquals("dev", Production.from(json("""{"produced":{"name":"dev","options":{}}}"""))?.name)
    assertThrows(JsonShapeException::class.java) { Production.from(json("""{"produced":{"name":"dev"}}""")) }
  }
}
