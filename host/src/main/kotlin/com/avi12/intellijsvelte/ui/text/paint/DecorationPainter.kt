package com.avi12.intellijsvelte.ui.text.paint

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.text.TextDecoration
import com.avi12.intellijsvelte.ui.style.text.TextLine
import com.avi12.intellijsvelte.ui.text.lines.PlacedPiece
import com.intellij.openapi.editor.colors.CodeInsightColors
import com.intellij.openapi.editor.colors.EditorColorsManager
import com.intellij.openapi.editor.colors.TextAttributesKey
import java.awt.Color
import java.awt.Graphics2D
import java.awt.geom.AffineTransform
import java.awt.geom.Area
import java.awt.geom.PathIterator
import java.awt.geom.Rectangle2D

private const val COORDINATES = 6

/** A stretch of a line whose pieces have the same decoration. */
internal class Decorated(
  val decoration: TextDecoration,
  val pieces: List<PlacedPiece>,
  val color: Color,
  val baseline: Double,
  val isVertical: Boolean
) {
  val from: Double = pieces.minOf { it.left }
  val to: Double = pieces.maxOf { it.right }
  val largest: PlacedPiece = pieces.maxBy { it.look.font.size2D }
}

/** Draws the lines of `text-decoration`, each kind before or after the letters as CSS has it. */
internal class DecorationPainter(
  private val g: Graphics2D
) {
  /** The lines under and over a text, which its letters are drawn on. */
  fun paintBehind(stretch: Decorated) {
    for (line in stretch.decoration.lines - TextLine.THROUGH) {
      paint(stretch, line)
    }
  }

  /** The line through a text, over its letters. */
  fun paintThrough(stretch: Decorated) {
    if (TextLine.THROUGH in stretch.decoration.lines) {
      paint(stretch, TextLine.THROUGH)
    }
  }

  private fun paint(
    stretch: Decorated,
    line: TextLine
  ) {
    val decoration = stretch.decoration
    val font = stretch.largest.look.font
    val band = DecorationBand.of(line, decoration, font, g.fontRenderContext, stretch.isVertical)
    val color =
      if (line.isMark) {
        markColor(line)
      } else {
        decoration.color?.let { Color(it, true) }
      }
    val pen = LinePen(color ?: stretch.color, band.shape)
    val top = stretch.baseline - stretch.largest.look.raise + band.top
    val inset = decoration.insets.map(::scaled)
    val from = stretch.from + inset.getOrElse(0) { 0.0 }
    val to = stretch.to - inset.getOrElse(1) { 0.0 }
    val isSkipping = decoration.isSkippingInk && line != TextLine.THROUGH
    val gaps =
      if (isSkipping) {
        inkAt(stretch.pieces, stretch.baseline, top, band.shape.depth)
      } else {
        emptyList()
      }
    var start = from
    for (gap in gaps) {
      pen.draw(g, start, gap.start, top)
      start = maxOf(start, gap.endInclusive)
    }
    pen.draw(g, start, to, top)
  }

  // Where the letters cross the band a line is drawn in, with as much room beside them as the line is thick
  private fun inkAt(
    pieces: List<PlacedPiece>,
    baseline: Double,
    top: Double,
    depth: Double
  ): List<ClosedFloatingPointRange<Double>> {
    val band = Rectangle2D.Double(pieces.first().left - depth, top - 1, 0.0, depth + 2)
    val found = ArrayList<ClosedFloatingPointRange<Double>>()
    for (piece in pieces) {
      val layout = piece.layout?.takeIf { !piece.isUpright } ?: continue
      val ink = layout.getOutline(AffineTransform.getTranslateInstance(piece.left, baseline - piece.look.raise))
      band.setRect(piece.left - depth, band.y, piece.width + depth * 2, band.height)
      if (ink.intersects(band)) {
        found += spansOf(Area(ink).apply { intersect(Area(band)) }).map { it.start - depth..it.endInclusive + depth }
      }
    }
    return found.sortedBy { it.start }
  }

  private fun spansOf(area: Area): List<ClosedFloatingPointRange<Double>> {
    val spans = ArrayList<ClosedFloatingPointRange<Double>>()
    val points = DoubleArray(COORDINATES)
    var left = Double.MAX_VALUE
    var right = -Double.MAX_VALUE
    val path = area.getPathIterator(null, 1.0)
    while (!path.isDone) {
      val isClosed = path.currentSegment(points) == PathIterator.SEG_CLOSE
      if (isClosed) {
        spans.add(left..right)
        left = Double.MAX_VALUE
        right = -Double.MAX_VALUE
      } else {
        left = minOf(left, points[0])
        right = maxOf(right, points[0])
      }
      path.next()
    }
    return spans
  }

  // The colors the editor marks its own findings with
  private fun markColor(line: TextLine): Color? {
    val scheme = EditorColorsManager.getInstance().globalScheme
    val own = TextAttributesKey.find(TYPO.takeIf { line == TextLine.SPELLING } ?: GRAMMAR)
    return scheme.getAttributes(own)?.effectColor
      ?: scheme.getAttributes(CodeInsightColors.WEAK_WARNING_ATTRIBUTES)?.effectColor
  }

  private companion object {
    const val TYPO = "TYPO"
    const val GRAMMAR = "GRAMMAR_ERROR"
  }
}
