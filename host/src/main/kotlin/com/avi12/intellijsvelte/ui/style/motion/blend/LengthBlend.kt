package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.json.JsonString
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.ui.style.length.Length

private const val NUMBER = "-?[0-9]*\\.?[0-9]+(?:[eE]-?[0-9]+)?"

/**
 * Between two texts that hold a number and its unit (`50%`, `2fr`, `90deg`), and between two lengths of any form: px
 * as a number, a percentage, or what the style engine left of a `calc()`.
 */
internal object LengthBlend {
  private val measured = Regex("($NUMBER)([a-z%]*)")

  fun blend(
    from: JsonValue,
    to: JsonValue,
    mix: Mix,
  ): JsonValue? = sameUnit(from, to, mix) ?: length(from, to, mix)

  /** Two lengths added, or null when one is none. */
  fun sum(
    first: JsonValue,
    second: JsonValue,
  ): JsonValue? {
    val start = Lengths.linearOf(first)
    val end = Lengths.linearOf(second)
    val isLinear = start != null && end != null
    if (isLinear) {
      return Lengths.write(
        Length.Linear(start.pixels + end.pixels, start.percent + end.percent),
        Lengths.isMeasure(first),
      )
    }
    return JsonString(
      "calc(1 * ${Lengths.textOf(first) ?: return null} + 1 * ${Lengths.textOf(second) ?: return null})",
    )
  }

  /** Whether a value is a length or a percentage, or a calculation of both. */
  fun isLength(value: JsonValue): Boolean = Lengths.textOf(value) != null

  /** Between two lengths, one of them a measure, which a mix of px and shares is not. */
  fun measure(
    from: JsonValue,
    to: JsonValue,
    mix: Mix,
  ): JsonValue? {
    val mixed = length(from, to, mix) ?: return null
    return Lengths.linearOf(mixed)?.let { Lengths.write(it, isMeasure = true) } ?: mixed
  }

  private fun sameUnit(
    from: JsonValue,
    to: JsonValue,
    mix: Mix,
  ): JsonValue? {
    val (start, unit) = unitOf(from) ?: return null
    val (end, endUnit) = unitOf(to) ?: return null
    return JsonString("${Lengths.plain(mix.number(start, end))}$unit").takeIf { unit == endUnit }
  }

  private fun unitOf(value: JsonValue): Pair<Double, String>? {
    val (number, unit) = measured.matchEntire((value as? JsonString)?.value ?: return null)?.destructured ?: return null
    return number.toDouble() to unit
  }

  private fun length(
    from: JsonValue,
    to: JsonValue,
    mix: Mix,
  ): JsonValue? {
    val start = Lengths.linearOf(from)
    val end = Lengths.linearOf(to)
    val isLinear = start != null && end != null
    if (isLinear) {
      return Lengths.write(
        Length.Linear(mix.number(start.pixels, end.pixels), mix.number(start.percent, end.percent)),
        isMeasure = false,
      )
    }
    val first = Lengths.textOf(from) ?: return null
    val last = Lengths.textOf(to) ?: return null
    return JsonString("calc(${Lengths.plain(1 - mix.share)} * $first + ${Lengths.plain(mix.share)} * $last)")
  }
}
