package com.avi12.intellijsvelte.ui.style.motion.blend

import kotlin.math.cbrt
import kotlin.math.pow

private const val LINEAR_EDGE = 0.0031308
private const val GAMMA_EDGE = 0.04045
private const val LINEAR_SLOPE = 12.92
private const val GAMMA_OFFSET = 0.055
private const val GAMMA = 2.4

private typealias Matrix = List<List<Double>>

private val LINEAR_TO_CONES: Matrix =
  listOf(
    listOf(0.4122214708, 0.5363325363, 0.0514459929),
    listOf(0.2119034982, 0.6806995451, 0.1073969566),
    listOf(0.0883024619, 0.2817188376, 0.6299787005),
  )
private val CONES_TO_LAB: Matrix =
  listOf(
    listOf(0.2104542553, 0.7936177850, -0.0040720468),
    listOf(1.9779984951, -2.4285922050, 0.4505937099),
    listOf(0.0259040371, 0.7827717662, -0.8086757660),
  )
private val LAB_TO_CONES: Matrix =
  listOf(
    listOf(1.0, 0.3963377774, 0.2158037573),
    listOf(1.0, -0.1055613458, -0.0638541728),
    listOf(1.0, -0.0894841775, -1.2914855480),
  )
private val CONES_TO_LINEAR: Matrix =
  listOf(
    listOf(4.0767416621, -3.3077115913, 0.2309699292),
    listOf(-1.2684380046, 2.6097574011, -0.3413193965),
    listOf(-0.0041960863, -0.7034186147, 1.7076147010),
  )

/** Oklab, the color space in which a mix of two colors looks as far from the one as from the other. */
internal object Oklab {
  /** The lightness and the two color axes of red, green and blue, each 0 to 1. */
  fun of(srgb: List<Double>): List<Double> =
    times(CONES_TO_LAB, times(LINEAR_TO_CONES, srgb.map(::toLinear)).map(::cbrt))

  fun toSrgb(lab: List<Double>): List<Double> {
    val cones = times(LAB_TO_CONES, lab).map { it * it * it }
    return times(CONES_TO_LINEAR, cones).map(::toGamma)
  }

  private fun toLinear(channel: Double): Double {
    val isDark = channel <= GAMMA_EDGE
    return if (isDark) {
      channel / LINEAR_SLOPE
    } else {
      ((channel + GAMMA_OFFSET) / (1 + GAMMA_OFFSET)).pow(GAMMA)
    }
  }

  private fun toGamma(channel: Double): Double {
    val isDark = channel <= LINEAR_EDGE
    return if (isDark) {
      channel * LINEAR_SLOPE
    } else {
      (1 + GAMMA_OFFSET) * channel.pow(1 / GAMMA) - GAMMA_OFFSET
    }
  }

  private fun times(
    matrix: Matrix,
    vector: List<Double>,
  ): List<Double> = matrix.map { row -> row.zip(vector) { weight, value -> weight * value }.sum() }
}
