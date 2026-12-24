package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.Hyphenation
import com.avi12.intellijsvelte.ui.style.text.LineRules
import com.avi12.intellijsvelte.ui.style.text.LineStrictness
import com.avi12.intellijsvelte.ui.style.text.WordBreak
import com.avi12.intellijsvelte.ui.text.letters.LetterLook
import com.avi12.intellijsvelte.ui.text.letters.Letters
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import java.awt.Font
import java.util.Locale

internal class LineBreaksTest {
  private val look = LetterLook(Font(Font.SANS_SERIF, Font.PLAIN, 12))

  /** The text with a `|` at every place a line may end, a `-` before it where the line shows a hyphen. */
  private fun broken(
    text: String,
    rules: LineRules = LineRules()
  ): String {
    val letters = Letters(Letters.of(text, look))
    val breaks = LineBreaks(letters, rules, Locale.ENGLISH).find().filter { !it.isForced }
    val result = StringBuilder(letters.text)
    for (place in breaks.reversed()) {
      result.insert(
        place.at,
        if (place.isHyphen) {
          "-|"
        } else {
          "|"
        }
      )
    }
    return result.toString()
  }

  @Test
  fun `a line ends after a space, a hyphen and an ideograph, not inside a name`() {
    assertEquals("one |two-|three", broken("one two-three"))
    assertEquals("see |example.com |now", broken("see example.com now"))
    assertEquals("漢|字。|か", broken("漢字。か"))
  }

  @Test
  fun `word-break decides between two letters`() {
    assertEquals("a|b |c|d", broken("ab cd", LineRules(wordBreak = WordBreak.BREAK_ALL)))
    assertEquals("漢字 |漢字", broken("漢字 漢字", LineRules(wordBreak = WordBreak.KEEP_ALL)))
    assertEquals("a|. |b", broken("a. b", LineRules(strictness = LineStrictness.ANYWHERE)))
  }

  @Test
  fun `a strict line never starts with a small kana`() {
    assertEquals("き|ゃ", broken("きゃ"))
    assertEquals("きゃ", broken("きゃ", LineRules(strictness = LineStrictness.STRICT)))
  }

  @Test
  fun `a soft hyphen is a place, shown only where it is used`() {
    assertEquals("dic-|tion-|ary", broken("dic\u00adtion\u00adary"))
    assertEquals(
      "dictionary",
      broken("dic\u00adtion\u00adary", LineRules(hyphenation = Hyphenation(isAllowed = false)))
    )
    val limited = Hyphenation(leastBefore = 4, leastAfter = 3)
    assertEquals("diction-|ary", broken("dic\u00adtion\u00adary", LineRules(hyphenation = limited)))
    assertEquals("long|word", broken("long\u200bword"))
  }
}
