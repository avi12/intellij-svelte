package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import com.avi12.intellijsvelte.ui.widgets.canvas.effects.EffectLayer
import com.avi12.intellijsvelte.ui.widgets.canvas.effects.Placement
import com.avi12.intellijsvelte.ui.widgets.canvas.paint.PatternPaint
import com.avi12.intellijsvelte.ui.widgets.canvas.surface.CanvasRaster
import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.Paint
import java.awt.RenderingHints
import java.awt.Shape
import java.awt.geom.AffineTransform
import java.awt.geom.Rectangle2D
import kotlin.math.ceil

/** Paints one thing onto a picture held at [scale] device pixels per CSS pixel, under the settings [state]. */
internal class Brush(
  private val canvas: Graphics2D,
  private val raster: CanvasRaster,
  private val state: PaintState,
  private val effectLayer: EffectLayer
) {
  private val scale = raster.scale

  fun fill(shape: Shape) = painted(shape, state.fill) { it }

  fun stroke(shape: Shape) = painted(shape, state.stroke) { state.basicStroke().createStrokedShape(it) }

  /** Draws [bounds] of user space, so gradients and line widths follow the transform. */
  fun inUserSpace(
    bounds: Rectangle2D,
    draw: (Graphics2D) -> Unit
  ) {
    val composite = AlphaComposite.getInstance(state.composite, state.alpha)
    val isPlain = !state.effects.isActive
    if (isPlain) {
      onLayer { layer ->
        layer.composite = composite
        layer.transform(state.transform)
        draw(layer)
      }
      return
    }
    val canvasWidth = ceil(raster.width * scale).toInt()
    val canvasHeight = ceil(raster.height * scale).toInt()
    val device = AffineTransform.getScaleInstance(scale, scale)
    device.concatenate(state.transform)
    val placement = Placement(device.createTransformedShape(bounds).bounds2D, canvasWidth, canvasHeight, scale)
    onLayer { layer ->
      // The effects work in device pixels, so the clip is set before the scale is taken back
      layer.scale(1 / scale, 1 / scale)
      // The alpha belongs to what is drawn, the rule to how it and its shadow meet the canvas
      effectLayer.draw(layer, state.effects, placement, AlphaComposite.getInstance(state.composite)) { apart ->
        apart.composite = AlphaComposite.getInstance(AlphaComposite.SRC_OVER, state.alpha)
        apart.transform(device)
        draw(apart)
      }
    }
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
    val filled = outline(inverse.createTransformedShape(shape))
    inUserSpace(filled.bounds2D) { layer ->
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
