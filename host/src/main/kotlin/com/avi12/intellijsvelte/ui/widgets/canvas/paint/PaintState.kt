package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import com.avi12.intellijsvelte.ui.widgets.canvas.effects.Effects
import java.awt.AlphaComposite
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Font
import java.awt.Paint
import java.awt.RenderingHints
import java.awt.Shape
import java.awt.geom.AffineTransform

private const val DEFAULT_MITER = 10f
private const val DEFAULT_FONT_SIZE = 10f

/** `globalCompositeOperation`, in the plugin's order, as Java2D calls each. */
internal val COMPOSITES =
  intArrayOf(
    AlphaComposite.SRC_OVER,
    AlphaComposite.SRC_IN,
    AlphaComposite.SRC_OUT,
    AlphaComposite.SRC_ATOP,
    AlphaComposite.DST_OVER,
    AlphaComposite.DST_IN,
    AlphaComposite.DST_OUT,
    AlphaComposite.DST_ATOP,
    AlphaComposite.SRC,
    AlphaComposite.XOR
  )

internal enum class TextAlign { START, END, LEFT, RIGHT, CENTER }

internal enum class TextBaseline { ALPHABETIC, TOP, HANGING, MIDDLE, IDEOGRAPHIC, BOTTOM }

/** `imageSmoothingQuality`, in the plugin's order. */
internal enum class SmoothingQuality { LOW, MEDIUM, HIGH }

/** The settings of a context, copied by `save` and put back by `restore`. */
internal data class PaintState(
  val transform: AffineTransform = AffineTransform(),
  val clip: Shape? = null,
  val fill: Paint = Color.BLACK,
  val stroke: Paint = Color.BLACK,
  val lineWidth: Float = 1f,
  val lineCap: Int = BasicStroke.CAP_BUTT,
  val lineJoin: Int = BasicStroke.JOIN_MITER,
  val miterLimit: Float = DEFAULT_MITER,
  val dash: List<Float> = emptyList(),
  val dashOffset: Float = 0f,
  val alpha: Float = 1f,
  val composite: Int = AlphaComposite.SRC_OVER,
  val isSmoothing: Boolean = true,
  val quality: SmoothingQuality = SmoothingQuality.LOW,
  val effects: Effects = Effects(),
  val font: Font = Font(Font.SANS_SERIF, Font.PLAIN, 1).deriveFont(DEFAULT_FONT_SIZE),
  val textAlign: TextAlign = TextAlign.START,
  val textBaseline: TextBaseline = TextBaseline.ALPHABETIC,
  val textStyle: TextStyle = TextStyle()
) {
  /** How a picture drawn at another size is resampled. */
  fun interpolation(): Any {
    if (!isSmoothing) {
      return RenderingHints.VALUE_INTERPOLATION_NEAREST_NEIGHBOR
    }
    val isHigh = quality == SmoothingQuality.HIGH
    return RenderingHints.VALUE_INTERPOLATION_BICUBIC.takeIf { isHigh }
      ?: RenderingHints.VALUE_INTERPOLATION_BILINEAR
  }

  fun basicStroke(): BasicStroke {
    val isDashed = dash.any { it > 0f }
    return BasicStroke(
      lineWidth,
      lineCap,
      lineJoin,
      miterLimit.coerceAtLeast(1f),
      dash.toFloatArray().takeIf { isDashed },
      dashOffset.coerceAtLeast(0f)
    )
  }
}
