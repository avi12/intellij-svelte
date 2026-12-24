package com.avi12.intellijsvelte.ui.paint.space

import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import kotlin.math.floor

private const val HALF_PIXEL = 0.5
private const val ROUNDING = 0.5
private const val CHANNEL = 255
private const val ALPHA_SHIFT = 24
private val SHIFTS = intArrayOf(16, 8, 0)

/** Reads a layer between its pixels. */
internal class Sampler(
  private val layer: AlphaLayer
) {
  private val pixels = layer.read()

  /** The color at a point of the component the layer is of, clear outside the layer. */
  fun at(
    x: Double,
    y: Double
  ): Int {
    val across = (x - layer.area.x) * layer.density - HALF_PIXEL
    val down = (y - layer.area.y) * layer.density - HALF_PIXEL
    val left = floor(across).toInt()
    val top = floor(down).toInt()
    val isOutside = left < -1 || top < -1 || left >= layer.width || top >= layer.height
    if (isOutside) {
      return 0
    }
    val shareX = across - left
    val shareY = down - top
    return blended(
      intArrayOf(pixel(left, top), pixel(left + 1, top), pixel(left, top + 1), pixel(left + 1, top + 1)),
      doubleArrayOf((1 - shareX) * (1 - shareY), shareX * (1 - shareY), (1 - shareX) * shareY, shareX * shareY)
    )
  }

  // Each color counts as much as it is opaque
  private fun blended(
    corners: IntArray,
    weights: DoubleArray
  ): Int {
    var alpha = 0.0
    for (index in corners.indices) {
      alpha += (corners[index] ushr ALPHA_SHIFT) * weights[index]
    }
    val isClear = alpha < ROUNDING
    if (isClear) {
      return 0
    }
    var mixed = (alpha + ROUNDING).toInt() shl ALPHA_SHIFT
    for (shift in SHIFTS) {
      var light = 0.0
      for (index in corners.indices) {
        val own = corners[index]
        light += (own ushr shift and CHANNEL) * (own ushr ALPHA_SHIFT) * weights[index]
      }
      mixed = mixed or ((light / alpha + ROUNDING).toInt().coerceAtMost(CHANNEL) shl shift)
    }
    return mixed
  }

  private fun pixel(
    column: Int,
    row: Int
  ): Int {
    val isInside = column in 0 until layer.width && row in 0 until layer.height
    return pixels.getOrNull(row * layer.width + column)?.takeIf { isInside } ?: 0
  }
}
