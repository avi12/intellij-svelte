package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.BasicShape
import com.avi12.intellijsvelte.ui.style.box.PathCommand
import com.avi12.intellijsvelte.ui.style.effects.Point
import java.awt.Shape
import java.awt.geom.Path2D
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D

private const val HALF = 0.5

/** The outline of a CSS shape in a box, in the pixels the box is in. */
internal class ShapeOutlines(
  private val box: Rectangle2D
) {
  fun of(shape: BasicShape): Shape =
    when (shape) {
      is BasicShape.Inset -> inset(shape)
      is BasicShape.Circle -> RoundShapes(box, at(shape.center)).circle(shape)
      is BasicShape.Ellipse -> RoundShapes(box, at(shape.center)).ellipse(shape)
      is BasicShape.Polygon -> polygon(shape)
      is BasicShape.Path -> path(shape)
    }

  private fun at(point: Point) =
    Point2D.Double(
      box.x + point.x.of(box.width, scaled(1.0)),
      box.y + point.y.of(box.height, scaled(1.0))
    )

  // Sides that would cross leave nothing between them
  private fun inset(shape: BasicShape.Inset): Shape {
    val left = shape.left.of(box.width, scaled(1.0))
    val top = shape.top.of(box.height, scaled(1.0))
    val width = box.width - left - shape.right.of(box.width, scaled(1.0))
    val height = box.height - top - shape.bottom.of(box.height, scaled(1.0))
    val area = Rectangle2D.Double(box.x + left, box.y + top, maxOf(0.0, width), maxOf(0.0, height))
    return RoundedBox.of(area, shape.corners).shape()
  }

  private fun windingOf(isEvenOdd: Boolean) = Path2D.WIND_EVEN_ODD.takeIf { isEvenOdd } ?: Path2D.WIND_NON_ZERO

  private fun polygon(shape: BasicShape.Polygon): Shape {
    val points = shape.points.map(::at)
    val path = Path2D.Double(windingOf(shape.isEvenOdd))
    val round = scaled(shape.round)
    points.forEachIndexed { index, point ->
      val before = points[(index + points.size - 1) % points.size]
      val after = points[(index + 1) % points.size]
      val start = towards(point, before, round)
      val end = towards(point, after, round)
      val isFirst = index == 0
      if (isFirst) {
        path.moveTo(start.x, start.y)
      } else {
        path.lineTo(start.x, start.y)
      }
      path.quadTo(point.x, point.y, end.x, end.y)
    }
    if (points.isNotEmpty()) {
      path.closePath()
    }
    return path
  }

  // A rounded corner takes at most half of each side it is on
  private fun towards(
    from: Point2D.Double,
    to: Point2D.Double,
    by: Double
  ): Point2D.Double {
    val length = from.distance(to)
    val isPoint = length == 0.0 || by <= 0
    if (isPoint) {
      return from
    }
    val share = minOf(HALF, by / length)
    return Point2D.Double(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * share)
  }

  private fun path(shape: BasicShape.Path): Shape {
    val path = Path2D.Double(windingOf(shape.isEvenOdd))
    for (command in shape.commands) {
      draw(path, command)
    }
    return path
  }

  private fun draw(
    path: Path2D.Double,
    command: PathCommand
  ) {
    when (command) {
      is PathCommand.Move -> {
        at(command.to).let { path.moveTo(it.x, it.y) }
      }

      is PathCommand.Line -> {
        at(command.to).let { path.lineTo(it.x, it.y) }
      }

      is PathCommand.Curve -> {
        curve(path, command)
      }

      is PathCommand.Arc -> {
        val across = command.radii.x.of(box.width, scaled(1.0))
        val down = command.radii.y.of(box.height, scaled(1.0))
        val arc = EndpointArc(across, down, command.rotation, command.isLarge, command.isClockwise)
        arc.addTo(path, at(command.to))
      }

      is PathCommand.Close -> {
        path.closePath()
      }
    }
  }

  private fun curve(
    path: Path2D.Double,
    command: PathCommand.Curve
  ) {
    val to = at(command.to)
    val controls = command.controls.map(::at)
    val first = controls.firstOrNull() ?: return path.lineTo(to.x, to.y)
    val second = controls.getOrNull(1) ?: return path.quadTo(first.x, first.y, to.x, to.y)
    path.curveTo(first.x, first.y, second.x, second.y, to.x, to.y)
  }
}
