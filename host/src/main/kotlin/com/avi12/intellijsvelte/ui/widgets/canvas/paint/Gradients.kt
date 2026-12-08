package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import java.awt.Color
import java.awt.LinearGradientPaint
import java.awt.MultipleGradientPaint.CycleMethod
import java.awt.Paint
import java.awt.RadialGradientPaint

private const val MIN_STEP = 0.00001f

private enum class GradientKind { LINEAR, RADIAL, CONIC }

private fun readStops(reader: CommandReader): List<Pair<Float, Color>> =
  List(reader.int()) { reader.number().toFloat() to colorOf(reader.number().toLong()) }

/** Java wants offsets that grow strictly and at least two of them. */
private fun stopsOf(
  reader: CommandReader,
  start: Float
): Pair<FloatArray, Array<Color>> {
  val stops = readStops(reader).ifEmpty { listOf(0f to Color(0, true)) }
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
    GradientKind.CONIC -> conic(reader)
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

private fun conic(reader: CommandReader): Paint {
  val angle = reader.number()
  val center = reader.point()
  return ConicPaint(center, angle, ColorRamp(readStops(reader)))
}
