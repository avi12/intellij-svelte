package com.avi12.intellijsvelte.formatting

import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class IndentRuleTest {
  private fun parse(json: String) = IndentRule.parse(JsonReader(json).readDocument())

  @Test
  fun `reads what a code style sets and leaves the rest to the IDE`() {
    assertEquals(IndentRule(2, false, null), parse("""{"tabWidth":2,"useTabs":false}"""))
    assertEquals(IndentRule(null, null, 4), parse("""{"continuationWidth":4}"""))
  }

  @Test
  fun `a width out of range or of the wrong type is not set`() {
    assertEquals(IndentRule(null, null, null), parse("""{"tabWidth":0,"useTabs":"yes","continuationWidth":99}"""))
  }
}
