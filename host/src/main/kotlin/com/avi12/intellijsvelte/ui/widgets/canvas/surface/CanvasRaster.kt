package com.avi12.intellijsvelte.ui.widgets.canvas.surface

import java.awt.Graphics2D
import java.awt.image.BufferedImage
import kotlin.math.ceil

/**
 * The picture of a canvas: [width] by [height] CSS pixels held at [scale] device pixels each, so it is as sharp as
 * the screen. Only a canvas that was drawn on holds memory for it.
 */
internal class CanvasRaster(
  var width: Int,
  var height: Int,
  var scale: Double = 1.0
) {
  var image: BufferedImage? = null
    private set

  fun ensure(): BufferedImage = image ?: blank().also { image = it }

  fun graphics(): Graphics2D = ensure().createGraphics()

  /** A new size empties the picture, as on the web. */
  fun resize(
    nextWidth: Int,
    nextHeight: Int
  ) {
    width = nextWidth
    height = nextHeight
    image = null
  }

  /** A new density keeps what is drawn, resampled, until the app paints again. */
  fun rescale(next: Double) {
    val old = image
    scale = next
    image = null
    val hasPicture = old != null
    if (hasPicture) {
      val canvas = graphics()
      canvas.drawImage(old, 0, 0, ensure().width, ensure().height, null)
      canvas.dispose()
    }
  }

  /** The pixels of a region in CSS pixels, one per CSS pixel; outside the canvas they are transparent. */
  fun pixels(
    x: Int,
    y: Int,
    regionWidth: Int,
    regionHeight: Int
  ): BufferedImage {
    val region = BufferedImage(regionWidth, regionHeight, BufferedImage.TYPE_INT_ARGB)
    val drawn = image ?: return region
    val canvas = region.createGraphics()
    canvas.translate(-x, -y)
    canvas.scale(1 / scale, 1 / scale)
    canvas.drawImage(drawn, 0, 0, null)
    canvas.dispose()
    return region
  }

  private fun blank() = BufferedImage(devicePixels(width), devicePixels(height), BufferedImage.TYPE_INT_ARGB_PRE)

  private fun devicePixels(css: Int) = ceil(css * scale).toInt().coerceAtLeast(1)
}
