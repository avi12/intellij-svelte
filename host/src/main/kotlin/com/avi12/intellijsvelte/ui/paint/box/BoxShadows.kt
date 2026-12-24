package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.paint.layer.cut
import com.avi12.intellijsvelte.ui.paint.layer.cutOut
import com.avi12.intellijsvelte.ui.paint.layer.layerOn
import com.avi12.intellijsvelte.ui.paint.layer.tint
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.effects.Outline
import com.avi12.intellijsvelte.ui.style.effects.Shadow
import java.awt.Color
import java.awt.Graphics2D
import java.awt.Shape
import java.awt.geom.AffineTransform
import java.awt.geom.Area
import java.awt.geom.Rectangle2D
import kotlin.math.abs

private fun grown(
  area: Rectangle2D,
  by: Double
): Rectangle2D = Rectangle2D.Double(area.x - by, area.y - by, area.width + by * 2, area.height + by * 2)

/** The shadows of a box, in the pixels of the component that holds it. */
internal object BoxShadows {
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
  fun outer(
    g: Graphics2D,
    frame: BoxFrame,
    shadow: Shadow,
    color: Color
  ) {
    val blur = scaled(shadow.blur)
    val place = AffineTransform.getTranslateInstance(scaled(shadow.x), scaled(shadow.y))
    val cast = place.createTransformedShape(frame.grown(scaled(shadow.spread)))
    val area = grown(cast.bounds2D, blur + 1)
    val layer = soft(g, area, cast, color, blur)
    layer.cutOut(frame.outline(BoxArea.BORDER))
    layer.draw(g)
  }

  /** A shadow inside the border, cast by its edges. */
  fun inner(
    g: Graphics2D,
    frame: BoxFrame,
    shadow: Shadow,
    color: Color
  ) {
    val blur = scaled(shadow.blur)
    val edge = frame.outline(BoxArea.PADDING)
    val place = AffineTransform.getTranslateInstance(scaled(shadow.x), scaled(shadow.y))
    val hole = place.createTransformedShape(frame.shrunk(scaled(shadow.spread)))
    val area = grown(edge.bounds2D, blur + scaled(maxOf(abs(shadow.x), abs(shadow.y))) + 1)
    val layer = soft(g, area, Area(area).apply { subtract(Area(hole)) }, color, blur)
    layer.cut(edge)
    layer.draw(g)
  }

  private fun soft(
    g: Graphics2D,
    area: Rectangle2D,
    shape: Shape,
    color: Color,
    blur: Double
  ): AlphaLayer {
    val layer = layerOn(g, area)
    layer.fill {
      it.color = Color.BLACK
      it.fill(shape)
    }
    layer.tint(color, blur)
    return layer
  }
}
