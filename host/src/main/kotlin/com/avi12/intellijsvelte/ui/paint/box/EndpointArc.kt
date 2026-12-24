package com.avi12.intellijsvelte.ui.paint.box

import java.awt.geom.AffineTransform
import java.awt.geom.Arc2D
import java.awt.geom.Path2D
import java.awt.geom.Point2D
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.sqrt

private const val FULL_TURN = 360.0

/** An arc said by where it ends, as SVG and `shape()` do, which Java draws around a center (SVG 2, appendix B.2). */
internal class EndpointArc(
  private val across: Double,
  private val down: Double,
  private val rotation: Double,
  private val isLarge: Boolean,
  private val isClockwise: Boolean
) {
  fun addTo(
    path: Path2D.Double,
    to: Point2D
  ) {
    val from = path.currentPoint ?: to
    val isLine = across == 0.0 || down == 0.0
    if (isLine) {
      path.lineTo(to.x, to.y)
      return
    }
    val isNothing = from.distance(to) == 0.0
    if (isNothing) {
      return
    }
    val turn = AffineTransform.getRotateInstance(Math.toRadians(rotation))
    val half = Point2D.Double((from.x - to.x) / 2, (from.y - to.y) / 2)
    turn.createInverse().transform(half, half)
    // Radii too small to reach both ends grow until they do
    val reach = square(half.x / across) + square(half.y / down)
    val growth = maxOf(1.0, sqrt(reach))
    val wide = abs(across) * growth
    val tall = abs(down) * growth
    val rest = square(half.x / wide) + square(half.y / tall)
    val far = sqrt(maxOf(0.0, (1 - rest) / rest))
    val side = (-far).takeIf { isLarge == isClockwise } ?: far
    val center = Point2D.Double(side * wide * half.y / tall, -side * tall * half.x / wide)
    val start = angle((half.x - center.x) / wide, (half.y - center.y) / tall)
    val end = angle((-half.x - center.x) / wide, (-half.y - center.y) / tall)
    val forward = (end - start).mod(FULL_TURN)
    val sweep = forward.takeIf { isClockwise } ?: (forward - FULL_TURN)
    val arc = Arc2D.Double(center.x - wide, center.y - tall, wide * 2, tall * 2, -start, -sweep, Arc2D.OPEN)
    val place = AffineTransform.getTranslateInstance((from.x + to.x) / 2, (from.y + to.y) / 2)
    place.concatenate(turn)
    path.append(place.createTransformedShape(arc), true)
  }

  private fun square(number: Double) = number * number

  private fun angle(
    x: Double,
    y: Double
  ) = atan2(y, x) * FULL_TURN / (2 * PI)
}
