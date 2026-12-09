package com.avi12.intellijsvelte.ui

import com.avi12.intellijsvelte.ui.interaction.DropPosition
import com.avi12.intellijsvelte.ui.interaction.dropPositionAt
import com.avi12.intellijsvelte.ui.interaction.isDropAccepted
import com.avi12.intellijsvelte.ui.interaction.urisIn
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class DropRulesTest {
  @Test
  fun `the edges of an item are before and after it`() {
    assertEquals(DropPosition.BEFORE, dropPositionAt(y = 101, itemTop = 100, itemHeight = 20))
    assertEquals(DropPosition.ON, dropPositionAt(y = 110, itemTop = 100, itemHeight = 20))
    assertEquals(DropPosition.AFTER, dropPositionAt(y = 116, itemTop = 100, itemHeight = 20))
  }

  @Test
  fun `a target takes a drag offering one of its types`() {
    assertEquals(true, isDropAccepted(setOf("Files"), setOf("Files", "text/plain")))
    assertEquals(false, isDropAccepted(setOf("application/x-row"), setOf("text/plain")))
  }

  @Test
  fun `a uri list drops its comments`() {
    assertEquals(listOf("file:/a", "file:/b"), urisIn("# two\r\nfile:/a\r\nfile:/b\r\n"))
  }
}
