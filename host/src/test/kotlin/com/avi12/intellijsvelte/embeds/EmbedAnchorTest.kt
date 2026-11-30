package com.avi12.intellijsvelte.embeds

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class EmbedAnchorTest {
  // "first\nsecond\nthird"
  private val lineStarts = listOf(0, 6, 13)
  private val lineEnds = listOf(5, 12, 18)

  private fun anchor(
    afterLine: Int,
    starts: List<Int> = lineStarts,
    ends: List<Int> = lineEnds
  ) = embedAnchor(ends.size, afterLine, starts::get, ends::get)

  @Test
  fun `a block under a line hangs above the next line, outside the line it follows`() {
    assertEquals(EmbedAnchor(6, true), anchor(0))
    assertEquals(EmbedAnchor(13, true), anchor(1))
  }

  @Test
  fun `the last line has no next line, so its block hangs from its end`() {
    assertEquals(EmbedAnchor(18, false), anchor(2))
  }

  @Test
  fun `a text ending in a newline ends in an empty line the block hangs above`() {
    // "a\n\nb\n": lines "a", "", "b", ""
    val starts = listOf(0, 2, 3, 5)
    val ends = listOf(1, 2, 4, 5)
    assertEquals(EmbedAnchor(2, true), anchor(0, starts, ends))
    assertEquals(EmbedAnchor(3, true), anchor(1, starts, ends))
    assertEquals(EmbedAnchor(5, true), anchor(2, starts, ends))
    assertEquals(EmbedAnchor(5, false), anchor(3, starts, ends))
  }

  @Test
  fun `a line past the end falls back to the last line`() {
    assertEquals(EmbedAnchor(18, false), anchor(99))
  }

  @Test
  fun `an empty text anchors at zero`() {
    assertEquals(EmbedAnchor(0, false), embedAnchor(0, 4, { error("no line exists") }, { error("no line exists") }))
  }
}
