package com.avi12.intellijsvelte.ui.paint.layer

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.avi12.intellijsvelte.ui.style.effects.Shadow
import java.awt.AlphaComposite
import java.awt.Color
import java.awt.geom.Rectangle2D
import kotlin.math.ceil

private const val ALPHA_SHIFT = 24
private const val OPAQUE = 255
private const val BOXES_PER_BLUR = 3
private val CHANNEL_SHIFTS = listOf(16, 8, 0)

/** The functions of `filter`, over the pixels of a layer. */
internal object LayerFilters {
  /** The box blurs that stand for a CSS blur of a shadow each reach a third of its radius, in pixels of a layer. */
  fun boxOf(radius: Double): Int = ceil(radius / BOXES_PER_BLUR).toInt()

  fun apply(
    layer: AlphaLayer,
    filters: List<Filter>,
    current: Color
  ) {
    filters.forEach {
      when (it) {
        is Filter.Colored -> layer.change(ColorMatrix.of(it)::apply)
        is Filter.Blurred -> blur(layer, it.radius)
        is Filter.DropShadow -> shadow(layer, it.shadow, current)
      }
    }
  }

  // Each channel is blurred weighted by its alpha, so clear pixels add no color
  private fun blur(
    layer: AlphaLayer,
    radius: Double
  ) {
    val box = boxOf(scaled(radius) * layer.density * 2)
    val isNone = box <= 0
    if (isNone) {
      return
    }
    val pixels = layer.read()

    fun soft(channel: (Int) -> Int) =
      Blur.apply(IntArray(pixels.size) { channel(pixels[it]) }, layer.width, layer.height, box)

    val alpha = soft { it ushr ALPHA_SHIFT }
    val colors =
      CHANNEL_SHIFTS.map { shift -> shift to soft { (it shr shift and OPAQUE) * (it ushr ALPHA_SHIFT) / OPAQUE } }
    layer.write(
      IntArray(pixels.size) { i ->
        colors.fold(alpha[i] shl ALPHA_SHIFT) { pixel, (shift, values) ->
          val value = (values[i] * OPAQUE / maxOf(1, alpha[i])).coerceAtMost(OPAQUE)
          pixel or (value shl shift)
        }
      }
    )
  }

  // The shadow goes behind what is there; its blur is as far as that of `blur()`, twice that of a `box-shadow`
  private fun shadow(
    layer: AlphaLayer,
    shadow: Shadow,
    current: Color
  ) {
    val cast = AlphaLayer(layer.area, layer.density)
    cast.write(layer.read())
    cast.tint(shadow.color?.let { Color(it, true) } ?: current, scaled(shadow.blur) * 2)
    val behind = AlphaLayer(Rectangle2D.Double().apply { setRect(layer.area) }, layer.density)
    behind.fill { cast.draw(it, scaled(shadow.x), scaled(shadow.y)) }
    layer.put(behind, AlphaComposite.DstOver)
  }
}
