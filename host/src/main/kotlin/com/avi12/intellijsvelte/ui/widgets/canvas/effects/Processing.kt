package com.avi12.intellijsvelte.ui.widgets.canvas.effects

import kotlin.math.roundToInt

private const val MAX = 255

/** [pixels] with the filters applied, in place. */
internal fun applyFilters(
  pixels: Pixels,
  filters: List<Filter>,
  scale: Double
) {
  val scratch = IntArray(pixels.data.size)
  for (filter in filters) {
    when (filter) {
      is Filter.Blur -> blur(pixels, filter.sigma * scale, scratch)
      is Filter.Colors -> filter.matrix.apply(pixels)
      is Filter.DropShadow -> dropUnder(pixels, filter.shadow, scale, scratch)
    }
  }
}

/** The shadow [pixels] casts, not yet moved to its offset. */
internal fun shadowOf(
  pixels: Pixels,
  shadow: Shadow,
  scale: Double
): Pixels {
  val color = shadow.color
  // The shadow takes its color, as strong as the drawing is opaque there
  val tint =
    IntArray(MAX + 1) { coverage ->
      val alpha = coverage * color.alpha / MAX

      fun channel(value: Int) = value * alpha / MAX
      (alpha shl ALPHA_SHIFT) or
        (channel(color.red) shl RED_SHIFT) or
        (channel(color.green) shl GREEN_SHIFT) or
        channel(color.blue)
    }
  val coverage = pixels.data
  val painted = IntArray(coverage.size) { tint[coverage[it] ushr ALPHA_SHIFT] }
  val tinted = Pixels(painted, pixels.width, pixels.height)
  blur(tinted, shadow.sigma * scale, IntArray(tinted.data.size))
  return tinted
}

/** `drop-shadow()`: the drawing over its shadow, moved by whole pixels. */
private fun dropUnder(
  pixels: Pixels,
  shadow: Shadow,
  scale: Double,
  scratch: IntArray
) {
  val under = shadowOf(pixels, shadow, scale)
  val moveX = (shadow.x * scale).roundToInt()
  val moveY = (shadow.y * scale).roundToInt()
  pixels.data.copyInto(scratch)
  eachLine(pixels.height, pixels.width) { line ->
    for (column in 0 until pixels.width) {
      val fromX = column - moveX
      val fromY = line - moveY
      val isInside = fromX in 0 until pixels.width && fromY in 0 until pixels.height
      var below = 0
      if (isInside) {
        below = under.data[fromY * pixels.width + fromX]
      }
      val index = line * pixels.width + column
      pixels.data[index] = over(scratch[index], below)
    }
  }
}

/** Source over, for premultiplied pixels. */
private fun over(
  top: Int,
  below: Int
): Int {
  val rest = MAX - (top ushr ALPHA_SHIFT)

  fun channel(shift: Int) = (((top ushr shift) and CHANNEL) + ((below ushr shift) and CHANNEL) * rest / MAX) shl shift
  return channel(ALPHA_SHIFT) or channel(RED_SHIFT) or channel(GREEN_SHIFT) or channel(0)
}
