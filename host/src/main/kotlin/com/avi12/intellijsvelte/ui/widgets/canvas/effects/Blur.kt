package com.avi12.intellijsvelte.ui.widgets.canvas.effects

import kotlin.math.PI
import kotlin.math.floor
import kotlin.math.sqrt

private const val PASSES = 3
private const val CHANNELS = 4
private const val CHANNEL_BITS = 8
private const val NEAREST = 0.5

// Three box blurs of this width are within a few percent of a Gaussian (the SVG filter specification)
private val BOX_PER_SIGMA = PASSES * sqrt(PI + PI) / CHANNELS

/** How many pixels each side one of the three boxes reaches for a Gaussian of deviation [sigma]. */
internal fun boxRadius(sigma: Double): Int = floor(sigma * BOX_PER_SIGMA + NEAREST).toInt() / 2

/** How far a blur of [sigma] spreads paint. */
internal fun blurReach(sigma: Double): Int = boxRadius(sigma) * PASSES

/** A Gaussian blur of premultiplied pixels, in place; [scratch] is as long as the picture. */
internal fun blur(
  pixels: Pixels,
  sigma: Double,
  scratch: IntArray
) {
  val radius = boxRadius(sigma)
  val isTooSmall = radius < 1
  if (isTooSmall) {
    return
  }
  val width = pixels.width
  val height = pixels.height
  repeat(PASSES) {
    eachLine(height, width) { line ->
      boxLine(pixels.data, scratch, Line(line * width, 1, width), radius)
    }
    eachLine(width, height) { column ->
      boxLine(scratch, pixels.data, Line(column, width, height), radius)
    }
  }
}

/** The pixels of one row or column: [count] of them, [step] apart, from [start]. */
private class Line(
  val start: Int,
  val step: Int,
  val count: Int
)

/** A running average over one line; beyond its ends is transparency. */
private fun boxLine(
  source: IntArray,
  target: IntArray,
  line: Line,
  radius: Int
) {
  val size = radius + radius + 1
  val sums = IntArray(CHANNELS)

  fun add(
    index: Int,
    sign: Int
  ) {
    val isOutside = index < 0 || index >= line.count
    if (isOutside) {
      return
    }
    val pixel = source[line.start + index * line.step]
    for (channel in 0 until CHANNELS) {
      sums[channel] += sign * ((pixel ushr (channel * CHANNEL_BITS)) and CHANNEL)
    }
  }
  for (index in 0 until radius) {
    add(index, 1)
  }
  for (index in 0 until line.count) {
    add(index + radius, 1)
    var pixel = 0
    for (channel in 0 until CHANNELS) {
      pixel = pixel or (((sums[channel] + size / 2) / size) shl (channel * CHANNEL_BITS))
    }
    target[line.start + index * line.step] = pixel
    add(index - radius, -1)
  }
}
