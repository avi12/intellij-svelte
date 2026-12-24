package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.font.LetterSize
import com.avi12.intellijsvelte.ui.style.text.BoxTrim
import com.avi12.intellijsvelte.ui.style.text.Emphasis
import com.avi12.intellijsvelte.ui.text.letters.LetterLook
import java.awt.Font
import java.awt.font.FontRenderContext

/** The size of the marks of `text-emphasis` beside the letters'. */
internal const val EMPHASIS_SIZE = 0.5f

/** How far something reaches above the baseline and below it. */
internal data class Reach(
  val above: Double,
  val below: Double
) {
  val height: Double
    get() = above + below

  fun with(other: Reach) = Reach(maxOf(above, other.above), maxOf(below, other.below))
}

/** How tall the lines of a text are. */
internal class LineHeights(
  private val font: Font,
  val context: FontRenderContext,
  /** `line-height` in pixels, null for the font's own. */
  private val lineHeight: Double?,
  private val emphasis: Emphasis?,
  /** How far the lines of its decoration reach above the baseline and below it. */
  private val decoration: Reach = Reach(0.0, 0.0)
) {
  /** What a line is at least, whatever is in it. */
  val strut: Reach by lazy { spread(reachOf(LetterLook(font))) }

  /** The line's own height, which percentages are of. */
  val height: Double
    get() = lineHeight ?: strut.height

  fun of(pieces: List<PlacedPiece>): Reach {
    val reach =
      pieces.fold(strut) { reach, piece ->
        val own = reachOf(piece.look)
        // A picture stands on the baseline as it is
        val spread = own.takeIf { piece.look.picture != null } ?: spread(own)
        reach.with(Reach(spread.above + piece.look.raise, spread.below - piece.look.raise))
      }
    return withMarks(reach.with(decoration))
  }

  /** How far the letters of a look reach, without the room `line-height` adds. */
  fun reachOf(look: LetterLook): Reach {
    look.picture?.let { return Reach(Pictures.sizeOf(it, look.font).height, 0.0) }
    val metrics = look.font.getLineMetrics("x", context)
    val size = look.font.size2D.toDouble()
    val gap = (look.metrics.lineGap?.times(size) ?: metrics.leading.toDouble()) / 2
    val above = look.metrics.ascent?.times(size) ?: metrics.ascent.toDouble()
    val below = look.metrics.descent?.times(size) ?: metrics.descent.toDouble()
    return Reach(above + gap, below + gap)
  }

  /** How much of the room above the first line and below the last goes. */
  fun trims(trim: BoxTrim): Pair<Double, Double> {
    val natural = reachOf(LetterLook(font))
    val size = font.size2D
    val top =
      when (trim.over) {
        "cap" -> LetterSize.ratioOf(font, "cap-height") * size
        "ex" -> LetterSize.ratioOf(font, "ex-height") * size
        else -> natural.above
      }
    val bottom = natural.below.takeIf { trim.under != "alphabetic" } ?: 0.0
    return (strut.above - top).takeIf { trim.isStart }.orZero() to (strut.below - bottom).takeIf { trim.isEnd }.orZero()
  }

  private fun Double?.orZero() = this ?: 0.0

  // `line-height` puts half of what is left over above the letters and half below
  private fun spread(reach: Reach): Reach {
    val half = ((lineHeight ?: return reach) - reach.height) / 2
    return Reach(reach.above + half, reach.below + half)
  }

  private fun withMarks(reach: Reach): Reach {
    val mark = emphasis?.let { (font.size2D * EMPHASIS_SIZE).toDouble() } ?: return reach
    return if (emphasis.isUnder) {
      reach.copy(below = reach.below + mark)
    } else {
      reach.copy(above = reach.above + mark)
    }
  }
}
