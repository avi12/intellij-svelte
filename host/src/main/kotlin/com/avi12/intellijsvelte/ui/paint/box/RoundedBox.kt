package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.box.Corner
import com.avi12.intellijsvelte.ui.style.box.Corners
import com.avi12.intellijsvelte.ui.style.box.ROUND_CORNER
import java.awt.Shape
import java.awt.geom.Path2D
import java.awt.geom.Rectangle2D
import java.awt.geom.RoundRectangle2D
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin

/** From this number on a corner is square, and below it on the other side of zero it is a notch. */
private const val SHARPEST = 10.0

/** How far a cubic curve's control points reach to draw a quarter of a circle. */
private const val QUARTER = 0.5522847498
private const val CURVE_STEPS = 24

/** How far one corner is cut in the pixels of the component, and along what curve. */
internal data class Cut(
  val x: Double,
  val y: Double,
  val shape: Double = ROUND_CORNER
) {
  val isSquare: Boolean
    get() = x <= 0 || y <= 0 || shape >= SHARPEST

  fun less(
    across: Double,
    down: Double
  ) = copy(x = maxOf(0.0, x - across), y = maxOf(0.0, y - down))
}

/** The cuts of the four corners, clockwise from the top left. */
internal data class Cuts(
  val topLeft: Cut,
  val topRight: Cut,
  val bottomRight: Cut,
  val bottomLeft: Cut
) {
  val all: List<Cut>
    get() = listOf(topLeft, topRight, bottomRight, bottomLeft)

  fun map(change: (Cut) -> Cut) = Cuts(change(topLeft), change(topRight), change(bottomRight), change(bottomLeft))
}

/** A rectangle with its corners cut. */
internal data class RoundedBox(
  val rectangle: Rectangle2D,
  val cuts: Cuts
) {
  val isSquare: Boolean
    get() = cuts.all.all { it.isSquare }

  val isRound: Boolean
    get() = cuts.all.all { it.isSquare || it.shape == ROUND_CORNER }

  /** The box [by] pixels further in on each side; a corner is cut by that much less. */
  fun inside(by: BySide<Double>): RoundedBox {
    val area =
      Rectangle2D.Double(
        rectangle.x + by.left,
        rectangle.y + by.top,
        maxOf(0.0, rectangle.width - by.left - by.right),
        maxOf(0.0, rectangle.height - by.top - by.bottom)
      )
    return RoundedBox(
      area,
      Cuts(
        cuts.topLeft.less(by.left, by.top),
        cuts.topRight.less(by.right, by.top),
        cuts.bottomRight.less(by.right, by.bottom),
        cuts.bottomLeft.less(by.left, by.bottom)
      )
    )
  }

  /** The box [by] pixels larger on every side, smaller when negative; a square corner stays square. */
  fun grown(by: Double): RoundedBox {
    val larger = inside(BySide.all(-by))
    val kept = larger.cuts.all.zip(cuts.all) { cut, own -> cut.takeUnless { own.isSquare } ?: Cut(0.0, 0.0) }
    return larger.copy(cuts = Cuts(kept[0], kept[1], kept[2], kept.last()))
  }

  fun moved(
    across: Double,
    down: Double
  ) = copy(
    rectangle = Rectangle2D.Double(rectangle.x + across, rectangle.y + down, rectangle.width, rectangle.height)
  )

  fun shape(): Shape {
    if (isSquare) {
      return rectangle
    }
    val first = cuts.topLeft
    val isEven = isRound && cuts.all.all { it == first }
    if (isEven) {
      val area = rectangle
      return RoundRectangle2D.Double(area.x, area.y, area.width, area.height, first.x * 2, first.y * 2)
    }
    return drawn()
  }

  private fun drawn(): Path2D {
    val left = rectangle.minX
    val top = rectangle.minY
    val right = rectangle.maxX
    val bottom = rectangle.maxY
    val path = Path2D.Double()
    path.moveTo(left, top + cuts.topLeft.y)
    // Each corner goes from the side before it to the side after it, clockwise
    CornerPath(left, top, 1.0, 1.0, isVerticalFirst = true).add(path, cuts.topLeft)
    CornerPath(right, top, -1.0, 1.0, isVerticalFirst = false).add(path, cuts.topRight)
    CornerPath(right, bottom, -1.0, -1.0, isVerticalFirst = true).add(path, cuts.bottomRight)
    CornerPath(left, bottom, 1.0, -1.0, isVerticalFirst = false).add(path, cuts.bottomLeft)
    path.closePath()
    return path
  }

  companion object {
    /** The box of an element; corners that would meet are all cut by less, as CSS says. */
    fun of(
      area: Rectangle2D,
      corners: Corners
    ): RoundedBox {
      fun cut(corner: Corner) =
        Cut(
          corner.x.of(area.width, scaled(1.0)).coerceAtLeast(0.0),
          corner.y.of(area.height, scaled(1.0)).coerceAtLeast(0.0),
          corner.shape
        )

      val cuts =
        Cuts(cut(corners.topLeft), cut(corners.topRight), cut(corners.bottomRight), cut(corners.bottomLeft))
      val room =
        listOf(
          area.width to cuts.topLeft.x + cuts.topRight.x,
          area.width to cuts.bottomLeft.x + cuts.bottomRight.x,
          area.height to cuts.topLeft.y + cuts.bottomLeft.y,
          area.height to cuts.topRight.y + cuts.bottomRight.y
        )
      val share = room.filter { (_, taken) -> taken > 0 }.minOfOrNull { (side, taken) -> side / taken } ?: 1.0
      val by = minOf(1.0, share)
      return RoundedBox(area, cuts.map { it.copy(x = it.x * by, y = it.y * by) })
    }
  }
}

