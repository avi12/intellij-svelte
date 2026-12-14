package com.avi12.intellijsvelte.language

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class FileGlobTest {
  private fun matches(
    pattern: String,
    vararg names: String
  ) = names.map { FileGlob.of(pattern).matches(it) }

  @Test
  fun `a star is any run of characters and the rest is literal`() {
    assertEquals(listOf(true, true, false, false), matches("*.md", "a.md", ".md", "a.mdx", "amd"))
    assertEquals(listOf(true, false), matches("README.*", "README.txt", "README"))
  }

  @Test
  fun `braces list alternatives and a question mark is one character`() {
    assertEquals(listOf(true, true, false), matches("*.{ts,js}", "a.ts", "b.js", "c.tsx"))
    assertEquals(listOf(true, false), matches("?.md", "a.md", "ab.md"))
  }

  @Test
  fun `letter case does not matter and regex characters are themselves`() {
    assertEquals(listOf(true, true), matches("*.Svelte", "App.svelte", "APP.SVELTE"))
    assertEquals(listOf(true, false), matches("a+b(1).txt", "a+b(1).txt", "aab1.txt"))
  }

  @Test
  fun `a brace that is not closed or not opened does not throw`() {
    assertEquals(listOf(true), matches("*.{ts,js", "a.js"))
    assertEquals(listOf(true), matches("a}.txt", "a}.txt"))
  }
}

class FileGlobsTest {
  @Test
  fun `a pattern with a leading bang leaves out the files it matches`() {
    val globs = FileGlobs.of(listOf("*.{svelte,ts,js}", "!*.d.ts", "!*.svelte.ts"))
    val names = listOf("a.ts", "a.svelte", "a.d.ts", "a.svelte.ts", "a.md")
    assertEquals(listOf(true, true, false, false, false), names.map(globs::matches))
  }
}

class FileGlobPathTest {
  private fun matches(
    pattern: String,
    vararg paths: String
  ) = paths.map { FileGlob.of(pattern).matches(it) }

  @Test
  fun `a name pattern matches the last part of a path`() {
    assertEquals(listOf(true, false), matches("*.md", "/work/docs/a.md", "/work/a.md/b.txt"))
  }

  @Test
  fun `a pattern with a slash matches the end of the path from a folder on`() {
    assertEquals(
      listOf(true, true, false, false),
      matches("src/**/*.ts", "/work/src/a.ts", "/work/app/src/a/b.ts", "/work/lib/a.ts", "/work/mysrc/a.ts")
    )
    assertEquals(listOf(true, false), matches("src/*.ts", "/work/src/a.ts", "/work/src/a/b.ts"))
  }

  @Test
  fun `a double star at the end covers everything under a folder`() {
    val globs = FileGlobs.of(listOf("*.ts", "!**/node_modules/**"))
    assertEquals(listOf(true, false), listOf("/work/a.ts", "/work/node_modules/x/a.ts").map(globs::matches))
  }
}
