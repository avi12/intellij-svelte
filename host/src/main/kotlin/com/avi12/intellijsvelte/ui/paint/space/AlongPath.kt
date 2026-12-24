package com.avi12.intellijsvelte.ui.paint.space

import com.avi12.intellijsvelte.ui.paint.box.BoxFrame
import com.avi12.intellijsvelte.ui.paint.box.Cut
import com.avi12.intellijsvelte.ui.paint.box.EndpointArc
import com.avi12.intellijsvelte.ui.paint.box.RoundedBox
import com.avi12.intellijsvelte.ui.paint.box.ShapeOutlines
import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.paint.effects.ElementPaint
import com.avi12.intellijsvelte.ui.style.effects.Effects
import com.avi12.intellijsvelte.ui.style.effects.Point
import com.avi12.intellijsvelte.ui.style.effects.Transform
import com.avi12.intellijsvelte.ui.style.effects.TransformStep
import com.avi12.intellijsvelte.ui.style.length.LengthBasis
import com.avi12.intellijsvelte.ui.style.motion.path.MotionPath
import com.avi12.intellijsvelte.ui.style.motion.path.PathWalk
import com.avi12.intellijsvelte.ui.style.motion.path.RayLength
import com.avi12.intellijsvelte.ui.style.motion.path.Way
import com.avi12.intellijsvelte.ui.style.motion.path.WayPlace
import com.avi12.intellijsvelte.ui.style.motion.path.WayStart
import java.awt.geom.AffineTransform
import java.awt.geom.Path2D
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D
import javax.swing.JComponent
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

private const val MATRIX_NUMBERS = 6
private const val QUARTER_TURN = 90.0
private val NO_PAINT = ElementPaint(Effects())

/** This with the `offset-path` in it, when it has one, as the matrix that puts [child] on its way in [container]. */
internal fun Transform.along(
  container: JComponent,
  child: JComponent
): Transform {
  val path = steps.firstNotNullOfOrNull { (it as? TransformStep.Along)?.path } ?: return this
  val paint = EffectsPainter.paintOf(container) ?: NO_PAINT
  val whole = Rectangle2D.Double(0.0, 0.0, container.width.toDouble(), container.height.toDouble())
  val room = BoxFrame(whole, paint.effects.box, container.insets, paint.margin).area(path.area)
  val edge = RoundedBox.of(room, paint.effects.box.corners)
  val step = AlongPath(path, edge, child.bounds.bounds2D, origin).step()
  return copy(
    steps =
      steps.mapNotNull {
        if (it is TransformStep.Along) {
          step
        } else {
          it
        }
      }
  )
}

