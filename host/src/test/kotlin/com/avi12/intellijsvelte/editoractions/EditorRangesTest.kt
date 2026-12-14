package com.avi12.intellijsvelte.editoractions

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Test

class EditorRangesTest {
  @Test
  fun `reads both lists and drops ranges that are empty or outside the text`() {
    val json =
      """{"selection":[{"start":0,"end":4},{"start":3,"end":3}],
        "statements":[{"start":2,"end":11},{"end":1}]}"""
    val ranges = EditorRanges.parseAll(JsonReader(json).readDocument(), 10)
    assertEquals(listOf(EditorRanges(listOf(Span(0, 4)), emptyList())), ranges)
  }

  @Test
  fun `the ranges around the caret come smallest first, once each`() {
    val ranges = listOf(Span(0, 20), Span(5, 9), Span(10, 12), Span(5, 9), Span(4, 15))
    assertEquals(listOf(Span(5, 9), Span(4, 15), Span(0, 20)), EditorRanges.around(ranges, Span(6, 6)))
  }

  @Test
  fun `a statement swaps with its nearest sibling inside its block`() {
    val block = Lines(0, 10)
    val statements = listOf(block, Lines(1, 2), Lines(4, 4), Lines(6, 8), Lines(7, 7))
    assertEquals(StatementMove(Lines(4, 4), Lines(6, 8)), StatementMove.of(statements, 4, isDown = true))
    assertEquals(StatementMove(Lines(4, 4), Lines(1, 2)), StatementMove.of(statements, 4, isDown = false))
    assertEquals(StatementMove(Lines(7, 7), null), StatementMove.of(statements, 7, isDown = true))
    assertNull(StatementMove.of(statements, 12, isDown = true))
  }
}
