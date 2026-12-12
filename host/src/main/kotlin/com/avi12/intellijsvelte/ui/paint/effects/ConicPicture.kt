package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.StopLine
import java.awt.image.BufferedImage
import kotlin.math.ceil
import kotlin.math.roundToInt

private const val CHANNEL = 255
private const val HALF_PIXEL = 0.5
private val SHIFTS = listOf(24, 16, 8, 0)

/** A conic gradient drawn pixel by pixel, as Java has no paint for it. */
internal object ConicPicture {
  fun draw(
    gradient: BackgroundImage.Conic,
    width: Double,
    height: Double
  ): BufferedImage {
    val columns = ceil(width).toInt().coerceAtLeast(1)
    val rows = ceil(height).toInt().coerceAtLeast(1)
    val image = BufferedImage(columns, rows, BufferedImage.TYPE_INT_ARGB)
    val centerX = gradient.center.x.of(width, scaled(1.0))
    val centerY = gradient.center.y.of(height, scaled(1.0))
    val stops = StopLine.of(gradient.stops, 1.0, 1.0)
    val pixels =
      IntArray(columns * rows) {
        val dx = it % columns + HALF_PIXEL - centerX
        val dy = it / columns + HALF_PIXEL - centerY
        val turn = GradientPaints.turnOf(dx, dy, gradient.from)
        val isCycled = gradient.isRepeating && stops.span > 0
        val at = (stops.first + (turn - stops.first).mod(stops.span)).takeIf { isCycled } ?: turn
        colorAt(stops, at)
      }
    image.setRGB(0, 0, columns, rows, pixels, 0, columns)
    return image
  }

  fun colorAt(
    stops: StopLine,
    position: Double
  ): Int {
    val next = stops.positions.indexOfFirst { it > position }
    val isNext2 = next == 0
    if (isNext2) {
      return stops.colors.first()
    }
    val isNext = next < 0
    if (isNext) {
      return stops.colors.last()
    }
    val start = stops.positions[next - 1]
    val share = (position - start) / (stops.positions[next] - start)
    val from = stops.colors[next - 1]
    val to = stops.colors[next]
    return SHIFTS.fold(0) { color, shift ->
      val low = from ushr shift and CHANNEL
      val high = to ushr shift and CHANNEL
      color or ((low + (high - low) * share).roundToInt() shl shift)
    }
  }
}
