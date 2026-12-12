package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.style.effects.Outline
import com.avi12.intellijsvelte.ui.style.effects.OutlineStyle
import com.avi12.intellijsvelte.ui.style.effects.Shadow
import com.intellij.util.ui.JBUI
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.Shape
import java.awt.geom.Area
import java.awt.geom.Rectangle2D
import java.awt.geom.RoundRectangle2D
import kotlin.math.abs

private const val DASH_LENGTHS = 3f
private const val MITER_LIMIT = 10f

internal fun scaled(pixels: Double): Double = JBUI.scale(pixels.toFloat()).toDouble()

/** A box with rounded corners, [grow] pixels larger on every side (smaller when negative). */
private fun rounded(
  box: Rectangle2D,
  radius: Double,
  grow: Double
): RoundRectangle2D.Double {
  val arc = (radius + grow).takeIf { radius > 0 }?.coerceAtLeast(0.0)?.times(2) ?: 0.0
  return RoundRectangle2D.Double(
    box.x - grow,
    box.y - grow,
    maxOf(0.0, box.width + grow * 2),
    maxOf(0.0, box.height + grow * 2),
    arc,
    arc
  )
}

private fun grown(
  area: Rectangle2D,
  by: Double
): Rectangle2D = Rectangle2D.Double(area.x - by, area.y - by, area.width + by * 2, area.height + by * 2)

/** The shadows and the outline of a box, in the pixels of the component that holds it. */
internal object Decorations {
  /** How far beyond its box a shadow or an outline reaches. */
  fun reach(
    shadows: List<Shadow>,
    outline: Outline?
  ): Int {
    val ofShadows = shadows.maxOfOrNull { maxOf(abs(it.x), abs(it.y)) + it.blur + it.spread }
    val ofOutline = outline?.let { it.width + it.offset }
    return scaled(maxOf(0.0, ofShadows ?: 0.0, ofOutline ?: 0.0)).toInt() + 1
  }

  /** A shadow around the box, which shows only outside it. */
  fun outerShadow(
    g: Graphics2D,
    box: Rectangle,
    radius: Double,
    shadow: Shadow,
    color: Color
  ) {
    val blur = scaled(shadow.blur)
    val cast = rounded(box, radius, scaled(shadow.spread))
    cast.x += scaled(shadow.x)
    cast.y += scaled(shadow.y)
    val area = grown(cast.bounds2D, blur + 1)
    val layer = AlphaLayer(area, g.transform.scaleX.coerceAtLeast(1.0))
    filled(layer, cast)
    layer.tint(color, blur)
    val outside = Area(area).apply { subtract(Area(rounded(box, radius, 0.0))) }
    clipped(g, outside) { layer.draw(it) }
  }

  /** A shadow inside the box, cast by its edges. */
  fun innerShadow(
    g: Graphics2D,
    box: Rectangle,
    radius: Double,
    shadow: Shadow,
    color: Color
  ) {
    val blur = scaled(shadow.blur)
    val hole = rounded(box, radius, -scaled(shadow.spread))
    hole.x += scaled(shadow.x)
    hole.y += scaled(shadow.y)
    val area = grown(box, blur + scaled(maxOf(abs(shadow.x), abs(shadow.y))) + 1)
    val layer = AlphaLayer(area, g.transform.scaleX.coerceAtLeast(1.0))
    filled(layer, Area(area).apply { subtract(Area(hole)) })
    layer.tint(color, blur)
    clipped(g, rounded(box, radius, 0.0)) { layer.draw(it) }
  }

  fun outline(
    g: Graphics2D,
    box: Rectangle,
    radius: Double,
    outline: Outline,
    color: Color
  ) {
    val width = scaled(outline.width).toFloat()
    val dash =
      when (outline.style) {
        OutlineStyle.DASHED -> floatArrayOf(width * DASH_LENGTHS)
        OutlineStyle.DOTTED -> floatArrayOf(width)
        OutlineStyle.SOLID, OutlineStyle.NONE -> null
      }
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = color
      pen.stroke = BasicStroke(width, BasicStroke.CAP_BUTT, BasicStroke.JOIN_MITER, MITER_LIMIT, dash, 0f)
      pen.draw(rounded(box, radius, scaled(outline.offset) + width / 2))
    } finally {
      pen.dispose()
    }
  }

  private fun filled(
    layer: AlphaLayer,
    shape: Shape
  ) {
    val pen = layer.pen()
    try {
      pen.color = Color.BLACK
      pen.fill(shape)
    } finally {
      pen.dispose()
    }
  }

  private fun clipped(
    g: Graphics2D,
    shape: Shape,
    draw: (Graphics2D) -> Unit
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.clip(shape)
      draw(pen)
    } finally {
      pen.dispose()
    }
  }
}
