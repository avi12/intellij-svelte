package com.avi12.intellijsvelte.ui.paint.gaps

import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.contentBounds
import com.avi12.intellijsvelte.ui.layout.gaps.GapKind
import com.avi12.intellijsvelte.ui.layout.gaps.GapLine
import com.avi12.intellijsvelte.ui.layout.gaps.GapLines
import com.avi12.intellijsvelte.ui.paint.box.LinePattern
import com.avi12.intellijsvelte.ui.paint.box.Straight
import com.avi12.intellijsvelte.ui.paint.box.halvesOf
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.box.LineStyle
import com.intellij.ui.scale.JBUIScale
import java.awt.Color
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import javax.swing.JComponent

private const val THIRD = 1.0 / 3
private const val HALF = 0.5

/** Draws the lines of `column-rule` and `row-rule` in the gaps of a panel, over its border and under its children. */
internal object GapPainter {
  fun paint(
    panel: JComponent,
    graphics: Graphics
  ) {
    val layout = panel.layout as? FlexLayout ?: return
    val rules = layout.panel.gapRules.takeIf { it.isDrawn } ?: return
    val content = panel.contentBounds()
    val gaps = layout.arrangementOf(panel, Measures()).gapsIn(content.size) ?: return
    val pen = graphics.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE)
      pen.translate(content.x, content.y)
      val isMirrored = gaps.kind != GapKind.FLEX && layout.panel.box.isRightToLeft
      if (isMirrored) {
        pen.translate(content.width, 0)
        pen.scale(-1.0, 1.0)
      }
      for (line in GapLines(rules, gaps, JBUIScale.scale(1f).toDouble()).all()) {
        draw(pen, line, Style.parseColor(line.color)?.let { Color(it, true) } ?: panel.foreground)
      }
    } finally {
      pen.dispose()
    }
  }

  private fun draw(
    pen: Graphics2D,
    line: GapLine,
    color: Color
  ) {
    pen.color = color
    when (val style = styleOf(line)) {
      LineStyle.DASHED, LineStyle.DOTTED -> {
        patterned(pen, line, style)
      }

      LineStyle.DOUBLE -> {
        pen.fill(line.band(0.0, THIRD))
        pen.fill(line.band(1 - THIRD, 1.0))
      }

      LineStyle.GROOVE, LineStyle.RIDGE -> {
        val (first, second) = halvesOf(style, color, isTopOrLeft = true)
        pen.color = first
        pen.fill(line.band(0.0, HALF))
        pen.color = second
        pen.fill(line.band(HALF, 1.0))
      }

      else -> {
        pen.fill(line.band(0.0, 1.0))
      }
    }
  }

  // A line has no inside: `inset` looks like a ridge and `outset` like a groove, as in a table's shared borders
  private fun styleOf(line: GapLine): LineStyle =
    when (val style = LineStyle.entries.firstOrNull { it.wireName == line.style }) {
      LineStyle.INSET -> LineStyle.RIDGE
      LineStyle.OUTSET -> LineStyle.GROOVE
      else -> style ?: LineStyle.SOLID
    }

  private fun patterned(
    pen: Graphics2D,
    line: GapLine,
    style: LineStyle
  ) {
    val half = line.width / 2
    val straight =
      when {
        line.isBetweenColumns -> Straight(line.middle, line.from, line.middle, line.to, half)
        else -> Straight(line.from, line.middle, line.to, line.middle, half)
      }
    pen.stroke = LinePattern(style, line.width).along(straight)
    pen.draw(straight.shape(style))
  }

  // The part of the line between two shares of its thickness
  private fun GapLine.band(
    from: Double,
    to: Double
  ): Rectangle2D {
    val start = middle - width / 2 + width * from
    val thick = width * (to - from)
    val long = this.to - this.from
    return Rectangle2D.Double(start, this.from, thick, long).takeIf { isBetweenColumns }
      ?: Rectangle2D.Double(this.from, start, long, thick)
  }
}
