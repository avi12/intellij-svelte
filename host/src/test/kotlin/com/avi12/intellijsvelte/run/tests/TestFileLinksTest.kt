package com.avi12.intellijsvelte.run.tests

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.json.JsonValue
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.nio.file.Path

class TestFileLinksTest {
  private fun json(text: String): JsonValue = JsonReader(text).readDocument()

  private val asked = Path.of("/project/src/math.ts")

  @Test
  fun `a relative path is from the asked file's folder, and repeats and the file itself are dropped`() {
    val answer = json("""["math.test.ts", "../test/math.ts", "math.test.ts", "math.ts", ""]""")
    val expected = listOf(Path.of("/project/src/math.test.ts"), Path.of("/project/test/math.ts"))
    assertEquals(expected, TestFileLinks.related(asked, answer))
  }

  @Test
  fun `an absolute path stays as it is`() {
    val answer = json("""["/elsewhere/a.spec.ts"]""")
    assertEquals(listOf(Path.of("/elsewhere/a.spec.ts")), TestFileLinks.related(asked, answer))
  }

  @Test
  fun `a created test needs a path and a text`() {
    val created = TestFileLinks.created(asked, json("""{"path":"math.test.ts","text":"test()"}"""))
    assertEquals(CreatedTestFile(Path.of("/project/src/math.test.ts"), "test()"), created)
    assertNull(TestFileLinks.created(asked, json("null")))
    assertNull(TestFileLinks.created(asked, json("""{"path":"math.test.ts"}""")))
  }
}
