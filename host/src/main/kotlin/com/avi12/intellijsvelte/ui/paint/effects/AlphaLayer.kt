package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.avi12.intellijsvelte.ui.style.effects.Shadow
import java.awt.Color
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import java.awt.image.BufferedImage
import kotlin.math.ceil
import kotlin.math.roundToInt

private const val ALPHA_SHIFT = 24
private const val RGB_MASK = 0xFFFFFF
private const val OPAQUE = 255
private const val BOXES_PER_BLUR = 3
private val CHANNEL_SHIFTS = listOf(16, 8, 0)

/** An offscreen picture of an area of a component, at the screen's own pixels so it stays sharp. */
internal class AlphaLayer(
  private val area: Rectangle2D,
  private val scale: Double
) {
  private val width = ceil(area.width * scale).toInt().coerceAtLeast(1)
  private val height = ceil(area.height * scale).toInt().coerceAtLeast(1)

  // A plain image, not a HiDPI one: its pixels are set directly, and the scale is applied here
  private val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)

  /** A pen that takes the coordinates of the component the area is of. */
  fun pen(): Graphics2D {
    val pen = image.createGraphics()
    pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    pen.scale(scale, scale)
    pen.translate(-area.x, -area.y)
    return pen
  }

  /** Keeps only the shape of what was drawn, blurred by [radius] pixels and filled with [color]. */
  fun tint(
    color: Color,
    radius: Double
  ) {
    val pixels = image.raster.getDataElements(0, 0, width, height, null) as IntArray
    val shape = IntArray(pixels.size) { pixels[it] ushr ALPHA_SHIFT }
    // A CSS blur radius spans about three box blurs of a third of it
    val soft = Blur.apply(shape, width, height, ceil(radius * scale / BOXES_PER_BLUR).toInt())
    val rgb = color.rgb and RGB_MASK
    val tinted = IntArray(soft.size) { ((soft[it] * color.alpha / OPAQUE) shl ALPHA_SHIFT) or rgb }
    image.raster.setDataElements(0, 0, width, height, tinted)
  }

  /** Applies the functions of a `filter` in order; a `drop-shadow` goes behind what is there. */
  fun filter(filters: List<Filter>) {
    filters.forEach {
      when (it) {
        is Filter.Colored -> {
          val matrix = ColorMatrix.of(it)
          write(read().also { pixels -> pixels.indices.forEach { i -> pixels[i] = matrix.apply(pixels[i]) } })
        }

        is Filter.Blurred -> {
          blur(it.radius)
        }

        is Filter.DropShadow -> {
          shadow(it.shadow)
        }
      }
    }
  }

  private fun read(): IntArray = image.raster.getDataElements(0, 0, width, height, null) as IntArray

  private fun write(pixels: IntArray) = image.raster.setDataElements(0, 0, width, height, pixels)

  // Each channel is blurred weighted by its alpha, so clear pixels add no color
  private fun blur(radius: Double) {
    val box = ceil(scaled(radius) * scale * 2 / BOXES_PER_BLUR).toInt()
    val isBox = box <= 0
    if (isBox) {
      return
    }
    val pixels = read()

    fun soft(channel: (Int) -> Int) = Blur.apply(IntArray(pixels.size) { channel(pixels[it]) }, width, height, box)

    val alpha = soft { it ushr ALPHA_SHIFT }
    val colors =
      CHANNEL_SHIFTS.map { shift -> shift to soft { (it shr shift and OPAQUE) * (it ushr ALPHA_SHIFT) / OPAQUE } }
    write(
      IntArray(pixels.size) { i ->
        colors.fold(alpha[i] shl ALPHA_SHIFT) { pixel, (shift, values) ->
          val value = (values[i] * OPAQUE / maxOf(1, alpha[i])).coerceAtMost(OPAQUE)
          pixel or (value shl shift)
        }
      }
    )
  }

  private fun shadow(shadow: Shadow) {
    val behind = AlphaLayer(area, scale)
    behind.write(read())
    behind.tint(shadow.color?.let { Color(it, true) } ?: Color.BLACK, scaled(shadow.blur))
    val over = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
    val pen = over.createGraphics()
    try {
      pen.drawImage(
        behind.image,
        (scaled(shadow.x) * scale).roundToInt(),
        (scaled(shadow.y) * scale).roundToInt(),
        null
      )
      pen.drawImage(image, 0, 0, null)
    } finally {
      pen.dispose()
    }
    write(over.raster.getDataElements(0, 0, width, height, null) as IntArray)
  }

  fun draw(
    g: Graphics2D,
    dx: Double = 0.0,
    dy: Double = 0.0
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.translate(area.x + dx, area.y + dy)
      pen.scale(1 / scale, 1 / scale)
      pen.drawImage(image, 0, 0, width, height, null)
    } finally {
      pen.dispose()
    }
  }
}
