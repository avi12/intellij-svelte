package com.avi12.intellijsvelte.ui.text.paint

import com.avi12.intellijsvelte.ui.style.text.Emphasis
import com.avi12.intellijsvelte.ui.text.lines.EMPHASIS_SIZE
import com.avi12.intellijsvelte.ui.text.lines.PlacedLine
import com.avi12.intellijsvelte.ui.text.lines.PlacedPiece
import java.awt.Color
import java.awt.Graphics2D
import java.awt.font.TextLayout

/** Draws the marks of `text-emphasis` beside the letters of a line. */
internal class EmphasisPainter(
  private val text: String,
  private val emphasis: Emphasis,
  private val isVertical: Boolean
) {
  // In a line that runs down, over is its right side
  private val isBelow =
    if (isVertical) {
      emphasis.isLeft
    } else {
      emphasis.isUnder
    }

  /** [color] is the color of the letters, which the marks take when they have none. */
  fun paint(
    g: Graphics2D,
    piece: PlacedPiece,
    line: PlacedLine,
    color: Color
  ) {
    val letters = piece.look.font
    val mark =
      TextLayout(emphasis.shown(isVertical), letters.deriveFont(letters.size2D * EMPHASIS_SIZE), g.fontRenderContext)
    val metrics = letters.getLineMetrics("x", g.fontRenderContext)
    val shift = (metrics.descent + mark.ascent).takeIf { isBelow } ?: -metrics.ascent
    g.color = emphasis.color?.let { Color(it, true) } ?: color
    for (index in piece.letters.filter(::isMarked)) {
      mark.draw(g, (middleOf(piece, index) - mark.advance / 2).toFloat(), line.baseline.toFloat() + shift)
    }
  }

  private fun middleOf(
    piece: PlacedPiece,
    index: Int
  ): Double {
    val start = index - piece.letters.first
    val end = start + Character.charCount(text.codePointAt(index))
    val bounds = piece.layout?.getLogicalHighlightShape(start, end)?.bounds2D
    return piece.left + (bounds?.centerX?.takeIf { !piece.isUpright } ?: (piece.width / 2))
  }

  // Punctuation and spaces get no mark
  private fun isMarked(index: Int): Boolean {
    if (text[index].isLowSurrogate()) {
      return false
    }
    val codePoint = text.codePointAt(index)
    return Character.isLetterOrDigit(codePoint) || Character.getType(codePoint) == Character.OTHER_SYMBOL.toInt()
  }
}