/**
 * One corner of a path, at ([x], [y]) with the box to the side [across] and [down] point at. The path comes along the
 * vertical side or along the horizontal one.
 */
private class CornerPath(
  private val x: Double,
  private val y: Double,
  private val across: Double,
  private val down: Double,
  private val isVerticalFirst: Boolean
) {
  // Two shares as the horizontal and the vertical one, the first being that of the side the path comes along
  private fun along(
    cut: Cut,
    near: Double,
    far: Double
  ) = place(cut, near, far).takeIf { isVerticalFirst } ?: place(cut, far, near)

  // A place of the corner: how much of its width and its height it is from the point of the corner
  private fun place(
    cut: Cut,
    shareX: Double,
    shareY: Double
  ) = x + across * cut.x * shareX to y + down * cut.y * shareY

  private fun Path2D.lineTo(at: Pair<Double, Double>) = lineTo(at.first, at.second)

  fun add(
    path: Path2D,
    cut: Cut
  ) {
    val start = along(cut, 0.0, 1.0)
    val end = along(cut, 1.0, 0.0)
    path.lineTo(start)
    when {
      cut.isSquare -> path.lineTo(x, y)
      cut.shape <= -SHARPEST -> path.lineTo(place(cut, 1.0, 1.0))
      cut.shape == ROUND_CORNER -> round(path, cut, end)
      else -> bent(path, cut)
    }
    path.lineTo(end)
  }

  private fun round(
    path: Path2D,
    cut: Cut,
    end: Pair<Double, Double>
  ) {
    val near = 1 - QUARTER
    val first = along(cut, 0.0, near)
    val second = along(cut, near, 0.0)
    path.curveTo(first.first, first.second, second.first, second.second, end.first, end.second)
  }

  // A superellipse: |x|^n + |y|^n = 1 with n = 2^shape; below zero the same curve bends inward
  private fun bent(
    path: Path2D,
    cut: Cut
  ) {
    val power = 2 / 2.0.pow(abs(cut.shape))
    for (step in 1 until CURVE_STEPS) {
      val angle = PI / 2 * step / CURVE_STEPS
      val far = cos(angle).pow(power)
      val near = sin(angle).pow(power)
      val isInward = cut.shape < 0
      path.lineTo(along(cut, near, far).takeIf { isInward } ?: along(cut, 1 - far, 1 - near))
    }
  }
}
