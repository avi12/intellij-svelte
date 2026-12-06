package com.avi12.intellijsvelte.ui.widgets.canvas.effects

import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin

private const val ROW = 5
private const val MAX = 255f
private const val IDENTITY_ROWS = 4

// The luminance weights and the matrices of the Filter Effects specification
private const val LUMA_RED = 0.213f
private const val LUMA_GREEN = 0.715f
private const val LUMA_BLUE = 0.072f
private val HUE_COSINE = floatArrayOf(0.787f, -0.715f, -0.072f, -0.213f, 0.285f, -0.072f, -0.213f, -0.715f, 0.928f)
private val HUE_SINE = floatArrayOf(-0.213f, -0.715f, 0.928f, 0.143f, 0.140f, -0.283f, -0.787f, 0.715f, 0.072f)
private val SEPIA = floatArrayOf(0.393f, 0.769f, 0.189f, 0.349f, 0.686f, 0.168f, 0.272f, 0.534f, 0.131f)
private val GRAY =
  floatArrayOf(
    0.2126f,
    0.7152f,
    0.0722f,
    0.2126f,
    0.7152f,
    0.0722f,
    0.2126f,
    0.7152f,
    0.0722f
  )
private const val COLORS = 3

/** Four rows of five: what each of red, green, blue and alpha becomes, with a constant last. */
internal data class ColorMatrix(
  val values: List<Float>
) {
  /** Changes premultiplied pixels in place. */
  fun apply(pixels: Pixels) =
    eachLine(pixels.height, pixels.width) { line ->
      val from = line * pixels.width
      for (index in from until from + pixels.width) {
        pixels.data[index] = of(pixels.data[index])
      }
    }

  private fun of(pixel: Int): Int {
    val alpha = pixel ushr ALPHA_SHIFT
    val unit = (MAX / alpha).takeIf { alpha > 0 } ?: 0f
    val red = ((pixel shr RED_SHIFT) and CHANNEL) * unit
    val green = ((pixel shr GREEN_SHIFT) and CHANNEL) * unit
    val blue = (pixel and CHANNEL) * unit

    fun row(index: Int): Float {
      val at = index * ROW
      val mixed = values[at] * red + values[at + 1] * green + values[at + 2] * blue
      return (mixed + values[at + COLORS] * alpha + values[at + COLORS + 1] * MAX).coerceIn(0f, MAX)
    }
    val opacity = row(COLORS)
    val share = opacity / MAX

    fun channel(index: Int) = (row(index) * share).roundToInt()
    return (opacity.roundToInt() shl ALPHA_SHIFT) or
      (channel(0) shl RED_SHIFT) or
      (channel(1) shl GREEN_SHIFT) or
      channel(2)
  }

  companion object {
    private fun colors(cell: (row: Int, column: Int) -> Float): ColorMatrix =
      ColorMatrix(
        List(IDENTITY_ROWS * ROW) { index ->
          val row = index / ROW
          val column = index % ROW
          val isColor = row < COLORS && column < COLORS
          if (isColor) {
            cell(row, column)
          } else {
            1f.takeIf { row == column } ?: 0f
          }
        }
      )

    /** Red, green and blue times [slope] plus [shift] of full intensity. */
    fun linear(
      slope: Float,
      shift: Float
    ): ColorMatrix =
      ColorMatrix(
        List(IDENTITY_ROWS * ROW) { index ->
          val row = index / ROW
          val column = index % ROW
          val isColor = row < COLORS
          val isOwn = row == column
          val isShift = column == ROW - 1
          when {
            isOwn -> slope.takeIf { isColor } ?: 1f
            isShift && isColor -> shift
            else -> 0f
          }
        }
      )

    fun opacity(amount: Float): ColorMatrix =
      ColorMatrix(
        List(IDENTITY_ROWS * ROW) { index ->
          val row = index / ROW
          val isOwn = row == index % ROW
          val kept = amount.coerceAtMost(1f).takeIf { row == COLORS } ?: 1f
          kept.takeIf { isOwn } ?: 0f
        }
      )

    /** The identity at 0 of [amount], [target] at 1. */
    private fun toward(
      target: FloatArray,
      amount: Float
    ): ColorMatrix {
      val share = amount.coerceAtMost(1f)
      return colors { row, column ->
        val own = 1f.takeIf { row == column } ?: 0f
        own + (target[row * COLORS + column] - own) * share
      }
    }

    fun grayscale(amount: Float): ColorMatrix = toward(GRAY, amount)

    fun sepia(amount: Float): ColorMatrix = toward(SEPIA, amount)

    fun saturate(amount: Float): ColorMatrix {
      val luma = floatArrayOf(LUMA_RED, LUMA_GREEN, LUMA_BLUE)
      return colors { row, column ->
        val own = 1f.takeIf { row == column } ?: 0f
        luma[column] + (own - luma[column]) * amount
      }
    }

    fun hueRotate(radians: Double): ColorMatrix {
      val cosine = cos(radians).toFloat()
      val sine = sin(radians).toFloat()
      val luma = floatArrayOf(LUMA_RED, LUMA_GREEN, LUMA_BLUE)
      return colors { row, column ->
        val at = row * COLORS + column
        luma[column] + cosine * HUE_COSINE[at] + sine * HUE_SINE[at]
      }
    }
  }
}
