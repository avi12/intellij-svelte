package com.avi12.intellijsvelte.jsonschema

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

internal class JsonSchemaSpecTest {
  @Test
  fun `reads an inline and a remote schema with the files each covers`() {
    val specs =
      JsonSchemaSpec.parseAll(
        """
        [
          {"provider":"toy","filePatterns":["toy.config.json"],"name":"Toy config","text":"{\"type\":\"object\"}"},
          {"provider":"remote","filePatterns":["conf/**/*.json"],"url":"https://example.com/s.json"}
        ]
        """.trimIndent()
      )
    assertEquals(listOf("Toy config", "remote"), specs.map { it.name })
    assertEquals(SchemaSource.Inline("{\"type\":\"object\"}"), specs[0].source)
    assertEquals(SchemaSource.Remote("https://example.com/s.json"), specs[1].source)
    assertTrue(specs[0].covers("/work/app/toy.config.json"))
    assertFalse(specs[0].covers("/work/app/other.json"))
    assertTrue(specs[1].covers("/work/app/conf/a/b.json"))
  }

  @Test
  fun `leaves out an entry with no schema, and reads nothing from what is not JSON`() {
    val inputs = listOf("""[{"provider":"a","filePatterns":["*.json"]}]""", "not json", null)
    assertEquals(listOf(0, 0, 0), inputs.map { JsonSchemaSpec.parseAll(it).size })
  }
}
