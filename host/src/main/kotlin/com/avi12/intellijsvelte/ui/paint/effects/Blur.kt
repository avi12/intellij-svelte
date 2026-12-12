package com.avi12.intellijsvelte.ui.paint.effects

private const val PASSES = 3

/** The soft edge of a shadow: three box blurs of an alpha channel, close to the Gaussian a browser uses. */
internal object Blur {
  fun apply(
    alpha: IntArray,
    width: Int,
    height: Int,
    radius: Int
  ): IntArray {
    val isRadius = radius <= 0
    if (isRadius) {
      return alpha
    }
    var current = alpha
    repeat(PASSES) {
      val across = pass(current, Line(length = width, count = height, step = 1, stride = width), radius)
      current = pass(across, Line(length = height, count = width, step = width, stride = 1), radius)
    }
    return current
  }

  private data class Line(
    val length: Int,
    val count: Int,
    val step: Int,
    val stride: Int
  )

  // A running sum over one direction; what is outside the image is clear
  private fun pass(
    source: IntArray,
    line: Line,
    radius: Int
  ): IntArray {
    val result = IntArray(source.size)
    val window = radius * 2 + 1
    for (row in 0 until line.count) {
      val start = row * line.stride
      var sum = 0
      for (index in 0 until minOf(radius, line.length)) {
        sum += source[start + index * line.step]
      }
      for (index in 0 until line.length) {
        val entering = index + radius
        val isEnteringLineLength = entering < line.length
        if (isEnteringLineLength) {
          sum += source[start + entering * line.step]
        }
        val leaving = index - radius - 1
        val isLeaving = leaving >= 0
        if (isLeaving) {
          sum -= source[start + leaving * line.step]
        }
        result[start + index * line.step] = sum / window
      }
    }
    return result
  }
}
