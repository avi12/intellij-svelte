package com.avi12.intellijsvelte.ui.paint.layer

import com.avi12.intellijsvelte.ui.style.box.BlendMode
import kotlin.math.abs
import kotlin.math.roundToInt
import kotlin.math.sqrt

private const val CHANNEL = 255
private const val ALPHA_SHIFT = 24
private const val RED_SHIFT = 16
private const val GREEN_SHIFT = 8
private const val RED_LIGHT = 0.3
private const val GREEN_LIGHT = 0.59
private const val BLUE_LIGHT = 0.11
private const val HALF = 0.5
private const val QUARTER = 0.25
private const val SOFT_CUBE = 16
private const val SOFT_SQUARE = 12
private const val SOFT_LINE = 4

/** Three channels from 0 to 1. */
private class Light(
  val red: Double,
  val green: Double,
  val blue: Double
) {
  val luminosity: Double
    get() = red * RED_LIGHT + green * GREEN_LIGHT + blue * BLUE_LIGHT

  val least: Double
    get() = minOf(red, green, blue)

  val most: Double
    get() = maxOf(red, green, blue)

  fun map(change: (Double) -> Double) = Light(change(red), change(green), change(blue))

  fun with(
    other: Light,
    mix: (Double, Double) -> Double
  ) = Light(mix(red, other.red), mix(green, other.green), mix(blue, other.blue))

  // Colors out of range are pulled toward their gray until all three fit
  private fun fitted(): Light {
    val gray = luminosity
    val lift = (gray / (gray - least)).takeIf { least < 0 } ?: 1.0
    val lifted = map { gray + (it - gray) * lift }
    val fall = ((1 - gray) / (lifted.most - gray)).takeIf { lifted.most > 1 } ?: 1.0
    return lifted.map { gray + (it - gray) * fall }
  }

  fun lit(luminosity: Double): Light {
    val change = luminosity - this.luminosity
    return map { it + change }.fitted()
  }

  fun saturated(saturation: Double): Light {
    val low = least
    val span = most - low
    val share = (saturation / span).takeIf { span > 0 } ?: 0.0
    return map { (it - low) * share }
  }

  val saturation: Double
    get() = most - least
}

/** How two pixels mix (Compositing and Blending Level 1): each an ARGB of its own color, not weighted by its opacity. */
internal object Blending {
  /** [above] over [below], showing [opacity] of it. */
  fun mix(
    below: Int,
    above: Int,
    mode: BlendMode,
    opacity: Double
  ): Int {
    val front = (above ushr ALPHA_SHIFT) * opacity / CHANNEL
    val isNothing = front <= 0
    if (isNothing) {
      return below
    }
    val back = (below ushr ALPHA_SHIFT).toDouble() / CHANNEL
    val source = lightOf(above)
    val backdrop = lightOf(below)
    val isAdded = mode == BlendMode.PLUS_LIGHTER || mode == BlendMode.PLUS_DARKER
    if (isAdded) {
      return added(source, front, backdrop, back, mode)
    }
    // What is behind counts for the blend as much as it is there
    val mixed = source.with(blended(backdrop, source, mode)) { own, both -> own * (1 - back) + both * back }
    val alpha = front + back * (1 - front)
    val color = mixed.with(backdrop) { top, bottom -> (top * front + bottom * back * (1 - front)) / alpha }
    return pixelOf(color, alpha)
  }

  private fun added(
    source: Light,
    front: Double,
    backdrop: Light,
    back: Double,
    mode: BlendMode
  ): Int {
    val alpha = minOf(1.0, front + back)
    val color =
      source.with(backdrop) { top, bottom ->
        val light = top * front + bottom * back
        val shade = maxOf(0.0, alpha - (front - top * front) - (back - bottom * back))
        (minOf(alpha, light).takeIf { mode == BlendMode.PLUS_LIGHTER } ?: shade) / alpha
      }
    return pixelOf(color, alpha)
  }

  private fun lightOf(pixel: Int) =
    Light(
      (pixel ushr RED_SHIFT and CHANNEL).toDouble() / CHANNEL,
      (pixel ushr GREEN_SHIFT and CHANNEL).toDouble() / CHANNEL,
      (pixel and CHANNEL).toDouble() / CHANNEL
    )

  private fun pixelOf(
    color: Light,
    alpha: Double
  ): Int {
    fun byte(share: Double) = (share * CHANNEL).roundToInt().coerceIn(0, CHANNEL)
    return (byte(alpha) shl ALPHA_SHIFT) or
      (byte(color.red) shl RED_SHIFT) or
      (byte(color.green) shl GREEN_SHIFT) or
      byte(color.blue)
  }

  private fun blended(
    below: Light,
    above: Light,
    mode: BlendMode
  ): Light =
    when (mode) {
      BlendMode.HUE -> above.saturated(below.saturation).lit(below.luminosity)
      BlendMode.SATURATION -> below.saturated(above.saturation).lit(below.luminosity)
      BlendMode.COLOR -> above.lit(below.luminosity)
      BlendMode.LUMINOSITY -> below.lit(above.luminosity)
      else -> below.with(above, channelOf(mode))
    }

  // Each channel by itself: what is below, then what is above
  private fun channelOf(mode: BlendMode): (Double, Double) -> Double =
    when (mode) {
      BlendMode.MULTIPLY -> { below, above -> below * above }
      BlendMode.SCREEN -> ::screen
      BlendMode.OVERLAY -> { below, above -> hardLight(above, below) }
      BlendMode.DARKEN -> { below, above -> minOf(below, above) }
      BlendMode.LIGHTEN -> { below, above -> maxOf(below, above) }
      BlendMode.COLOR_DODGE -> ::dodge
      BlendMode.COLOR_BURN -> { below, above -> 1 - dodge(1 - below, 1 - above) }
      BlendMode.HARD_LIGHT -> ::hardLight
      BlendMode.SOFT_LIGHT -> ::softLight
      BlendMode.DIFFERENCE -> { below, above -> abs(below - above) }
      BlendMode.EXCLUSION -> { below, above -> below + above - 2 * below * above }
      else -> { _, above -> above }
    }

  private fun screen(
    below: Double,
    above: Double
  ) = below + above - below * above

  private fun dodge(
    below: Double,
    above: Double
  ): Double {
    val isDark = below == 0.0
    val isFull = above >= 1
    return when {
      isDark -> 0.0
      isFull -> 1.0
      else -> minOf(1.0, below / (1 - above))
    }
  }

  private fun hardLight(
    below: Double,
    above: Double
  ) = (below * 2 * above).takeIf { above <= HALF } ?: screen(below, 2 * above - 1)

  private fun softLight(
    below: Double,
    above: Double
  ): Double {
    val isDarkened = above <= HALF
    if (isDarkened) {
      return below - (1 - 2 * above) * below * (1 - below)
    }
    // The curve near black, as the specification gives it
    val steep = ((SOFT_CUBE * below - SOFT_SQUARE) * below + SOFT_LINE) * below
    val lifted = steep.takeIf { below <= QUARTER } ?: sqrt(below)
    return below + (2 * above - 1) * (lifted - below)
  }
}
