package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.box.BoxPaint
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.box.ShapeInBox
import java.awt.BasicStroke
import java.awt.Insets
import java.awt.Shape
import java.awt.geom.Area
import java.awt.geom.Path2D
import java.awt.geom.Rectangle2D

private const val HALF = 0.5

/**
 * The boxes of an element where it is painted: those of its border, its padding and its content, each with the corners
 * the style gives it. [insets] is all the component keeps between its edge and its content.
 */
internal class BoxFrame(
  val rectangle: Rectangle2D,
  private val paint: BoxPaint,
  private val insets: Insets,
  /** What the element leaves around itself. */
  private val margin: BySide<Double> = BySide.all(0.0)
) {
  val box: RoundedBox by lazy { RoundedBox.of(rectangle, paint.corners) }
  val widths: BySide<Double> by lazy { widthsOf(paint.borders) }

  /** Whether the border follows a shape of its own. */
  val isShaped: Boolean
    get() = paint.borderShapes.isNotEmpty()

  /** The rectangle of a box, without its corners. */
  fun area(area: BoxArea): Rectangle2D = rounded(area).rectangle

  private fun rounded(area: BoxArea): RoundedBox =
    when (area) {
      BoxArea.PADDING -> {
        box.inside(widths)
      }

      BoxArea.HALF_BORDER -> {
        box.inside(widths.map { it * HALF })
      }

      BoxArea.CONTENT -> {
        val rest =
          BySide(insets.top, insets.right, insets.bottom, insets.left).map { it.toDouble() }
        box.inside(rest)
      }

      BoxArea.MARGIN -> {
        box.inside(margin.map { -it })
      }

      BoxArea.BORDER, BoxArea.TEXT, BoxArea.BORDER_LINE, BoxArea.NONE -> {
        box
      }
    }

  /** The outline of a box, along its corners or along the `border-shape`. */
  fun outline(area: BoxArea): Shape {
    val shapes = paint.borderShapes
    if (shapes.isNotEmpty()) {
      return along(shapes, area)
    }
    return when (area) {
      BoxArea.PADDING -> BorderRing.insideOf(box, widths)
      BoxArea.BORDER_LINE -> BorderRing.between(box, widths, 0.0, 1.0)
      else -> rounded(area).shape()
    }
  }

  /** The outline of the border's edge [by] pixels further out. */
  fun grown(by: Double): Shape {
    if (paint.borderShapes.isEmpty()) {
      return box.grown(by).shape()
    }
    val edge = Area(outline(BoxArea.BORDER))
    by.takeIf { it > 0 }?.let { edge.add(Area(lineAlong(edge, it * 2))) }
    return edge
  }

  /** The inner edge of the border [by] pixels further in. */
  fun shrunk(by: Double): Shape {
    if (paint.borderShapes.isEmpty()) {
      return box.inside(widths).grown(-by).shape()
    }
    val edge = Area(outline(BoxArea.PADDING))
    by.takeIf { it > 0 }?.let { edge.subtract(Area(lineAlong(edge, it * 2))) }
    return edge
  }

  // The border fills the space between two shapes, or is a line as wide as itself along one
  private fun along(
    shapes: List<ShapeInBox>,
    area: BoxArea
  ): Shape {
    val line = ShapeLine(outlineOf(shapes.first()), shapes.getOrNull(1)?.let(::outlineOf), widths.top)
    return when (area) {
      BoxArea.PADDING, BoxArea.CONTENT -> line.inside
      BoxArea.BORDER_LINE -> line.line
      else -> line.outside
    }
  }

  /** The outline of a shape in its box, or of the box when there is no shape. */
  fun outlineOf(shape: ShapeInBox): Shape {
    val drawn = shape.shape ?: return rounded(shape.area).shape()
    return ShapeOutlines(area(shape.area)).of(drawn)
  }
}

private fun lineAlong(
  shape: Shape,
  width: Double
): Shape = BasicStroke(width.toFloat(), BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER).createStrokedShape(shape)

/** A border along a shape rather than along the edges of a box. */
internal class ShapeLine(
  private val first: Shape,
  private val second: Shape?,
  private val width: Double
) {
  private val stroked by lazy { Area(first.takeIf { width > 0 }?.let { lineAlong(it, width) } ?: Path2D.Double()) }

  val line: Shape
    get() = second?.let { inner -> Area(first).apply { subtract(Area(inner)) } } ?: stroked

  /** All the border reaches to. */
  val outside: Shape
    get() = first.takeIf { second != null } ?: Area(first).apply { add(stroked) }

  val inside: Shape
    get() = second ?: Area(first).apply { subtract(stroked) }
}
