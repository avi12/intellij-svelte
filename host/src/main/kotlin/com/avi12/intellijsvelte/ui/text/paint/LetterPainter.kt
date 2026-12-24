package com.avi12.intellijsvelte.ui.text.paint

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.text.LetterStroke
import com.avi12.intellijsvelte.ui.text.lines.PlacedPiece
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.font.TextLayout
import java.awt.geom.AffineTransform
import java.awt.geom.Rectangle2D

/** What letters are filled with, and the line around them. */
internal data class LetterInk(
  val fill: Color,
  val stroke: LetterStroke?
)

/** Draws the letters of one piece of a line. */
internal object LetterPainter {
  fun paint(
    g: Graphics2D,
    piece: PlacedPiece,
    baseline: Double,
    ink: LetterInk
  ) {
    val layout = piece.layout ?: return
    if (piece.isUpright) {
      upright(g, piece, layout, baseline) { pen, left -> draw(pen, layout, left, baseline, ink) }
      return
    }
    draw(g, layout, piece.left, baseline - piece.look.raise, ink)
  }

  /** The fill behind a piece (`background-color` of a part), as tall as its letters. */
  fun background(
    g: Graphics2D,
    piece: PlacedPiece,
    baseline: Double
  ) {
    val color = piece.look.background ?: return
    val metrics = piece.look.font.getLineMetrics("x", g.fontRenderContext)
    val height = metrics.ascent.toDouble() + metrics.descent
    g.color = color
    g.fill(Rectangle2D.Double(piece.left, baseline - metrics.ascent, piece.width, height))
  }

  private fun draw(
    g: Graphics2D,
    layout: TextLayout,
    left: Double,
    baseline: Double,
    ink: LetterInk
  ) {
    val outline = ink.stroke?.takeIf { it.isUnderFill }
    outline?.let { outline(g, layout, left, baseline, it to ink.fill) }
    g.color = ink.fill
    layout.draw(g, left.toFloat(), baseline.toFloat())
    ink.stroke?.takeIf { !it.isUnderFill }?.let { outline(g, layout, left, baseline, it to ink.fill) }
  }

  private fun outline(
    g: Graphics2D,
    layout: TextLayout,
    left: Double,
    baseline: Double,
    ink: Pair<LetterStroke, Color>
  ) {
    val (stroke, fill) = ink
    g.color = stroke.color?.let { Color(it, true) } ?: fill
    g.stroke = BasicStroke(scaled(stroke.width).toFloat(), BasicStroke.CAP_ROUND, BasicStroke.JOIN_MITER)
    g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    g.draw(layout.getOutline(AffineTransform.getTranslateInstance(left, baseline)))
  }

  // The line is turned already, so a letter that stands is turned back about the middle of its square
  private fun upright(
    g: Graphics2D,
    piece: PlacedPiece,
    layout: TextLayout,
    baseline: Double,
    draw: (Graphics2D, Double) -> Unit
  ) {
    val metrics = piece.look.font.getLineMetrics("x", g.fontRenderContext)
    val middle = baseline - (metrics.ascent - metrics.descent) / 2.0
    val pen = g.create() as Graphics2D
    try {
      pen.rotate(-Math.PI / 2, piece.left + piece.width / 2, middle)
      draw(pen, piece.left + (piece.width - layout.advance) / 2)
    } finally {
      pen.dispose()
    }
  }
}
