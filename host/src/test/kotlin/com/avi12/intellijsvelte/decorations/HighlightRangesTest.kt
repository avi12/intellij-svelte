package com.avi12.intellijsvelte.decorations

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNotEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test
import java.awt.Color

class HighlightRangesTest {
  private val text = "first\nsecond\nthird"
  private val starts = listOf(0, 6, 13)
  private val ends = listOf(5, 12, 18)
  private val shape = TextShape(text.length, starts.size, starts::get, ends::get)
  private val empty = TextShape(0, 0, { 0 }, { 0 })

  @Test
  fun `lines count from zero and both ends are included`() {
    assertEquals(TextSpan(6, 18, true), HighlightRanges.resolve(HighlightRange.Lines(1, 2), shape))
    assertEquals(TextSpan(0, 5, true), HighlightRanges.resolve(HighlightRange.Lines(0, 0), shape))
  }

  @Test
  fun `a range ends at the end of its last line, never at the start of the next`() {
    assertEquals(12, HighlightRanges.resolve(HighlightRange.Lines(0, 1), shape)?.end)
    assertNotEquals(13, HighlightRanges.resolve(HighlightRange.Lines(0, 1), shape)?.end)
  }

  @Test
  fun `a text ending in a newline ends its last real line before the newline`() {
    // "a\n\nb\n": lines "a", "", "b", ""
    val starts = listOf(0, 2, 3, 5)
    val ends = listOf(1, 2, 4, 5)
    val trailing = TextShape(5, 4, starts::get, ends::get)
    assertEquals(TextSpan(0, 4, true), HighlightRanges.resolve(HighlightRange.Lines(0, 2), trailing))
    assertEquals(TextSpan(2, 2, true), HighlightRanges.resolve(HighlightRange.Lines(1, 1), trailing))
    assertEquals(TextSpan(5, 5, true), HighlightRanges.resolve(HighlightRange.Lines(3, 3), trailing))
  }

  @Test
  fun `a range ending at the last line of a text without a trailing newline ends at the text end`() {
    assertEquals(TextSpan(13, 18, true), HighlightRanges.resolve(HighlightRange.Lines(2, 2), shape))
  }

  @Test
  fun `a range that runs past the text is cut off at its end`() {
    assertEquals(TextSpan(13, 18, true), HighlightRanges.resolve(HighlightRange.Lines(2, 9), shape))
    assertEquals(TextSpan(4, 18, false), HighlightRanges.resolve(HighlightRange.Offsets(4, 99), shape))
  }

  @Test
  fun `a range that starts past the text, or ends before it starts, marks nothing`() {
    assertNull(HighlightRanges.resolve(HighlightRange.Lines(3, 4), shape))
    assertNull(HighlightRanges.resolve(HighlightRange.Lines(2, 1), shape))
    assertNull(HighlightRanges.resolve(HighlightRange.Offsets(19, 20), shape))
    assertNull(HighlightRanges.resolve(HighlightRange.Offsets(5, 4), shape))
    assertNull(HighlightRanges.resolve(HighlightRange.Lines(0, 0), empty))
  }

  @Test
  fun `offsets are kept as given`() {
    assertEquals(TextSpan(2, 9, false), HighlightRanges.resolve(HighlightRange.Offsets(2, 9), shape))
    assertEquals(TextSpan(0, 0, false), HighlightRanges.resolve(HighlightRange.Offsets(0, 0), empty))
  }

  @Test
  fun `a range is lines when it names a start line, offsets otherwise`() {
    val lines = JsonReader("""{"startLine":1,"endLine":2}""").readDocument()
    val offsets = JsonReader("""{"start":3,"end":8}""").readDocument()
    assertEquals(HighlightRange.Lines(1, 2), HighlightRanges.parse(lines))
    assertEquals(HighlightRange.Offsets(3, 8), HighlightRanges.parse(offsets))
  }

  @Test
  fun `a hex colour has six digits, or eight with its alpha`() {
    assertEquals(Color(255, 204, 0), HexColors.parse("#ffcc00"))
    assertEquals(Color(255, 204, 0, 51), HexColors.parse("#FFCC0033"))
    assertNull(HexColors.parse("#fc0"))
    assertNull(HexColors.parse("#gggggg"))
    assertNull(HexColors.parse("Link.activeForeground"))
  }
}
