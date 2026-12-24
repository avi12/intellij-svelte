package com.avi12.intellijsvelte.ui.paint.layer

import com.avi12.intellijsvelte.ui.style.box.BlendMode
import java.awt.AlphaComposite
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import java.awt.image.BufferedImage
import kotlin.math.ceil
import kotlin.math.floor
import kotlin.math.roundToInt

private const val ROUNDING = 1e-6

/** An offscreen picture of an area of a component, at the screen's own pixels so it stays sharp. */
internal class AlphaLayer(
  val area: Rectangle2D,
  /** How many of its pixels are one of the component. */
  val density: Double
) {
  val width = ceil(area.width * density - ROUNDING).toInt().coerceAtLeast(1)
  val height = ceil(area.height * density - ROUNDING).toInt().coerceAtLeast(1)

  // A plain image, not a HiDPI one: its pixels are set directly, and the scale is applied here
  val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)

  /** A pen that takes the coordinates of the component the area is of. */
  fun pen(): Graphics2D {
    val pen = image.createGraphics()
    pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
    pen.scale(density, density)
    pen.translate(-area.x, -area.y)
    return pen
  }

  /** Draws into the layer, in the coordinates of the component. */
  fun fill(draw: (Graphics2D) -> Unit) {
    val pen = pen()
    try {
      draw(pen)
    } finally {
      pen.dispose()
    }
  }

  /** An empty layer of a part of the same component, its pixels in line with these. */
  fun beside(part: Rectangle2D): AlphaLayer {
    val left = floor((part.x - area.x) * density + ROUNDING) / density + area.x
    val top = floor((part.y - area.y) * density + ROUNDING) / density + area.y
    return AlphaLayer(Rectangle2D.Double(left, top, part.maxX - left, part.maxY - top), density)
  }

  fun read(): IntArray = image.raster.getDataElements(0, 0, width, height, null) as IntArray

  fun write(pixels: IntArray) = image.raster.setDataElements(0, 0, width, height, pixels)

  /** Draws a layer of the same area over this one, as [composite] says. */
  fun put(
    layer: AlphaLayer,
    composite: AlphaComposite
  ) {
    val pen = image.createGraphics()
    pen.composite = composite
    pen.drawImage(layer.image, 0, 0, null)
    pen.dispose()
  }

  /** Mixes a layer [beside] this one into it, showing [opacity] of it. */
  fun blend(
    layer: AlphaLayer,
    mode: BlendMode,
    opacity: Double
  ) {
    val left = ((layer.area.x - area.x) * density).roundToInt()
    val top = ((layer.area.y - area.y) * density).roundToInt()
    val below = read()
    val above = layer.read()
    for (row in maxOf(0, -top) until minOf(layer.height, height - top)) {
      for (column in maxOf(0, -left) until minOf(layer.width, width - left)) {
        val at = (row + top) * width + column + left
        below[at] = Blending.mix(below[at], above[row * layer.width + column], mode, opacity)
      }
    }
    write(below)
  }

  fun draw(
    g: Graphics2D,
    dx: Double = 0.0,
    dy: Double = 0.0
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.translate(area.x + dx, area.y + dy)
      pen.scale(1 / density, 1 / density)
      pen.drawImage(image, 0, 0, width, height, null)
    } finally {
      pen.dispose()
    }
  }
}
