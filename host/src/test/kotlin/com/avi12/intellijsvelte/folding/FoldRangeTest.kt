package com.avi12.intellijsvelte.folding

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class FoldRangeTest {
  private fun parse(json: String) = FoldRange.parseAll(JsonReader(json).readDocument(), 10)

  @Test
  fun `reads ranges and drops those that are empty or outside the text`() {
    val json =
      """[{"start":0,"end":4},{"start":4,"end":9,"placeholder":"{}","isCollapsed":true},
        {"start":3,"end":3},{"start":8,"end":11},{"end":2},"x"]"""
    assertEquals(listOf(FoldRange(0, 4, "...", false), FoldRange(4, 9, "{}", true)), parse(json))
  }
}
