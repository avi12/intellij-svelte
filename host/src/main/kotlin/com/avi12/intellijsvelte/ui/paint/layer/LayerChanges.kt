package com.avi12.intellijsvelte.ui.paint.layer

import com.avi12.intellijsvelte.ui.paint.box.densityOf
import com.avi12.intellijsvelte.ui.style.effects.Filter
import java.awt.AlphaComposite
import java.awt.Color
import java.awt.Graphics2D
import java.awt.Shape
import java.awt.geom.Rectangle2D
import kotlin.math.ceil
import kotlin.math.floor

private const val ALPHA_SHIFT = 24
private const val RGB_MASK = 0xFFFFFF
private const val OPAQUE = 255
private const val ROUNDING = 1e-6

/**
 * An empty layer for an area of the component [g] draws on, its pixels in line with those of the screen, so that what
 * is drawn into it looks as it would have looked there.
 */
internal fun layerOn(
  g: Graphics2D,
  area: Rectangle2D
): AlphaLayer {
  val density = densityOf(g)
  val place = g.transform
  val left = floor(place.translateX + area.x * density + ROUNDING)
  val top = floor(place.translateY + area.y * density + ROUNDING)
  val right = ceil(place.translateX + area.maxX * density - ROUNDING)
  val bottom = ceil(place.translateY + area.maxY * density - ROUNDING)
  val whole =
    Rectangle2D.Double(
      (left - place.translateX) / density,
      (top - place.translateY) / density,
      (right - left) / density,
      (bottom - top) / density
    )
  return AlphaLayer(whole, density)
}

/** Changes each pixel by itself. */
internal fun AlphaLayer.change(change: (Int) -> Int) {
  val pixels = read()
  pixels.indices.forEach { pixels[it] = change(pixels[it]) }
  write(pixels)
}

/** Keeps only the shape of what was drawn, blurred by [radius] pixels and filled with [color]. */
internal fun AlphaLayer.tint(
  color: Color,
  radius: Double
) {
  val pixels = read()
  val shape = IntArray(pixels.size) { pixels[it] ushr ALPHA_SHIFT }
  val soft = Blur.apply(shape, width, height, LayerFilters.boxOf(radius * density))
  val rgb = color.rgb and RGB_MASK
  write(IntArray(soft.size) { ((soft[it] * color.alpha / OPAQUE) shl ALPHA_SHIFT) or rgb })
}

/** Applies the functions of a `filter` in order; [current] is the color of the element's text. */
internal fun AlphaLayer.filter(
  filters: List<Filter>,
  current: Color = Color.BLACK
) = LayerFilters.apply(this, filters, current)

private fun AlphaLayer.filled(shape: Shape): AlphaLayer {
  val inside = AlphaLayer(area, density)
  inside.fill {
    it.color = Color.BLACK
    it.fill(shape)
  }
  return inside
}

/** Takes away what is outside a shape, its edge as soft as a drawn one. */
internal fun AlphaLayer.cut(shape: Shape) = mask(filled(shape))

/** Takes away what is inside a shape. */
internal fun AlphaLayer.cutOut(shape: Shape) = put(filled(shape), AlphaComposite.DstOut)

/** Keeps of each pixel as much as the same pixel of [mask], a layer of the same area, is opaque. */
internal fun AlphaLayer.mask(mask: AlphaLayer) = put(mask, AlphaComposite.DstIn)
