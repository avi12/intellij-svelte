package com.avi12.intellijsvelte.themes

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class OwnThemesTest {
  @Test
  fun `joins the ids of every theme kind and skips the missing ones`() {
    assertEquals(setOf("a.light", "a.dark", "b"), ownThemeIds(listOf("a.light,a.dark", null, "b")))
  }
}
