package com.avi12.intellijsvelte.ui.widgets.canvas

import java.awt.AlphaComposite
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Font
import java.awt.LinearGradientPaint
import java.awt.MultipleGradientPaint.CycleMethod
import java.awt.Paint
import java.awt.RadialGradientPaint
import java.awt.Shape
import java.awt.geom.AffineTransform

private const val CHANNEL = 0xFF
private const val RED_SHIFT = 24
private const val GREEN_SHIFT = 16
private const val BLUE_SHIFT = 8
private const val MIN_STEP = 0.00001f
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
  val font: Font = Font(Font.SANS_SERIF, Font.PLAIN, 1).deriveFont(DEFAULT_FONT_SIZE),
  val textAlign: TextAlign = TextAlign.START,
  val textBaseline: TextBaseline = TextBaseline.ALPHABETIC
) {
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

/** A `0xRRGGBBAA` number of the plugin as a color. */
internal fun colorOf(packed: Long): Color =
  Color(
    (packed shr RED_SHIFT).toInt() and CHANNEL,
    (packed shr GREEN_SHIFT).toInt() and CHANNEL,
    (packed shr BLUE_SHIFT).toInt() and CHANNEL,
    packed.toInt() and CHANNEL
  )

private enum class GradientKind { LINEAR, RADIAL }

/** Java wants offsets that grow strictly and at least two of them. */
private fun stopsOf(
  reader: CommandReader,
  start: Float
): Pair<FloatArray, Array<Color>> {
  val read = List(reader.int()) { reader.number().toFloat() to colorOf(reader.number().toLong()) }
  val stops = read.ifEmpty { listOf(0f to Color(0, true)) }
  val padded = stops.takeIf { it.size > 1 } ?: (stops + stops)
  var last = -1f
  val offsets =
    padded.mapIndexed { index, (offset, _) ->
      val placed = start + offset * (1f - start)
      val ceiling = 1f - (padded.size - 1 - index) * MIN_STEP
      last = minOf(maxOf(placed, last + MIN_STEP, 0f), ceiling)
      last
    }
  return offsets.toFloatArray() to padded.map { it.second }.toTypedArray()
}

/** The paint of one gradient command. */
internal fun readGradient(reader: CommandReader): Paint =
  when (GradientKind.entries[reader.int()]) {
    GradientKind.LINEAR -> linear(reader)
    GradientKind.RADIAL -> radial(reader)
  }

private fun linear(reader: CommandReader): Paint {
  val from = reader.point()
  val to = reader.point()
  val (offsets, colors) = stopsOf(reader, 0f)
  val isPoint = from == to
  if (isPoint) {
    return colors.last()
  }
  return LinearGradientPaint(from, to, offsets, colors)
}

private fun radial(reader: CommandReader): Paint {
  val focus = reader.point()
  val inner = reader.number().toFloat()
  val center = reader.point()
  val radius = reader.number().toFloat().coerceAtLeast(MIN_STEP)
  val (offsets, colors) = stopsOf(reader, (inner / radius).coerceIn(0f, 1f - MIN_STEP))
  return RadialGradientPaint(center, radius, focus, offsets, colors, CycleMethod.NO_CYCLE)
}
