package com.avi12.intellijsvelte.ui.widgets.canvas.effects

import java.awt.image.BufferedImage
import java.awt.image.DataBufferInt
import java.util.stream.IntStream

internal const val CHANNEL = 0xFF
internal const val ALPHA_SHIFT = 24
internal const val RED_SHIFT = 16
internal const val GREEN_SHIFT = 8

/** Below this many pixels a split costs more than it saves. */
private const val PARALLEL_PIXELS = 20_000

/** A picture's premultiplied pixels, row after row, in one array. */
internal class Pixels(
  val data: IntArray,
  val width: Int,
  val height: Int
) {
  fun image(): BufferedImage {
    val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB_PRE)
    data.copyInto(dataOf(image))
    return image
  }

  companion object {
    fun dataOf(image: BufferedImage): IntArray = (image.raster.dataBuffer as DataBufferInt).data
  }
}

/** Runs [work] for each of [count] lines, on several threads when there are enough pixels. */
internal fun eachLine(
  count: Int,
  length: Int,
  work: (Int) -> Unit
) {
  val isSmall = count * length < PARALLEL_PIXELS
  if (isSmall) {
    for (line in 0 until count) {
      work(line)
    }
    return
  }
  IntStream.range(0, count).parallel().forEach { work(it) }
}
