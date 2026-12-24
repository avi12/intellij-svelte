package com.avi12.intellijsvelte.ui.text.paint

import com.avi12.intellijsvelte.ui.style.text.Ornaments
import com.avi12.intellijsvelte.ui.style.text.TextDecoration
import com.avi12.intellijsvelte.ui.text.lines.Initial
import com.avi12.intellijsvelte.ui.text.lines.Pictures
import com.avi12.intellijsvelte.ui.text.lines.PlacedLine
import com.avi12.intellijsvelte.ui.text.lines.PlacedPiece
import com.avi12.intellijsvelte.ui.text.lines.PlacedText
import java.awt.Color
import java.awt.Graphics2D

/** Draws a text that is laid out, its top left at the origin. */
internal class TextPainter(
  private val ornaments: Ornaments,
  private val color: Color,
  private val isVertical: Boolean = false
) {
  fun paint(
    g: Graphics2D,
    placed: PlacedText,
    initial: Initial?
  ) {
    val emphasis = ornaments.emphasis?.let { EmphasisPainter(placed.text, it, isVertical) }
    val pen = g.create() as Graphics2D
    try {
      pen.translate(0.0, -placed.trimmedTop)
      placed.lines.forEach { line(pen, it, emphasis) }
      initial?.let { first(pen, it, placed.lines) }
    } finally {
      pen.dispose()
    }
  }

  private fun first(
    g: Graphics2D,
    initial: Initial,
    lines: List<PlacedLine>
  ) {
    val line = initial.lineOf(lines)
    val piece = PlacedPiece(initial.look, 0.0, initial.layout.advance.toDouble(), initial.layout, IntRange.EMPTY)
    LetterPainter.paint(g, piece, line.top + line.baseline, inkOf(piece))
  }

  private fun line(
    g: Graphics2D,
    line: PlacedLine,
    emphasis: EmphasisPainter?
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.translate(0.0, line.top)
      pen.scale(line.scale, line.scale)
      val stretches = decorated(line)
      val decorations = DecorationPainter(pen)
      line.pieces.forEach { LetterPainter.background(pen, it, line.baseline) }
      stretches.forEach(decorations::paintBehind)
      for (piece in line.pieces) {
        Pictures.paint(pen, piece, line.baseline, colorOf(piece))
        LetterPainter.paint(pen, piece, line.baseline, inkOf(piece))
        emphasis?.paint(pen, piece, line, colorOf(piece))
      }
      stretches.forEach(decorations::paintThrough)
    } finally {
      pen.dispose()
    }
  }

  private fun colorOf(piece: PlacedPiece): Color = piece.look.color ?: color

  private fun inkOf(piece: PlacedPiece): LetterInk {
    val own = piece.look.ornaments
    val fill = own?.fill ?: ornaments.fill.takeIf { piece.look.color == null }
    return LetterInk(fill?.let { Color(it, true) } ?: colorOf(piece), own?.stroke ?: ornaments.stroke)
  }

  // Neighbors with the same decoration and the same color share one line
  private fun decorated(line: PlacedLine): List<Decorated> {
    val stretches = ArrayList<MutableList<PlacedPiece>>()
    for (piece in line.pieces.sortedBy { it.left }) {
      val last = stretches.lastOrNull()?.last()
      val isSame = last != null && decorationOf(last) == decorationOf(piece) && colorOf(last) == colorOf(piece)
      if (isSame) {
        stretches.last().add(piece)
      } else {
        stretches.add(mutableListOf(piece))
      }
    }
    return stretches
      .filter { decorationOf(it.first()).lines.isNotEmpty() }
      .map { Decorated(decorationOf(it.first()), it, colorOf(it.first()), line.baseline, isVertical) }
  }

  private fun decorationOf(piece: PlacedPiece): TextDecoration {
    val own = piece.look.ornaments?.decoration
    return own?.takeIf { it.lines.isNotEmpty() } ?: ornaments.decoration
  }
}
