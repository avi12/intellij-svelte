package com.avi12.intellijsvelte.templates

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.nio.file.Path

class TemplateFileTest {
  private val folder = Path.of("root", "project")

  @Test
  fun `a file stays inside its folder`() {
    assertEquals(folder.resolve("src").resolve("index.ts"), resolveInside(folder, "src/index.ts"))
  }

  @Test
  fun `a path that leaves the folder or is the folder is refused`() {
    assertNull(resolveInside(folder, "../other.ts"))
    assertNull(resolveInside(folder, "src/../.."))
    assertNull(resolveInside(folder, ""))
  }
}
