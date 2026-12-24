package com.avi12.intellijsvelte.ui.text.paint

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.length.Length
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.text.TextDecoration
import com.avi12.intellijsvelte.ui.style.text.TextLine
import com.avi12.intellijsvelte.ui.style.text.TextLineStyle
import com.avi12.intellijsvelte.ui.text.lines.Reach
import java.awt.Font
import java.awt.font.FontRenderContext
import java.awt.font.LineMetrics

/** How a line of a decoration is drawn: its pattern, and how thick it is in pixels. */
internal data class LineShape(
  val style: TextLineStyle,
  val thickness: Double
) {
  /** How tall the whole pattern is. */
  val depth: Double
    get() =
      when (style) {
        TextLineStyle.DOUBLE -> thickness * DOUBLE_DEPTH
        TextLineStyle.WAVY -> thickness * WAVE_DEPTH
        else -> thickness
      }

  companion object {
    const val DOUBLE_DEPTH = 3
    const val WAVE_DEPTH = 4
  }
}

/** Where a line of a decoration is drawn: its upper edge, in pixels below the baseline. */
internal data class DecorationBand(
  val top: Double,
  val shape: LineShape
) {
  companion object {
    fun of(
      line: TextLine,
      decoration: TextDecoration,
      font: Font,
      context: FontRenderContext,
      isVertical: Boolean
    ): DecorationBand {
      val metrics = font.getLineMetrics("x", context)
      val size = font.size2D.toDouble()
      val own = metrics.underlineThickness.toDouble()
      val thickness = (decoration.thickness?.length?.pixels(size) ?: own).coerceAtLeast(1.0)
      val shape =
        LineShape(
          if (line.isMark) {
            TextLineStyle.WAVY
          } else {
            decoration.style
          },
          thickness
        )
      return DecorationBand(topOf(line, decoration, metrics, shape, isVertical), shape)
    }

    /** How far all the lines of a decoration reach from the baseline. */
    fun reachOf(
      decoration: TextDecoration,
      font: Font,
      context: FontRenderContext,
      isVertical: Boolean
    ): Reach =
      decoration.lines.fold(Reach(0.0, 0.0)) { reach, line ->
        val band = of(line, decoration, font, context, isVertical)
        reach.with(Reach(-band.top, band.top + band.shape.depth))
      }

    private fun topOf(
      line: TextLine,
      decoration: TextDecoration,
      metrics: LineMetrics,
      shape: LineShape,
      isVertical: Boolean
    ): Double {
      // In a line that runs down, its right side is over the letters
      val isRightSide = isVertical && "right" in decoration.position
      val over = -metrics.ascent - shape.depth + 1
      val offset = decoration.offset?.pixels(metrics.height.toDouble())
      return when (line) {
        TextLine.THROUGH -> {
          metrics.strikethroughOffset - (shape.depth - metrics.strikethroughThickness) / 2
        }

        TextLine.OVERLINE -> {
          over
        }

        TextLine.SPELLING, TextLine.GRAMMAR -> {
          metrics.descent - shape.depth
        }

        TextLine.UNDERLINE -> {
          (over - (offset ?: 0.0)).takeIf { isRightSide }
            ?: under(decoration, metrics, offset, isVertical)
        }
      }
    }

    private fun under(
      decoration: TextDecoration,
      metrics: LineMetrics,
      offset: Double?,
      isVertical: Boolean
    ): Double {
      val isBelowLetters = "under" in decoration.position || (isVertical && "left" in decoration.position)
      return when {
        isBelowLetters -> metrics.descent + (offset ?: 0.0)
        "from-font" in decoration.position -> metrics.underlineOffset + (offset ?: 0.0)
        else -> offset ?: metrics.underlineOffset.toDouble()
      }
    }

    private fun Length.pixels(whole: Double): Double? = on(LengthBasis(whole, scaled(1.0)))
  }
}
