package com.avi12.intellijsvelte.web.bookmarks

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class ClosedFilesTest {
  @Test
  fun keepsTheLatestFirstAndEachPathOnce() {
    val closed = ClosedFiles()
    closed.add("a", 1)
    closed.add("b", 2)
    closed.add("a", 3)
    assertEquals(listOf("a", "b"), closed.list().map { it.path })
  }

  @Test
  fun takesByIdOrTheLatest() {
    val closed = ClosedFiles()
    closed.add("a", 1)
    closed.add("b", 2)
    val first = closed.list().last()
    assertEquals("a", closed.take(first.id)?.path)
    assertEquals("b", closed.take(null)?.path)
    assertNull(closed.take(null))
  }
}
