package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.font.LetterSize
import com.avi12.intellijsvelte.ui.style.text.InitialLetter
import com.avi12.intellijsvelte.ui.text.letters.LetterLook
import java.awt.font.FontRenderContext
import java.awt.font.TextLayout

// The gap browsers leave beside the letter, in shares of its size
private const val GAP = 0.08

/** The first letter of a text, as tall as several of its lines (`initial-letter`). */
internal class Initial(
  val look: LetterLook,
  val layout: TextLayout,
  private val letter: InitialLetter
) {
  private val width = layout.advance + GAP * look.font.size2D

  /** The lines beside the letter start after it. */
  fun indentOf(index: Int): Double = width.toDouble().takeIf { index < letter.sink } ?: 0.0

  /** A letter that sinks less than it is tall rises above the first line. */
  fun roomAbove(heights: LineHeights): Double = (letter.lines - letter.sink).coerceAtLeast(0.0) * heights.height

  /** A letter that goes down further than the lines beside it makes the text taller. */
  fun roomBelow(
    count: Int,
    heights: LineHeights
  ): Double = (letter.sink - count).coerceAtLeast(0) * heights.height

  /** The line whose baseline the letter stands on. */
  fun lineOf(lines: List<PlacedLine>): PlacedLine = lines[(letter.sink - 1).coerceIn(lines.indices)]

  companion object {
    /** The letter at the size at which it spans the lines it asks for, from the top of the capitals to a baseline. */
    fun of(
      text: String,
      look: LetterLook,
      letter: InitialLetter,
      heights: LineHeights,
      context: FontRenderContext
    ): Initial {
      val ratio = LetterSize.ratioOf(look.font, "cap-height")
      val capital = ratio * look.font.size2D
      val height = (letter.lines - 1) * heights.height + capital
      val font = look.font.deriveFont((height / ratio.coerceAtLeast(MIN_RATIO)).toFloat())
      return Initial(look.copy(font = font), TextLayout(text, font, context), letter)
    }

    private const val MIN_RATIO = 0.1
  }
}
