package com.avi12.intellijsvelte.ui.widgets.canvas

import java.awt.Shape
import java.awt.geom.AffineTransform
import java.awt.geom.Arc2D
import java.awt.geom.Path2D
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D
import java.awt.geom.RoundRectangle2D

/**
 * The current path, kept in the canvas's own coordinates: each part goes through the transform of the moment it
 * was added, as on the web.
 */
internal class PathBuilder {
  val path = Path2D.Double()

  fun begin() = path.reset()

  fun close() {
    val hasPoint = path.currentPoint != null
    if (hasPoint) {
      path.closePath()
    }
  }

  fun moveTo(
    transform: AffineTransform,
    to: Point2D
  ) {
    val point = transform.transform(to, null)
    path.moveTo(point.x, point.y)
  }

  fun lineTo(
    transform: AffineTransform,
    to: Point2D
  ) {
    val isEmpty = path.currentPoint == null
    if (isEmpty) {
      moveTo(transform, to)
      return
    }
    val point = transform.transform(to, null)
    path.lineTo(point.x, point.y)
  }

  /** A quadratic or cubic curve: [points] holds its control points and, last, its end. */
  fun curveTo(
    transform: AffineTransform,
    points: List<Point2D>
  ) {
    val isEmpty = path.currentPoint == null
    if (isEmpty) {
      moveTo(transform, points.first())
    }
    val to = points.map { transform.transform(it, null) }
    val (first, second) = to
    val end = to.last()
    val isCubic = to.last() !== second
    if (isCubic) {
      path.curveTo(first.x, first.y, second.x, second.y, end.x, end.y)
    } else {
      path.quadTo(first.x, first.y, end.x, end.y)
    }
  }

  fun add(
    transform: AffineTransform,
    shape: Shape,
    isJoined: Boolean = false
  ) = path.append(shape.getPathIterator(transform), isJoined)

  fun roundRect(
    transform: AffineTransform,
    box: Rectangle2D.Double,
    radius: Double
  ) = add(
    transform,
    RoundRectangle2D.Double(box.x, box.y, box.width, box.height, radius + radius, radius + radius)
  )

  fun ellipse(
    transform: AffineTransform,
    arc: EllipseArc
  ) {
    // Java measures degrees the other way round
    val shape =
      Arc2D.Double(
        -arc.radiusX,
        -arc.radiusY,
        arc.radiusX + arc.radiusX,
        arc.radiusY + arc.radiusY,
        -Math.toDegrees(arc.start),
        -Math.toDegrees(arc.sweep),
        Arc2D.OPEN
      )
    val placed = AffineTransform(transform)
    placed.translate(arc.center.x, arc.center.y)
    placed.rotate(arc.rotation)
    add(placed, shape, path.currentPoint != null)
  }
}
