package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonBoolean
import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonObject
import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.booleanOrNull
import com.avi12.intellijsvelte.json.doubleOrNull
import com.avi12.intellijsvelte.json.member
import com.avi12.intellijsvelte.json.stringOrNull
import com.avi12.intellijsvelte.ui.style.length.Length
import java.math.RoundingMode

private const val AMOUNT = "amount"
private const val IS_SHARE = "isShare"
private const val FULL = 100.0
private const val CALC_SIZE = "calc-size("
private const val PIXELS = "px"
private const val PERCENT = "%"
private const val DECIMALS = 4

/** A length in the forms the `style` attribute carries it: a number of px, a text the engine wrote, or a measure. */
internal object Lengths {
  /** Whether a value is `{amount, isShare}`, a length in px or a share of one of the box. */
  fun isMeasure(value: JsonValue): Boolean = value.member(IS_SHARE) is JsonBoolean

  /** Whether a value is a `calc-size()`, which works with the size a word comes to. */
  fun isCalculatedSize(value: JsonValue): Boolean = value.stringOrNull()?.startsWith(CALC_SIZE) == true

  /** So many px and so many percent of the box, or null when the length is more than that. */
  fun linearOf(value: JsonValue): Length.Linear? {
    if (isMeasure(value)) {
      val amount = value.member(AMOUNT).doubleOrNull() ?: return null
      val isShare = value.member(IS_SHARE).booleanOrNull() == true
      return Length.Linear(0.0, amount * FULL).takeIf { isShare } ?: Length.Linear(amount)
    }
    return Length.of(value) as? Length.Linear
  }

  /** A length as the style engine writes it, or null when it is none. */
  fun textOf(value: JsonValue): String? {
    val linear = linearOf(value) ?: return writtenLength(value)
    val isPixels = linear.percent == 0.0
    return when {
      isPixels -> "${plain(linear.pixels)}$PIXELS"
      linear.pixels == 0.0 -> "${plain(linear.percent)}$PERCENT"
      else -> (value as JsonString).value
    }
  }

  // A size that works with a word is no length until it is measured
  private fun writtenLength(value: JsonValue): String? =
    value.stringOrNull()?.takeIf { Length.read(it) != null && !isCalculatedSize(value) }

  /** The value of a length: a number of px, a text, or a measure. */
  fun write(
    length: Length.Linear,
    isMeasure: Boolean
  ): JsonValue {
    val isPixels = length.percent == 0.0
    val isShare = length.pixels == 0.0
    return when {
      isPixels && isMeasure -> measureOf(length.pixels, isShare = false)
      isPixels -> JsonNumber(length.pixels)
      isShare && isMeasure -> measureOf(length.percent / FULL, isShare = true)
      isShare -> JsonString("${plain(length.percent)}$PERCENT")
      else -> JsonString("calc(${plain(length.percent)}% + ${plain(length.pixels)}px)")
    }
  }

  private fun measureOf(
    amount: Double,
    isShare: Boolean
  ): JsonValue = JsonObject(mapOf(AMOUNT to JsonNumber(amount), IS_SHARE to JsonBoolean(isShare)))

  // No exponent: the readers of a length take digits alone
  fun plain(number: Double): String =
    number
      .toBigDecimal()
      .setScale(DECIMALS, RoundingMode.HALF_UP)
      .stripTrailingZeros()
      .toPlainString()
}
