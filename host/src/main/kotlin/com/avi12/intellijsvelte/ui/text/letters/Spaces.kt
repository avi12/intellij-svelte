package com.avi12.intellijsvelte.ui.text.letters

import com.avi12.intellijsvelte.ui.style.text.SpaceCollapse
import com.avi12.intellijsvelte.ui.style.text.WhiteSpace

private const val BREAK = "\n"
private val BLANKS = setOf(" ", "\t")

/** What `white-space` makes of the spaces, tabs and line breaks of a text. */
internal object Spaces {
  fun apply(
    letters: List<Letter>,
    space: WhiteSpace,
    isWrapping: Boolean
  ): List<Letter> {
    // A component shows every space of a text it never wraps
    val unset =
      if (isWrapping) {
        SpaceCollapse.COLLAPSE
      } else {
        SpaceCollapse.PRESERVE_SPACES
      }
    val collapse = space.collapse ?: unset
    val plain = letters.filter { it.text != "\r" }
    val broken =
      if (collapse.hasBreaks) {
        plain
      } else {
        plain.map { it.unless(BREAK) }
      }
    val spaced =
      if (collapse.hasSpaces) {
        keep(broken, collapse)
      } else {
        collapsed(broken)
      }
    return trimmed(spaced, space)
  }

  // The letter, or a space in the place of one that is [blank]
  private fun Letter.unless(blank: String): Letter {
    val isBlank = text == blank
    return copy(text = " ").takeIf { isBlank } ?: this
  }

  // `preserve-spaces` keeps a tab as one space
  private fun keep(
    letters: List<Letter>,
    collapse: SpaceCollapse
  ) = if (collapse.hasBreaks) {
    letters
  } else {
    letters.map { it.unless("\t") }
  }

  // A run of spaces is its first one, and none stands beside a line break
  private fun collapsed(letters: List<Letter>): List<Letter> {
    val kept = ArrayList<Letter>()
    for (letter in letters) {
      val isBlank = letter.text in BLANKS
      val before = kept.lastOrNull()?.text
      if (isBlank) {
        val isDropped = before == " " || before == BREAK || before == null
        if (!isDropped) {
          kept.add(letter.copy(text = " "))
        }
        continue
      }
      val isAfterBlank = letter.text == BREAK && before == " "
      if (isAfterBlank) {
        kept.removeLast()
      }
      kept.add(letter)
    }
    val isBlankAtEnd = kept.lastOrNull()?.isSpace == true
    return if (isBlankAtEnd) {
      kept.dropLast(1)
    } else {
      kept
    }
  }

  private fun trimmed(
    letters: List<Letter>,
    space: WhiteSpace
  ): List<Letter> {
    fun isBlank(letter: Letter) = letter.text in BLANKS || letter.text == BREAK

    val fromStart =
      if (space.isTrimmedBefore) {
        letters.dropWhile(::isBlank)
      } else {
        letters
      }
    return if (space.isTrimmedAfter) {
      fromStart.dropLastWhile(::isBlank)
    } else {
      fromStart
    }
  }
}
