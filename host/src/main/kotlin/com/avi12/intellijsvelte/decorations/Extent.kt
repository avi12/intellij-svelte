package com.avi12.intellijsvelte.decorations

/** A vertical run of pixels, from top up to bottom. */
internal data class Extent(
  val top: Int,
  val bottom: Int
) {
  val height: Int get() = bottom - top
}

/**
 * The part of the gutter area that lies beside the marked lines' text. The area the gutter hands over also spans any
 * block between the lines, such as an embed under the last marked line, which the stripe must not run along.
 */
internal fun stripeExtent(
  area: Extent,
  text: Extent
): Extent? {
  val clipped = Extent(maxOf(area.top, text.top), minOf(area.bottom, text.bottom))
  return clipped.takeIf { it.height > 0 }
}
