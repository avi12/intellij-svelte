package com.avi12.intellijsvelte.coverage

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class CoveredFilesTest {
  private val lines = """[{"line":0,"hits":3},{"line":2,"hits":0},{"line":4,"hits":1,"isPartial":true}]"""
  private val answer = """{"files":[{"path":"/work/a.ts","lines":$lines}]}"""

  @Test
  fun `the app's answer reads into files whose lines count from zero`() {
    val files = CoveredFile.listFrom(JsonReader(answer).readDocument())
    assertEquals(listOf("/work/a.ts"), files.map { it.path })
    assertEquals(
      listOf(CoveredLine(0, 3, false), CoveredLine(2, 0, false), CoveredLine(4, 1, true)),
      files.single().lines
    )
  }
}
