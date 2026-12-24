package com.avi12.intellijsvelte.ui.text.letters

import com.avi12.intellijsvelte.ui.style.text.ContentPiece
import com.avi12.intellijsvelte.ui.style.text.FaceMetrics
import com.avi12.intellijsvelte.ui.style.text.Ornaments
import java.awt.Color
import java.awt.Font
import java.util.BitSet

/** How a stretch of a text is drawn; what is null is as the rest of the text. */
internal data class LetterLook(
  val font: Font,
  val color: Color? = null,
  val background: Color? = null,
  /** How far it is raised above the line, in pixels. */
  val raise: Double = 0.0,
  val ornaments: Ornaments? = null,
  val metrics: FaceMetrics = FaceMetrics(),
  val picture: ContentPiece.Picture? = null
)

/** One character, or a picture in the place of one. */
internal data class Letter(
  val text: String,
  val look: LetterLook
) {
  val codePoint: Int = text.codePointAt(0)

  val isSpace: Boolean
    get() = text == " "
}

/** The text as it is laid out: what is shown of it, how each letter looks, and where a line may end unseen. */
internal class Letters(
  letters: List<Letter>
) {
  val text: String
  private val looks = ArrayList<LetterLook>()

  /** The places a soft hyphen was written at, where a line may end in a hyphen. */
  val hyphenPlaces = BitSet()

  /** The places a zero width space was written at. */
  val breakPlaces = BitSet()

  init {
    val builder = StringBuilder()
    for (letter in letters) {
      when (letter.codePoint) {
        SOFT_HYPHEN -> {
          hyphenPlaces.set(builder.length)
        }

        ZERO_WIDTH_SPACE -> {
          breakPlaces.set(builder.length)
        }

        else -> {
          builder.append(letter.text)
          repeat(letter.text.length) { looks.add(letter.look) }
        }
      }
    }
    text = builder.toString()
  }

  fun lookAt(index: Int): LetterLook = looks[index]

  companion object {
    const val SOFT_HYPHEN = 0xAD
    const val ZERO_WIDTH_SPACE = 0x200B

    /** The characters of [text], each with the same look. */
    fun of(
      text: String,
      look: LetterLook
    ): List<Letter> = text.codePoints().mapToObj { Letter(Character.toString(it), look) }.toList()
  }
}
