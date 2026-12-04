package com.avi12.intellijsvelte.run

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.io.File

class ProgramLookupTest {
  @TempDir
  lateinit var folder: File

  @Test
  fun `a bare name is the cmd file, not the shell script beside it`() {
    File(folder, "npm").writeText("")
    File(folder, "npm.cmd").writeText("")
    assertEquals(File(folder, "npm.cmd").path, windowsProgramOf("npm", folder.path))
    assertEquals("missing", windowsProgramOf("missing", folder.path))
  }
}
