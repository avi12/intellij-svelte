package com.avi12.intellijsvelte.ui.paint.picture

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.effects.BackgroundImage
import com.avi12.intellijsvelte.ui.style.effects.StopLine
import java.awt.Color
import java.awt.LinearGradientPaint
import java.awt.MultipleGradientPaint.ColorSpaceType
import java.awt.MultipleGradientPaint.CycleMethod
import java.awt.Paint
import java.awt.RadialGradientPaint
import java.awt.geom.AffineTransform
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

private const val SMALLEST = 0.01
private const val MIDDLE = 0.5

/** The Java paint of a linear or a radial gradient over a box. */
internal object GradientPaints {
  fun linear(
    gradient: BackgroundImage.Linear,
    box: Rectangle2D,
    current: Int
  ): Paint {
    val corner = gradient.corner
    // A corner's gradient line is square to the other diagonal, so it depends on the box's shape
    val isCornerMissing = corner == null
    val angle =
      if (isCornerMissing) {
        Math.toRadians(gradient.angle)
      } else {
        val (x, y) = corner
        val isDiagonal = x != 0 && y != 0
        val across = x * (box.height.takeIf { isDiagonal } ?: 1.0)
        val down = y * (box.width.takeIf { isDiagonal } ?: 1.0)
        atan2(across, -down)
      }
    val dx = sin(angle)
    val dy = -cos(angle)
    val length = maxOf(SMALLEST, abs(box.width * dx) + abs(box.height * dy))
    val written = StopLine.of(gradient.stops, length, scaled(1.0), current)
    val isOneEdge = written.span * length < SMALLEST
    val isNothingRepeated = isOneEdge && gradient.isRepeating
    if (isNothingRepeated) {
      return Color(written.colors.last(), true)
    }
    val stops = written.takeUnless { isOneEdge } ?: written.widened()

    fun along(position: Double) =
      Point2D.Double(
        box.centerX + dx * length * (position - MIDDLE),
        box.centerY + dy * length * (position - MIDDLE)
      )

    return LinearGradientPaint(
      along(stops.first),
      along(stops.first + stops.span),
      stops.fractions(),
      colorsOf(stops),
      cycle(gradient.isRepeating)
    )
  }

  fun radial(
    gradient: BackgroundImage.Radial,
    box: Rectangle2D,
    current: Int
  ): Paint {
    val centerX = gradient.center.x.of(box.width, scaled(1.0))
    val centerY = gradient.center.y.of(box.height, scaled(1.0))
    val (across, down) = radii(gradient, box, Point2D.Double(centerX, centerY))
    val stops = StopLine.of(gradient.stops, across, scaled(1.0), current)
    val reach = stops.first + stops.span
    val isReachAcrossSMALLEST = reach * across < SMALLEST
    if (isReachAcrossSMALLEST) {
      return Color(stops.colors.last(), true)
    }
    // Java's gradient starts at the center, so the line is measured from there
    val positions = listOf(0.0) + stops.positions.map { maxOf(0.0, it) }
    val fromCenter = StopLine(positions, listOf(stops.colors.first()) + stops.colors)
    val place = AffineTransform.getTranslateInstance(box.x + centerX, box.y + centerY)
    place.scale(1.0, down / across)
    val center = Point2D.Double(0.0, 0.0)
    return RadialGradientPaint(
      center,
      (reach * across).toFloat(),
      center,
      fromCenter.fractions(),
      colorsOf(fromCenter),
      cycle(gradient.isRepeating),
      ColorSpaceType.SRGB,
      place
    )
  }

  private fun radii(
    gradient: BackgroundImage.Radial,
    box: Rectangle2D,
    from: Point2D
  ): Pair<Double, Double> {
    val written = gradient.radii
    if (written.isNotEmpty()) {
      val across = written.first().of(box.width, scaled(1.0))
      val down = written.getOrNull(1)?.of(box.height, scaled(1.0)) ?: across
      return maxOf(SMALLEST, across) to maxOf(SMALLEST, down)
    }
    val extent = gradient.extent
    val pick: (Double, Double) -> Double = { a, b -> maxOf(a, b).takeIf { extent.isFarthest } ?: minOf(a, b) }
    val sideX = maxOf(SMALLEST, pick(abs(from.x), abs(box.width - from.x)))
    val sideY = maxOf(SMALLEST, pick(abs(from.y), abs(box.height - from.y)))
    if (!gradient.isCircle) {
      val toCorner = sqrt(2.0).takeIf { extent.isCorner } ?: 1.0
      return sideX * toCorner to sideY * toCorner
    }
    val radius = Point2D.distance(0.0, 0.0, sideX, sideY).takeIf { extent.isCorner } ?: pick(sideX, sideY)
    return radius to radius
  }

  /** The angle of a point around a center, as a share of a turn clockwise from [from] degrees. */
  fun turnOf(
    dx: Double,
    dy: Double,
    from: Double
  ): Double {
    val turn = (atan2(dx, -dy) - Math.toRadians(from)) / (2 * PI)
    return turn.mod(1.0)
  }

  private fun colorsOf(stops: StopLine): Array<Color> = stops.colors.map { Color(it, true) }.toTypedArray()

  private fun cycle(isRepeating: Boolean) = CycleMethod.REPEAT.takeIf { isRepeating } ?: CycleMethod.NO_CYCLE
}
