package com.avi12.intellijsvelte.ui.widgets.canvas.effects

import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.geom.AffineTransform
import java.awt.geom.Rectangle2D
import java.awt.image.BufferedImage
import kotlin.math.ceil
import kotlin.math.floor

/** Buffers come in steps of this many pixels, so one that changes size a little is kept. */
private const val STEP = 32

/** The `filter` and `shadow*` settings of one drawing. */
internal data class Effects(
  val filters: List<Filter> = emptyList(),
  val shadow: Shadow? = null
) {
  val isActive: Boolean get() = filters.isNotEmpty() || shadow?.isSeen == true
}

/** Where a drawing with effects lands: [bounds] of it and the canvas's size, in device pixels. */
internal class Placement(
  val bounds: Rectangle2D,
  val canvasWidth: Int,
  val canvasHeight: Int,
  val scale: Double
)

/**
 * Draws something apart, runs its effects over it and puts both on the canvas. The buffer and the latest results
 * are kept between drawings.
 */
internal class EffectLayer {
  private var buffer: BufferedImage? = null
  private val cache = EffectCache()

  fun draw(
    canvas: Graphics2D,
    effects: Effects,
    placement: Placement,
    composite: AlphaComposite,
    paint: (Graphics2D) -> Unit
  ) {
    val area = areaOf(effects, placement) ?: return
    val layer = clearedBuffer(area.width, area.height)
    val drawing = layer.createGraphics()
    drawing.setRenderingHints(canvas.renderingHints)
    drawing.translate(-area.x, -area.y)
    paint(drawing)
    drawing.dispose()
    val shadow = effects.shadow?.takeIf { it.isSeen && composite.rule != AlphaComposite.SRC }
    val pixels = Pixels.dataOf(layer)
    val key = EffectKey(pixels, layer.width, listOf(effects.filters, shadow, placement.scale))
    val result =
      cache.get(key) {
        val filtered = Pixels(pixels.copyOf(), layer.width, layer.height)
        applyFilters(filtered, effects.filters, placement.scale)
        EffectResult(filtered.image(), shadow?.let { shadowOf(filtered, it, placement.scale).image() })
      }
    canvas.composite = composite
    result.shadow?.let { under ->
      val left = area.x + (shadow?.x ?: 0.0) * placement.scale
      val top = area.y + (shadow?.y ?: 0.0) * placement.scale
      canvas.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR)
      canvas.drawImage(under, AffineTransform.getTranslateInstance(left, top), null)
    }
    canvas.drawImage(result.picture, area.x, area.y, null)
  }

  /** The device pixels the drawing and its effects can touch and still be seen. */
  private fun areaOf(
    effects: Effects,
    placement: Placement
  ): Rectangle? {
    val spread = effects.filters.reach(placement.scale)
    val reach = spread + (effects.shadow?.reach(placement.scale) ?: 0) + 1
    val bounds = placement.bounds
    val left = floor(bounds.minX).toInt() - spread - 1
    val top = floor(bounds.minY).toInt() - spread - 1
    val drawn = Rectangle(left, top, ceil(bounds.maxX).toInt() + spread + 1 - left, 0)
    drawn.height = ceil(bounds.maxY).toInt() + spread + 1 - top
    // What lies past the canvas still matters when a blur or a shadow brings it back in
    val seen = Rectangle(-reach, -reach, placement.canvasWidth + reach + reach, placement.canvasHeight + reach + reach)
    return drawn.intersection(seen).takeIf { !it.isEmpty }
  }

  private fun clearedBuffer(
    width: Int,
    height: Int
  ): BufferedImage {
    val wide = (width + STEP - 1) / STEP * STEP
    val high = (height + STEP - 1) / STEP * STEP
    val kept = buffer
    val isFitting = kept != null && kept.width == wide && kept.height == high
    if (isFitting) {
      Pixels.dataOf(requireNotNull(kept)).fill(0)
      return kept
    }
    return BufferedImage(wide, high, BufferedImage.TYPE_INT_ARGB_PRE).also { buffer = it }
  }
}
