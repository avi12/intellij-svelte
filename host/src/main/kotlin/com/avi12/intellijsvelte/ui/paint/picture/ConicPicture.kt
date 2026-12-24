package com.avi12.intellijsvelte.ui.paint.picture

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.StopLine
import com.avi12.intellijsvelte.ui.style.effects.between
import java.awt.image.BufferedImage
import kotlin.math.ceil

private const val HALF_PIXEL = 0.5

/** A conic gradient drawn pixel by pixel, as Java has no paint for it. */
internal object ConicPicture {
  /** The gradient over a box, [density] pixels of the picture to one of the box; [current] is the color of the text. */
  fun draw(
    gradient: BackgroundImage.Conic,
    width: Double,
    height: Double,
    density: Double,
    current: Int
  ): BufferedImage {
    val columns = ceil(width * density).toInt().coerceAtLeast(1)
    val rows = ceil(height * density).toInt().coerceAtLeast(1)
    val image = BufferedImage(columns, rows, BufferedImage.TYPE_INT_ARGB)
    val centerX = gradient.center.x.of(width, scaled(1.0)) * density
    val centerY = gradient.center.y.of(height, scaled(1.0)) * density
    val stops = StopLine.of(gradient.stops, 1.0, 1.0, current)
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
    val isBeforeAll = next == 0
    if (isBeforeAll) {
      return stops.colors.first()
    }
    val isPastAll = next < 0
    if (isPastAll) {
      return stops.colors.last()
    }
    val start = stops.positions[next - 1]
    val share = (position - start) / (stops.positions[next] - start)
    return between(stops.colors[next - 1], stops.colors[next], share)
  }
}
