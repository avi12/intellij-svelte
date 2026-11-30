package com.avi12.intellijsvelte.documents

import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Test

class TextEditsTest {
  private fun applied(
    text: String,
    vararg edits: TextEdit
  ): String {
    val result = StringBuilder(text)
    TextEdits.backToFront(edits.toList(), text.length).forEach { result.replace(it.start, it.end, it.text) }
    return result.toString()
  }

  @Test
  fun `edits given against the original text land where they were aimed, whatever their order`() {
    val text = "one two three"
    val expected = "1 two 3!"
    assertEquals(expected, applied(text, TextEdit(0, 3, "1"), TextEdit(8, 13, "3"), TextEdit(13, 13, "!")))
    assertEquals(expected, applied(text, TextEdit(13, 13, "!"), TextEdit(8, 13, "3"), TextEdit(0, 3, "1")))
  }

  @Test
  fun `insertions at one offset keep the order they were given in`() {
    assertEquals("abXY", applied("XY", TextEdit(0, 0, "a"), TextEdit(0, 0, "b")))
  }

  @Test
  fun `an insertion at the start of a replaced range goes before it`() {
    assertEquals("ab>C<de", applied("abcde", TextEdit(2, 3, "C<"), TextEdit(2, 2, ">")))
  }

  @Test
  fun `offsets count UTF-16 code units, so an emoji is two`() {
    assertEquals("😀!", applied("😀?", TextEdit(2, 3, "!")))
  }

  @Test
  fun `ranges that overlap are refused`() {
    val failure =
      assertThrows(IllegalArgumentException::class.java) {
        TextEdits.backToFront(listOf(TextEdit(0, 5, ""), TextEdit(4, 6, "")), 10)
      }
    assertEquals("The edits 0..5 and 4..6 overlap", failure.message)
  }

  @Test
  fun `a range outside the text, or one that ends before it starts, is refused`() {
    assertThrows(IllegalArgumentException::class.java) { TextEdits.backToFront(listOf(TextEdit(3, 11, "")), 10) }
    assertThrows(IllegalArgumentException::class.java) { TextEdits.backToFront(listOf(TextEdit(5, 4, "")), 10) }
    assertThrows(IllegalArgumentException::class.java) { TextEdits.backToFront(listOf(TextEdit(-1, 4, "")), 10) }
  }

  @Test
  fun `no edits is no work`() {
    assertEquals(emptyList<TextEdit>(), TextEdits.backToFront(emptyList(), 0))
  }
}
