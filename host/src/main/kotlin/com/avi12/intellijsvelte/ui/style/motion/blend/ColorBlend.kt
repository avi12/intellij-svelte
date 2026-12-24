package com.avi12.intellijsvelte.ui.style.motion.blend

import kotlin.math.roundToInt

private const val BYTE_MASK = 0xFF
private const val BYTE = 255.0
private const val ALPHA_SHIFT = 24
private const val RED_SHIFT = 16
private const val GREEN_SHIFT = 8
private const val HEX_RADIX = 16
private const val RGB_DIGITS = 6
private const val RGBA_DIGITS = 8
private const val OPAQUE = "ff"

/** Between two colors as the web mixes them: in sRGB, or in Oklab for one written outside it, each weighed by its alpha. */
internal object ColorBlend {
  /** The bits of `#rrggbb` or `#rrggbbaa`, alpha first, or null for any other text. */
  fun argbOf(text: String): Int? {
    val digits = text.removePrefix("#")
    val isColor = text.startsWith("#") && (digits.length == RGB_DIGITS || digits.length == RGBA_DIGITS)
    if (!isColor) {
      return null
    }
    val alpha = digits.drop(RGB_DIGITS).ifEmpty { OPAQUE }
    return (alpha + digits.take(RGB_DIGITS)).toLongOrNull(HEX_RADIX)?.toInt()
  }

  fun textOf(argb: Int): String {
    val digits = Integer.toHexString(argb).padStart(RGBA_DIGITS, '0')
    val alpha = digits.take(2).takeUnless { it == OPAQUE }.orEmpty()
    return "#${digits.drop(2)}$alpha"
  }

  /** [argb] with nothing of it to see, so a color fades in and out without another one between. */
  fun transparent(argb: Int): Int = argb and (BYTE_MASK shl ALPHA_SHIFT).inv()

  fun blend(
    from: Int,
    to: Int,
    mix: Mix,
  ): Int {
    val startAlpha = byte(from, ALPHA_SHIFT) / BYTE
    val endAlpha = byte(to, ALPHA_SHIFT) / BYTE
    val alpha = mix.number(startAlpha, endAlpha).coerceIn(0.0, 1.0)
    val isClear = alpha <= 0
    if (isClear) {
      return transparent(to)
    }
    val start = channels(from, mix.isOklab)
    val end = channels(to, mix.isOklab)
    val mixed = start.zip(end) { first, last -> mix.number(first * startAlpha, last * endAlpha) / alpha }
    val (red, green, blue) =
      (
        if (mix.isOklab) {
          Oklab.toSrgb(mixed)
        } else {
          mixed
        }
      ).map(::toByte)
    return (toByte(alpha) shl ALPHA_SHIFT) or (red shl RED_SHIFT) or (green shl GREEN_SHIFT) or blue
  }

  private fun byte(
    argb: Int,
    shift: Int,
  ): Int = (argb ushr shift) and BYTE_MASK

  private fun toByte(share: Double): Int = (share * BYTE).roundToInt().coerceIn(0, BYTE_MASK)

  private fun channels(
    argb: Int,
    isOklab: Boolean,
  ): List<Double> {
    val srgb = listOf(RED_SHIFT, GREEN_SHIFT, 0).map { byte(argb, it) / BYTE }
    return if (isOklab) {
      Oklab.of(srgb)
    } else {
      srgb
    }
  }
}
