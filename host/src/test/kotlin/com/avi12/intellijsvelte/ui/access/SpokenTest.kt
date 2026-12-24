package com.avi12.intellijsvelte.ui.access

import com.avi12.intellijsvelte.ui.style.SpeakAs
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class SpokenTest {
  private fun say(
    text: String,
    vararg ways: SpeakAs
  ) = Spoken.of(text, ways.toSet())

  @Test
  fun `a text is said as it is written unless its style asks for more`() {
    assertEquals("Build  7.", say("Build  7."))
    assertEquals("Room 4 0 4", say("Room 404", SpeakAs.DIGITS))
    assertEquals("I D E, 2 6", say("IDE 26", SpeakAs.SPELL_OUT))
  }

  @Test
  fun `punctuation is named or left out`() {
    assertEquals("a full stop b", say("a.b", SpeakAs.LITERAL_PUNCTUATION))
    assertEquals("a b", say("(a), b!", SpeakAs.NO_PUNCTUATION))
    assertEquals("a full stop b", say("a.b", SpeakAs.SPELL_OUT, SpeakAs.LITERAL_PUNCTUATION))
    assertEquals("1 2 3 4", say("12-34", SpeakAs.DIGITS, SpeakAs.NO_PUNCTUATION))
  }

  @Test
  fun `the accessible name is said that way whatever it comes from`() {
    val sources = AccessibleSources(text = "PR 12", speakAs = setOf(SpeakAs.DIGITS))
    assertEquals("PR 1 2", AccessibleNames.name(sources))
    assertEquals("PR 3 4", AccessibleNames.name(sources.with("text", "PR 34")))
  }
}
