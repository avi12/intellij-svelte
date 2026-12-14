package com.avi12.intellijsvelte.spelling

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class SpellingRangesTest {
  private fun parse(json: String) = SpellingRanges.parseAll(JsonReader(json).readDocument(), 20)

  @Test
  fun `reads check and ignore, dropping ranges that are empty or outside the text`() {
    val json =
      """{"check":[{"start":0,"end":5},{"start":4,"end":4},{"start":18,"end":25}],
        "ignore":[{"start":1,"end":2}]}"""
    val answer = parse(json)
    assertEquals(listOf(SpellingRanges(listOf(0 until 5), listOf(1 until 2))), answer)
  }

  @Test
  fun `a missing or null check means the whole text`() {
    assertEquals(listOf(SpellingRanges(null, emptyList())), parse("""{"check":null}"""))
    assertEquals(listOf(SpellingRanges(null, emptyList())), parse("{}"))
  }

  @Test
  fun `checks what any provider checks within the element, minus what any ignores`() {
    val answers =
      listOf(
        SpellingRanges(listOf(0 until 4, 10 until 14), listOf(2 until 3)),
        SpellingRanges(listOf(3 until 6), listOf(12 until 20))
      )
    assertEquals(listOf(1 until 2, 3 until 6, 10 until 12), SpellingRanges.toCheck(answers, 1, 13))
  }

  @Test
  fun `a provider with no check opens the whole element, and no answer checks nothing`() {
    val answers = listOf(SpellingRanges(listOf(0 until 1), emptyList()), SpellingRanges(null, listOf(5 until 7)))
    assertEquals(listOf(2 until 5, 7 until 9), SpellingRanges.toCheck(answers, 2, 9))
    assertEquals(emptyList<IntRange>(), SpellingRanges.toCheck(emptyList(), 0, 9))
  }
}
