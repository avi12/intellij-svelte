package com.avi12.intellijsvelte.typing

import com.avi12.intellijsvelte.documents.TextEdit
import com.avi12.intellijsvelte.json.JsonReader
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertNull
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test

private fun json(text: String) = JsonReader(text).readDocument()

class TypingRulesTest {
  private val rules =
    TypingRules.of(
      json(
        """{"autoClosingPairs":[{"open":"(","close":")"},{"open":"**","close":"**"},{"open":"'","close":"'"}],
          "replacements":[{"typed":"->","insert":"→"}],
          "onEnterRules":[{"beforeText":"^ *> ","appendText":"> "},{"beforeText":"(","appendText":"x"}],
          "triggerCharacters":">","hasOnTyped":true}"""
      )
    )

  @Test
  fun `a pair closes after its opening text and leaves the caret between`() {
    assertEquals(TypedChange(1, 1, ")", 1), rules.afterTyped("(", 1))
    assertEquals(TypedChange(2, 2, "**", 2), rules.afterTyped("**", 2))
  }

  @Test
  fun `a pair is left alone when closed, before a word or as an apostrophe`() {
    assertNull(rules.afterTyped("()", 1))
    assertNull(rules.afterTyped("(a", 1))
    assertNull(rules.afterTyped("don'", 4))
  }

  @Test
  fun `a replacement takes the typed text`() {
    assertEquals(TypedChange(2, 4, "→", 3), rules.afterTyped("a ->", 4))
  }

  @Test
  fun `typing inside a closing text steps over it`() {
    assertTrue(rules.stepsOver(')', "()", 1))
    assertTrue(rules.stepsOver('*', "**a**", 4))
    assertFalse(rules.stepsOver(')', "(a", 1))
  }

  @Test
  fun `an empty pair is deleted whole and a selection is surrounded`() {
    assertEquals(')', rules.emptyPairClose('(', "()", 1))
    assertNull(rules.emptyPairClose('(', "(a", 1))
    assertEquals(AutoPair("(", ")"), rules.surrounding('('))
    assertNull(rules.surrounding('*'))
  }

  @Test
  fun `enter continues a line unless the IDE already did`() {
    assertEquals("> ", rules.onEnter("> quoted", ""))
    assertNull(rules.onEnter("> quoted", "> "))
    assertNull(rules.onEnter("plain", ""))
  }

  @Test
  fun `a pattern the IDE cannot read is reported and skipped`() {
    assertEquals(listOf("("), rules.invalidPatterns)
  }

  @Test
  fun `onTyped is asked after its trigger characters only`() {
    assertTrue(rules.asksAfter('>'))
    assertFalse(rules.asksAfter('a'))
    assertFalse(TypingRules().asksAfter('>'))
  }

  @Test
  fun `edits apply back to front and are dropped once the document moved`() {
    val answer = json("""{"edits":[{"start":0,"end":0,"text":"a"},{"start":2,"end":3,"text":"b"}]}""")
    assertEquals(listOf(TextEdit(2, 3, "b"), TextEdit(0, 0, "a")), TypedEdits.applicable(answer, 7, 7, 3))
    assertEquals(emptyList<TextEdit>(), TypedEdits.applicable(answer, 7, 8, 3))
    assertEquals(emptyList<TextEdit>(), TypedEdits.applicable(answer, 7, 7, 1))
  }
}
