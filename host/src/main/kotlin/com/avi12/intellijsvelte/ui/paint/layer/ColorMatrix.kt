package com.avi12.intellijsvelte.ui.paint.layer

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.effects.ColorFilterKind
import com.avi12.intellijsvelte.ui.style.effects.Filter
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

private const val CHANNEL = 255
private const val ALPHA_SHIFT = 24
private const val RED_SHIFT = 16
private const val GREEN_SHIFT = 8
private const val LUMA_RED = 0.2126
private const val LUMA_GREEN = 0.7152
private const val LUMA_BLUE = 0.0722
private const val SEPIA = "0.393 0.769 0.189 0.349 0.686 0.168 0.272 0.534 0.131"
private const val HUE_BASE = "0.213 0.715 0.072 0.213 0.715 0.072 0.213 0.715 0.072"
private const val HUE_COSINE = "0.787 -0.715 -0.072 -0.213 0.285 -0.072 -0.213 -0.715 0.928"
private const val HUE_SINE = "-0.213 -0.715 0.928 0.143 0.140 -0.283 -0.787 0.715 0.072"

/** Red, green and blue as sums of the old three plus an offset (0 to 1), and a factor for the alpha. */
internal data class ColorMatrix(
  val rows: List<Triple<Double, Double, Double>>,
  val offset: Double = 0.0,
  val alpha: Double = 1.0
) {
  fun apply(pixel: Int): Int {
    val red = pixel shr RED_SHIFT and CHANNEL
    val green = pixel shr GREEN_SHIFT and CHANNEL
    val blue = pixel and CHANNEL
    val (newRed, newGreen, newBlue) =
      rows.map { (r, g, b) -> (r * red + g * green + b * blue + offset * CHANNEL).roundToInt().coerceIn(0, CHANNEL) }
    val newAlpha = ((pixel ushr ALPHA_SHIFT) * alpha).roundToInt().coerceIn(0, CHANNEL)
    return (newAlpha shl ALPHA_SHIFT) or (newRed shl RED_SHIFT) or (newGreen shl GREEN_SHIFT) or newBlue
  }

  companion object {
    private val IDENTITY =
      listOf(Triple(1.0, 0.0, 0.0), Triple(0.0, 1.0, 0.0), Triple(0.0, 0.0, 1.0))

    // The matrices of the Filter Effects specification
    fun of(filter: Filter.Colored): ColorMatrix {
      val amount = filter.amount
      return when (filter.kind) {
        ColorFilterKind.BRIGHTNESS -> scaled(amount)
        ColorFilterKind.CONTRAST -> scaled(amount).copy(offset = (1 - amount) / 2)
        ColorFilterKind.INVERT -> scaled(1 - 2 * amount).copy(offset = amount)
        ColorFilterKind.OPACITY -> ColorMatrix(IDENTITY, alpha = amount)
        ColorFilterKind.SATURATE -> saturated(amount)
        ColorFilterKind.GRAYSCALE -> saturated(1 - amount)
        ColorFilterKind.SEPIA -> sepia(amount)
        ColorFilterKind.HUE_ROTATE -> hueRotated(Math.toRadians(amount))
      }
    }

    private fun scaled(by: Double) = ColorMatrix(IDENTITY.map { (r, g, b) -> Triple(r * by, g * by, b * by) })

    private fun saturated(by: Double): ColorMatrix {
      val red = LUMA_RED * (1 - by)
      val green = LUMA_GREEN * (1 - by)
      val blue = LUMA_BLUE * (1 - by)
      return ColorMatrix(
        listOf(Triple(red + by, green, blue), Triple(red, green + by, blue), Triple(red, green, blue + by))
      )
    }

    private fun sepia(amount: Double) = mixed(rows(SEPIA) to amount, IDENTITY to 1 - amount)

    private fun hueRotated(angle: Double) =
      mixed(rows(HUE_BASE) to 1.0, rows(HUE_COSINE) to cos(angle), rows(HUE_SINE) to sin(angle))

    private fun mixed(vararg parts: Pair<List<Triple<Double, Double, Double>>, Double>) =
      ColorMatrix(
        List(IDENTITY.size) { row ->
          parts.fold(Triple(0.0, 0.0, 0.0)) { (red, green, blue), (matrix, weight) ->
            val (r, g, b) = matrix[row]
            Triple(red + r * weight, green + g * weight, blue + b * weight)
          }
        }
      )

    private fun rows(numbers: String) =
      numbers
        .split(' ')
        .map(String::toDouble)
        .chunked(IDENTITY.size)
        .map { (r, g, b) -> Triple(r, g, b) }
  }
}
