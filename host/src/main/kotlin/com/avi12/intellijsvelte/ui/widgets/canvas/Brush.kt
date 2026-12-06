package com.avi12.intellijsvelte.ui.widgets.canvas

import com.avi12.intellijsvelte.ui.widgets.canvas.paint.PatternPaint
import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.Paint
import java.awt.RenderingHints
import java.awt.Shape
import java.awt.geom.AffineTransform

/** Paints one thing onto a picture held at [scale] device pixels per CSS pixel, under the settings [state]. */
internal class Brush(
  private val canvas: Graphics2D,
  private val scale: Double,
  private val state: PaintState
) {
  fun fill(shape: Shape) = painted(shape, state.fill) { it }

  fun stroke(shape: Shape) = painted(shape, state.stroke) { state.basicStroke().createStrokedShape(it) }

  /** Draws in user space, so gradients and line widths follow the transform. */
  fun inUserSpace(draw: (Graphics2D) -> Unit) =
    onLayer { layer ->
      layer.composite = AlphaComposite.getInstance(state.composite, state.alpha)
      layer.transform(state.transform)
      draw(layer)
    }

  fun clear(shape: Shape) =
    onLayer { layer ->
      layer.composite = AlphaComposite.Clear
      layer.fill(shape)
    }

  private fun onLayer(draw: (Graphics2D) -> Unit) {
    val layer = canvas.create() as? Graphics2D ?: return
    try {
      layer.scale(scale, scale)
      state.clip?.let(layer::clip)
      draw(layer)
    } finally {
      layer.dispose()
    }
  }

  /** [shape] is in the canvas's coordinates; one flattened by its transform paints nothing. */
  private fun painted(
    shape: Shape,
    paint: Paint,
    outline: (Shape) -> Shape
  ) {
    val isFlat = state.transform.determinant == 0.0
    if (isFlat) {
      return
    }
    val inverse: AffineTransform = state.transform.createInverse()
    val local = inverse.createTransformedShape(shape)
    inUserSpace { layer ->
      val filled = outline(local)
      val isPattern = paint is PatternPaint
      if (isPattern) {
        layer.setRenderingHint(RenderingHints.KEY_INTERPOLATION, state.interpolation())
        paint.fill(layer, filled)
      } else {
        layer.paint = paint
        layer.fill(filled)
      }
    }
  }
}
