package com.avi12.intellijsvelte.ui.paint.space

import com.avi12.intellijsvelte.ui.paint.box.densityOf
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.paint.effects.ElementPaint
import com.avi12.intellijsvelte.ui.paint.effects.ElementPainter
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.style.effects.Effects
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.Shape
import java.awt.geom.Rectangle2D
import javax.swing.JComponent

private val NO_PAINT = ElementPaint(Effects())

/**
 * Paints an element where its transform puts it. A transform changes only what is painted: the layout and the mouse
 * keep the element where it is.
 */
internal class PlanePainter(
  private val container: JComponent,
  private val child: JComponent,
  private val paint: ElementPaint
) {
  val painter = ElementPainter(child, paint)
  private val transform = paint.effects.transform.along(container, child)

  // One picture of an element is flat, so what is in it cannot stand out of it
  private val isPreserved = transform.isPreserved && !paint.isFlattened && EffectsPainter.hasEffects(child)
  private val matrix: Matrix4 by lazy {
    val own = ElementSpace.of(transform, painter.frame.area(transform.area))
    eyeOf(container)?.let { it * own } ?: own
  }

  /** Where what is in [area] is seen, null when none of it is. */
  fun boundsOf(area: Rectangle2D): Rectangle2D? {
    if (transform.isNone) {
      return area
    }
    return matrix.flat()?.createTransformedShape(area)?.bounds2D ?: Projection(matrix).boundsOf(area)
  }

  /** An outline where the transform puts it; in perspective, the box around it. */
  fun outlineOf(outline: Shape): Shape {
    if (transform.isNone) {
      return outline
    }
    return matrix.flat()?.createTransformedShape(outline)
      ?: Projection(matrix).boundsOf(outline.bounds2D)
      ?: Rectangle2D.Double()
  }

  fun paint(g: Graphics2D) {
    if (isPreserved) {
      scene(g)
      return
    }
    if (transform.isNone) {
      painter.paint(g)
      return
    }
    placed(g, matrix)
  }

  private fun placed(
    g: Graphics2D,
    matrix: Matrix4
  ) {
    val isUnseen = transform.isBackHidden && matrix.isTurnedAway
    if (isUnseen) {
      return
    }
    val flat = matrix.flat()
    val isInPerspective = flat == null
    val pen = g.create() as Graphics2D
    try {
      if (isInPerspective) {
        inPerspective(pen, matrix)
      } else {
        pen.transform(flat)
        // A component draws its edges without smoothing them, which shows once they are at an angle
        pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
        alone(pen)
      }
    } finally {
      pen.dispose()
    }
  }

  private fun inPerspective(
    g: Graphics2D,
    matrix: Matrix4
  ) {
    val projection = Projection(matrix)
    val seen = projection.boundsOf(painter.area) ?: return
    val part = g.clipBounds?.let { seen.createIntersection(it) } ?: seen
    if (part.isEmpty) {
      return
    }
    val picture = AlphaLayer(painter.area, densityOf(g))
    picture.fill(::alone)
    val target = AlphaLayer(part, picture.density)
    projection.draw(picture, target)
    target.draw(g)
  }

  // Without what is in it, when that has planes of its own
  private fun alone(g: Graphics2D) {
    if (isPreserved) {
      g.setRenderingHint(Alone, true)
    }
    painter.paint(g)
  }

  // What is inside turns in one space with the element: each child is a plane of its own, the nearest painted last
  private fun scene(g: Graphics2D) = planesOf(Matrix4.NONE).sortedBy { it.depth }.forEach { it.paint(g) }

  private class Plane(
    private val owner: PlanePainter,
    private val matrix: Matrix4
  ) {
    val depth: Double
      get() =
        owner.painter.frame.rectangle
          .let { matrix.depthOf(it.centerX, it.centerY) }

    fun paint(g: Graphics2D) = owner.placed(g, matrix)
  }

  private fun planesOf(around: Matrix4): List<Plane> {
    val whole = around * matrix
    val own = listOf(Plane(this, whole))
    if (!isPreserved) {
      return own
    }
    val inside = whole * Matrix4.translation(child.x.toDouble(), child.y.toDouble())
    return own +
      EffectsPainter.shownIn(child).asReversed().flatMap { inner ->
        PlanePainter(child, inner, EffectsPainter.paintOf(inner) ?: NO_PAINT).planesOf(inside)
      }
  }

  /** Set on a pen that paints a component without what is in it. */
  object Alone : RenderingHints.Key(0) {
    override fun isCompatibleValue(value: Any?): Boolean = value is Boolean
  }

  private companion object {
    fun eyeOf(container: JComponent): Matrix4? {
      val eye = EffectsPainter.paintOf(container)?.effects?.eye ?: return null
      return ElementSpace.of(eye, Rectangle2D.Double(0.0, 0.0, container.width.toDouble(), container.height.toDouble()))
    }
  }
}
