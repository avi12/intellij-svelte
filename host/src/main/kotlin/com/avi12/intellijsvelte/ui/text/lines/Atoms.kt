package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.text.letters.LetterLook
import com.avi12.intellijsvelte.ui.text.letters.Letters
import java.awt.font.FontRenderContext
import java.awt.font.TextAttribute
import java.awt.font.TextLayout
import java.text.AttributedString

// The embeddings that keep letters in the order they are written, below zero as Java marks an override
private const val OVERRIDE_RTL = -1
private const val OVERRIDE_LTR = -2

/** What of a line is measured and drawn as one: letters of one look and one direction with no gap inside. */
internal data class Atom(
  val start: Int,
  val end: Int,
  val look: LetterLook,
  val isRightToLeft: Boolean,
  /** Whether its letters stand in a vertical line, each in a square. */
  val isUpright: Boolean
)

/** Cuts a text into [Atom]s and measures them. */
internal class Atoms(
  private val letters: Letters,
  private val spacing: Spacing,
  private val flowing: Flowing,
  private val context: FontRenderContext
) {
  private val text = letters.text
  private val cuts = AtomCuts(letters, spacing, flowing)
  private val gaps = AtomGaps(text, spacing)
  private val layouts = HashMap<Pair<Int, Int>, TextLayout>()

  /** The atoms of a stretch, in the order they are written. */
  fun of(
    start: Int,
    end: Int
  ): List<Atom> {
    val starts = generateSequence(start) { cuts.after(it) }.takeWhile { it < end }
    return starts
      .map { from ->
        val to = cuts.after(from).coerceAtMost(end)
        Atom(from, to, letters.lookAt(from), cuts.isRightToLeft(from), cuts.isUpright(from))
      }.toList()
  }

  fun levelOf(index: Int): Byte = cuts.levelOf(index).toByte()

  /** The drawn letters of an atom. */
  fun layoutOf(atom: Atom): TextLayout =
    layouts.getOrPut(atom.start to atom.end) {
      layoutOf(text.substring(atom.start, atom.end), atom.look, atom.isRightToLeft)
    }

  fun layoutOf(
    written: String,
    look: LetterLook,
    isRightToLeft: Boolean
  ): TextLayout {
    val attributed = AttributedString(written)
    attributed.addAttribute(TextAttribute.FONT, look.font)
    // One atom has one direction, which Java is told rather than left to guess
    val direction = TextAttribute.RUN_DIRECTION_RTL.takeIf { isRightToLeft } ?: TextAttribute.RUN_DIRECTION_LTR
    attributed.addAttribute(TextAttribute.RUN_DIRECTION, direction)
    if (flowing.isOverridden) {
      attributed.addAttribute(TextAttribute.BIDI_EMBEDDING, OVERRIDE_RTL.takeIf { isRightToLeft } ?: OVERRIDE_LTR)
    }
    return TextLayout(attributed.iterator, context)
  }

  /** How wide an atom is when it starts [at] pixels into the line. */
  fun widthOf(
    atom: Atom,
    at: Double
  ): Double {
    val picture = atom.look.picture
    val advance by lazy(LazyThreadSafetyMode.NONE) { layoutOf(atom).advance.toDouble() }
    return when {
      picture != null -> Pictures.sizeOf(picture, atom.look.font).width
      text[atom.start] == '\t' -> tabFrom(at, atom)
      text[atom.start] == '\n' -> 0.0
      atom.isUpright -> text.codePointCount(atom.start, atom.end) * atom.square
      text[atom.start] == ' ' -> advance + spacing.word * (atom.end - atom.start)
      else -> advance
    }
  }

  /** The room between two atoms beside each other. */
  fun gapBetween(
    before: Atom,
    after: Atom
  ): Double = gaps.between(before, after)

  /** How much of an atom at the start of a line is an empty half. */
  fun trimAtStart(atom: Atom): Double = gaps.trimAtStart(atom)

  fun widthOf(
    start: Int,
    end: Int,
    at: Double
  ): Double {
    var width = 0.0
    var last: Atom? = null
    for (atom in of(start, end)) {
      width += last?.let { gapBetween(it, atom) } ?: 0.0
      width += widthOf(atom, at + width)
      last = atom
    }
    return width
  }

  private fun tabFrom(
    at: Double,
    atom: Atom
  ): Double {
    val space = layoutOf(" ", atom.look, isRightToLeft = false).advance.toDouble()
    val stop = spacing.tab ?: (spacing.tabSpaces * space)
    val hasNoStops = stop <= 0
    if (hasNoStops) {
      return 0.0
    }
    return (stop - at % stop) * (atom.end - atom.start)
  }
}