/** Where an element whose box is [box] is on a way in [edge], both in the pixels of the panel that holds it. */
internal class AlongPath(
  private val path: MotionPath,
  private val edge: RoundedBox,
  private val box: Rectangle2D,
  origin: Point
) {
  private val room = edge.rectangle
  private val origin = placeOf(origin, box)
  private val anchor = path.anchor?.let { placeOf(it, box) } ?: this.origin

  /** The step that takes the element there, or null when the way is no way. */
  fun step(): TransformStep.Matrix? {
    val place = place() ?: return null
    val degrees = path.turn.degrees + (place.degrees.takeIf { path.turn.isAlong } ?: 0.0)
    // Steps are taken around the origin, so the place is measured from there
    val matrix = AffineTransform.getTranslateInstance(place.x - origin.x, place.y - origin.y)
    matrix.rotate(Math.toRadians(degrees))
    matrix.translate(origin.x - anchor.x, origin.y - anchor.y)
    val numbers = DoubleArray(MATRIX_NUMBERS).also(matrix::getMatrix).toList()
    val (turn, move) = numbers.take(MATRIX_NUMBERS - 2) to numbers.takeLast(2)
    return TransformStep.Matrix(turn + move.map { it / scaled(1.0) })
  }

  private fun place(): WayPlace? =
    when (val way = path.way) {
      is Way.Ray -> {
        onRay(way)
      }

      is Way.Outline -> {
        val walk = PathWalk(way.shape?.let { ShapeOutlines(room).of(it) } ?: around(edge))
        walk.at(distanceOn(walk.length))
      }
    }

  // The edge of a box as a way: from the left end of its top, clockwise, round corners as quarters of an ellipse
  private fun around(edge: RoundedBox): Path2D {
    val cuts = edge.cuts
    val way = Path2D.Double()
    way.moveTo(room.minX + cuts.topLeft.x, room.minY)
    way.lineTo(room.maxX - cuts.topRight.x, room.minY)
    arc(way, cuts.topRight, room.maxX, room.minY + cuts.topRight.y)
    way.lineTo(room.maxX, room.maxY - cuts.bottomRight.y)
    arc(way, cuts.bottomRight, room.maxX - cuts.bottomRight.x, room.maxY)
    way.lineTo(room.minX + cuts.bottomLeft.x, room.maxY)
    arc(way, cuts.bottomLeft, room.minX, room.maxY - cuts.bottomLeft.y)
    way.lineTo(room.minX, room.minY + cuts.topLeft.y)
    arc(way, cuts.topLeft, room.minX + cuts.topLeft.x, room.minY)
    way.closePath()
    return way
  }

  private fun arc(
    way: Path2D.Double,
    cut: Cut,
    x: Double,
    y: Double
  ) {
    if (!cut.isSquare) {
      EndpointArc(cut.x, cut.y, 0.0, isLarge = false, isClockwise = true).addTo(way, Point2D.Double(x, y))
    }
  }

  private fun distanceOn(length: Double): Double =
    path.distance.on(LengthBasis(whole = length, pixel = scaled(1.0))) ?: 0.0

  private fun onRay(ray: Way.Ray): WayPlace {
    val from = ray.from?.let { placeOf(it, room) } ?: startOf(path.start)
    val radians = Math.toRadians(ray.degrees)
    val (across, down) = sin(radians) to -cos(radians)
    // `contain` keeps the element inside: the length gives way by half of its longer side
    val half = (maxOf(box.width, box.height) / 2).takeIf { ray.isContained } ?: 0.0
    val length = (lengthOf(ray.length, from, across, down) - half).coerceAtLeast(0.0)
    val distance = distanceOn(length)
    return WayPlace(from.x + across * distance, from.y + down * distance, ray.degrees - QUARTER_TURN)
  }

  private fun startOf(start: WayStart): Point2D.Double =
    when (start) {
      WayStart.Middle -> Point2D.Double(room.centerX, room.centerY)
      WayStart.Element -> anchor
      is WayStart.At -> placeOf(start.point, room)
    }

  private fun lengthOf(
    length: RayLength,
    from: Point2D.Double,
    across: Double,
    down: Double
  ): Double {
    val sides = listOf(from.x - room.minX, room.maxX - from.x, from.y - room.minY, room.maxY - from.y).map(::abs)
    val corners =
      listOf(room.minX, room.maxX).flatMap { x ->
        listOf(room.minY, room.maxY).map { y -> hypot(x - from.x, y - from.y) }
      }
    return when (length) {
      RayLength.CLOSEST_SIDE -> sides.min()
      RayLength.FARTHEST_SIDE -> sides.max()
      RayLength.CLOSEST_CORNER -> corners.min()
      RayLength.FARTHEST_CORNER -> corners.max()
      RayLength.SIDES -> minOf(reach(from.x, across, room.minX, room.maxX), reach(from.y, down, room.minY, room.maxY))
    }
  }

  // How far it is from [from] in a direction to the side of the box on that axis
  private fun reach(
    from: Double,
    direction: Double,
    start: Double,
    end: Double
  ): Double {
    val isAlongside = abs(direction) < Math.ulp(1f)
    val side = end.takeIf { direction > 0 } ?: start
    return ((side - from) / direction).coerceAtLeast(0.0).takeUnless { isAlongside } ?: Double.MAX_VALUE
  }

  private fun placeOf(
    point: Point,
    area: Rectangle2D
  ) = Point2D.Double(
    area.x + point.x.of(area.width, scaled(1.0)),
    area.y + point.y.of(area.height, scaled(1.0))
  )
}
