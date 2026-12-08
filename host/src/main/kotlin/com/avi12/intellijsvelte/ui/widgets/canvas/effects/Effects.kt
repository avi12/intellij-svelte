package com.avi12.intellijsvelte.ui.widgets.canvas.effects

import com.avi12.intellijsvelte.ui.widgets.canvas.commands.CommandReader
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.colorOf
import java.awt.Color
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max

/** A shadow of CSS pixels: of the `shadow*` settings, or of `drop-shadow()` in a filter. */
internal data class Shadow(
  val color: Color,
  val sigma: Double,
  val x: Double,
  val y: Double
) {
  val isSeen: Boolean get() = color.alpha > 0 && (sigma > 0 || x != 0.0 || y != 0.0)

  /** How far past what it shadows it can paint, in pixels of [scale]. */
  fun reach(scale: Double): Int = blurReach(sigma * scale) + ceil(max(abs(x), abs(y)) * scale).toInt()
}

/** One function of the `filter` setting. */
internal sealed interface Filter {
  data class Blur(
    val sigma: Double
  ) : Filter

  data class Colors(
    val matrix: ColorMatrix
  ) : Filter

  data class DropShadow(
    val shadow: Shadow
  ) : Filter
}

/** The functions of `filter`, in the plugin's order. */
private enum class FilterKind {
  BLUR,
  BRIGHTNESS,
  CONTRAST,
  GRAYSCALE,
  HUE_ROTATE,
  INVERT,
  OPACITY,
  SATURATE,
  SEPIA,
  DROP_SHADOW
}

private const val HALF = 0.5f

private fun readFilter(reader: CommandReader): Filter {
  val kind = FilterKind.entries[reader.int()]
  val isShadow = kind == FilterKind.DROP_SHADOW
  if (isShadow) {
    val moveX = reader.number()
    val moveY = reader.number()
    val sigma = reader.number()
    return Filter.DropShadow(Shadow(colorOf(reader.number().toLong()), sigma, moveX, moveY))
  }
  val value = reader.number()
  val amount = value.toFloat()
  return when (kind) {
    FilterKind.BLUR -> Filter.Blur(value)
    FilterKind.BRIGHTNESS -> Filter.Colors(ColorMatrix.linear(amount, 0f))
    FilterKind.CONTRAST -> Filter.Colors(ColorMatrix.linear(amount, HALF - HALF * amount))
    FilterKind.GRAYSCALE -> Filter.Colors(ColorMatrix.grayscale(amount))
    FilterKind.HUE_ROTATE -> Filter.Colors(ColorMatrix.hueRotate(value))
    FilterKind.INVERT -> Filter.Colors(inverted(amount.coerceAtMost(1f)))
    FilterKind.OPACITY -> Filter.Colors(ColorMatrix.opacity(amount))
    FilterKind.SATURATE -> Filter.Colors(ColorMatrix.saturate(amount))
    FilterKind.SEPIA -> Filter.Colors(ColorMatrix.sepia(amount))
    FilterKind.DROP_SHADOW -> error("A drop shadow was read already")
  }
}

private fun inverted(amount: Float) = ColorMatrix.linear(1f - amount - amount, amount)

/** The functions of one filter command, in order. */
internal fun readFilters(reader: CommandReader): List<Filter> = List(reader.int()) { readFilter(reader) }

/** The settings of one shadow command. */
internal fun readShadow(reader: CommandReader): Shadow {
  val color = colorOf(reader.number().toLong())
  // The web's shadowBlur is twice the deviation
  val sigma = reader.number() / 2
  return Shadow(color, sigma, reader.number(), reader.number())
}

/** How far past a drawing its filters can paint, in pixels of [scale]. */
internal fun List<Filter>.reach(scale: Double): Int =
  sumOf { filter ->
    when (filter) {
      is Filter.Blur -> blurReach(filter.sigma * scale)
      is Filter.DropShadow -> filter.shadow.reach(scale)
      is Filter.Colors -> 0
    }
  }
