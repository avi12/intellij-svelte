package com.avi12.intellijsvelte.sdk

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.io.TempDir
import java.nio.file.Path
import kotlin.io.path.createDirectories
import kotlin.io.path.createFile

class SdkSpecTest {
  private val spec = SdkSpec(executable = "bin/deno", homes = listOf("~/.deno"), versionArguments = emptyList())

  @Test
  fun `a folder that holds the program is an SDK, with the extension Windows runs`(
    @TempDir home: Path
  ) {
    assertEquals(null, spec.executableIn(home, isWindows = false))
    val bin = home.resolve("bin").createDirectories()
    val script = bin.resolve("deno").createFile()
    assertEquals(script, spec.executableIn(home, isWindows = false))
    assertEquals(null, spec.executableIn(home, isWindows = true))
    val program = bin.resolve("deno.exe").createFile()
    assertEquals(program, spec.executableIn(home, isWindows = true))
  }

  @Test
  fun `a tilde is the user's home`() {
    assertEquals(listOf(Path.of("/users/me/.deno").toString()), spec.homesUnder("/users/me"))
  }

  @Test
  fun `the version is the first version number printed`() {
    assertEquals("2.1.4", SdkSpec.versionIn("deno 2.1.4 (stable, release)\nv8 13.0.245.12"))
    assertEquals(null, SdkSpec.versionIn("unknown option"))
  }
}
