package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.effects.DisplayText
import com.avi12.intellijsvelte.ui.style.font.TextFonts
import com.avi12.intellijsvelte.ui.style.text.ContentPiece
import com.avi12.intellijsvelte.ui.text.letters.FontPicker
import com.avi12.intellijsvelte.ui.text.letters.Letter
import com.avi12.intellijsvelte.ui.text.letters.LetterLook
import com.avi12.intellijsvelte.ui.text.letters.Letters
import com.avi12.intellijsvelte.ui.text.letters.Rises
import com.avi12.intellijsvelte.ui.text.letters.Spaces
import com.avi12.intellijsvelte.ui.text.lines.Characters
import java.awt.Color
import java.awt.Font
import java.util.Locale

// The character a picture stands in the place of
private const val PICTURE = "￼"

/** What a component shows as its text: its own, with what its style generates around it. */
internal data class TextSource(
  val text: String,
  val style: Style,
  val font: Font,
  val lineHeight: Double,
  val locale: Locale
) {
  /** The letter `::first-letter` sets apart when it is taller than a line, else null. */
  val initial: List<Letter>
    get() = dressed.take(initialLength.takeIf { firstLetter.text.initialLetter != null } ?: 0)

  /** The letters that are laid out in lines; [firstLine] is how many of them are of the first one. */
  fun letters(firstLine: Int = 0): Letters {
    val rest = dressed.drop(initial.size)
    val first = style.part(Part.FIRST_LINE)
    val look = lookOf(first).takeIf { first != Style() } ?: return Letters(rest)
    return Letters(rest.styledUpTo(firstLine, look))
  }

  /** Whether the first line looks other than the rest. */
  val hasFirstLine: Boolean
    get() = style.part(Part.FIRST_LINE) != Style()

  private val firstLetter = style.part(Part.FIRST_LETTER)
  private val hasFirstLetter = firstLetter != Style()
  private val base = LetterLook(font, raise = Rises.of(style.text.lines.vertical, font.size2D.toDouble(), lineHeight))

  private val dressed: List<Letter> by lazy {
    val parts = marker() + generated(Part.BEFORE) + own() + generated(Part.AFTER)
    val spaced = Spaces.apply(parts, style.text.lines.space, style.text.lines.isWrapping)
    val picker = FontPicker(style, font)
    val shown = spaced.map(picker::dress)
    if (hasFirstLetter) {
      val length = lengthOfFirst(shown)
      shown.take(length).map { it.cased(firstLetter) }.styledUpTo(length, lookOf(firstLetter)) + shown.drop(length)
    } else {
      shown
    }
  }

  private val initialLength: Int
    get() = lengthOfFirst(dressed)

  // The first letter, with the punctuation before and after it
  private fun lengthOfFirst(letters: List<Letter>): Int {
    val start = letters.indexOfFirst { Character.isLetterOrDigit(it.codePoint) }
    val isLed =
      start >= 0 && letters.take(start).all { Characters.isOpening(it.text[0]) }
    return if (isLed) {
      start + 1
    } else {
      minOf(1, letters.size)
    }
  }

  // An outside marker stands before the box, where the panel around it paints it
  private fun marker(): List<Letter> {
    val own = style.part(Part.MARKER)
    val isInside = own.text.content?.isInside == true
    return if (isInside) {
      generated(Part.MARKER)
    } else {
      emptyList()
    }
  }

  // `content` on the element itself puts a picture in the place of its text
  private fun own(): List<Letter> {
    val pieces =
      style.text.content
        ?.pieces
        ?.takeIf { it.isNotEmpty() } ?: return Letters.of(text, base)
    return lettersOf(pieces, style, base)
  }

  private fun generated(part: Part): List<Letter> {
    val own = style.part(part)
    val written = own.content ?: return emptyList()
    val pieces =
      own.text.content
        ?.pieces
        ?.takeIf { it.isNotEmpty() } ?: listOf(ContentPiece.Words(written))
    return lettersOf(pieces, own, lookOf(own))
  }

  private fun lettersOf(
    pieces: List<ContentPiece>,
    own: Style,
    look: LetterLook
  ): List<Letter> {
    val effects = own.effects
    return pieces.flatMap { piece ->
      when (piece) {
        is ContentPiece.Words -> {
          Letters.of(DisplayText.show(piece.text, effects.textTransform, "", effects.letterForms, locale), look)
        }

        is ContentPiece.Picture -> {
          listOf(Letter(PICTURE, look.copy(picture = piece)))
        }
      }
    }
  }

  private fun lookOf(own: Style): LetterLook {
    val font =
      if (own.hasFont) {
        TextFonts.derive(font, own)
      } else {
        font
      }
    return LetterLook(
      font = font,
      color = own.color?.let { Color(it, true) },
      background = own.backgroundColor?.let { Color(it, true) },
      raise = base.raise + Rises.of(own.text.lines.vertical, font.size2D.toDouble(), lineHeight),
      ornaments = own.text.ornaments.takeIf { it.decoration.lines.isNotEmpty() || it.isDrawn }
    )
  }

  // The letters are written as the part has them: `::first-letter { text-transform: uppercase }`
  private fun Letter.cased(own: Style): Letter {
    val effects = own.effects
    return copy(text = DisplayText.show(text, effects.textTransform, "", effects.letterForms, locale))
  }

  private fun List<Letter>.styledUpTo(
    count: Int,
    look: LetterLook
  ): List<Letter> = take(count).map { it.over(look) } + drop(count)

  // A part's own look over the one a letter has
  private fun Letter.over(look: LetterLook) =
    copy(
      look =
        this.look.copy(
          font = look.font.takeIf { it != this@TextSource.font } ?: this.look.font,
          color = look.color ?: this.look.color,
          background = look.background ?: this.look.background,
          raise = this.look.raise + look.raise - base.raise,
          ornaments = look.ornaments ?: this.look.ornaments
        )
    )
}
