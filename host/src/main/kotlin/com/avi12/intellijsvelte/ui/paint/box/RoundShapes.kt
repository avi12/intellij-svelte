package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.BasicShape
import com.avi12.intellijsvelte.ui.style.box.Reach
import com.avi12.intellijsvelte.ui.style.effects.RadialExtent
import java.awt.Shape
import java.awt.geom.Ellipse2D
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.sqrt

/** `circle()` and `ellipse()` around a point of a box. */
internal class RoundShapes(
  private val box: Rectangle2D,
  private val center: Point2D
) {
  fun circle(shape: BasicShape.Circle): Shape {
    val reach = shape.radius
    val radius =
      when (reach) {
        is Reach.Length -> reach.length.of(hypot(box.width, box.height) / sqrt(2.0), scaled(1.0))
        is Reach.To -> round(reach.extent)
      }
    return Ellipse2D.Double(center.x - radius, center.y - radius, radius * 2, radius * 2)
  }

  private fun round(extent: RadialExtent): Double {
    val across = sides(center.x, box.minX, box.maxX, extent)
    val down = sides(center.y, box.minY, box.maxY, extent)
    if (extent.isCorner) {
      return hypot(across, down)
    }
    return maxOf(across, down).takeIf { extent.isFarthest } ?: minOf(across, down)
  }

  private fun sides(
    at: Double,
    start: Double,
    end: Double,
    extent: RadialExtent
  ): Double {
    val near = abs(at - start)
    val far = abs(end - at)
    return maxOf(near, far).takeIf { extent.isFarthest } ?: minOf(near, far)
  }

  fun ellipse(shape: BasicShape.Ellipse): Shape {
    fun radius(
      reach: Reach,
      whole: Double,
      side: (RadialExtent) -> Double
    ): Double =
      when (reach) {
        is Reach.Length -> reach.length.of(whole, scaled(1.0))
        is Reach.To -> side(reach.extent) * (sqrt(2.0).takeIf { reach.extent.isCorner } ?: 1.0)
      }

    val across = radius(shape.across, box.width) { sides(center.x, box.minX, box.maxX, it) }
    val down = radius(shape.down, box.height) { sides(center.y, box.minY, box.maxY, it) }
    return Ellipse2D.Double(center.x - across, center.y - down, across * 2, down * 2)
  }
}
