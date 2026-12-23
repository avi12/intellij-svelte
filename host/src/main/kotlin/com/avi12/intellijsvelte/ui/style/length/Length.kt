package com.avi12.intellijsvelte.ui.style.length

import com.avi12.intellijsvelte.json.JsonNumber
import com.avi12.intellijsvelte.json.JsonValue
import com.avi12.intellijsvelte.json.stringOrNull

private const val FULL = 100.0
private const val PIXELS = "px"
private const val PERCENT = "%"
private const val SUM = "calc"

/** What a length is measured against, in the unit the answer is wanted in. */
internal class LengthBasis(
  /** What 100% is, or null while nothing is known to take a share of. */
  val whole: Double? = null,
  /** How long one CSS pixel is. */
  val pixel: Double = 1.0,
  /** Answers a function only the layout can (`anchor(--tip bottom)`). */
  val call: (CssCall) -> Double? = { null }
)

/**
 * A CSS length that may take a share of a box: what `top: calc(50% - 10px)` and a track's `min(100%, 320px)` say, in the
 * one form the engine writes (`LengthPercentage` in the style engine).
 */
internal sealed interface Length {
  /** How long it is, or null when it needs something [basis] does not know. */
  fun on(basis: LengthBasis): Double?

  data class Linear(
    val pixels: Double,
    val percent: Double = 0.0
  ) : Length {
    override fun on(basis: LengthBasis): Double? {
      val isFixed = percent == 0.0
      if (isFixed) {
        return pixels * basis.pixel
      }
      return basis.whole?.let { pixels * basis.pixel + it * percent / FULL }
    }
  }

  /** A plain number inside a function, which no pixel scales. */
  data class Factor(
    val amount: Double
  ) : Length {
    override fun on(basis: LengthBasis) = amount
  }

  data class Sum(
    val parts: List<Pair<Double, Length>>
  ) : Length {
    override fun on(basis: LengthBasis) =
      parts.map { it.second }.allOn(basis)?.let { amounts ->
        parts.indices.sumOf { parts[it].first * amounts[it] }
      }
  }

  /** A math function that waits for a share: `min(100%, 320px)`. */
  data class Worked(
    val function: LengthFunction,
    val items: List<Length>
  ) : Length {
    override fun on(basis: LengthBasis) = items.allOn(basis)?.let(function.work)?.takeIf { it.isFinite() }
  }

  data class Asked(
    val call: CssCall
  ) : Length {
    override fun on(basis: LengthBasis) = basis.call(call)
  }

  companion object {
    /** A number of CSS pixels, or the text the engine writes for what needs a box; null for anything else. */
    fun of(json: JsonValue): Length? =
      (json as? JsonNumber)?.let { Linear(it.value) } ?: json.stringOrNull()?.let(::read)

    fun read(text: String): Length? {
      val call = text.callOrNull() ?: return simple(text)
      val isSum = call.name == SUM
      if (isSum) {
        return sum(call.argument)
      }
      val function = LengthFunction.named(call.name) ?: return Asked(call)
      val items = call.arguments.map { simpleNumber(it) ?: read(it) ?: return null }
      return Worked(function, items).takeIf { items.isNotEmpty() }
    }

    private fun simple(text: String): Length? {
      val pixels = text.removeSuffix(PIXELS).takeIf { it != text }?.toDoubleOrNull()
      val percent = text.removeSuffix(PERCENT).takeIf { it != text }?.toDoubleOrNull()
      return pixels?.let { Linear(it) } ?: percent?.let { Linear(0.0, it) }
    }

    private fun simpleNumber(text: String): Length? = text.toDoubleOrNull()?.let(::Factor)

    // The engine writes every sum as parts with a `+` between, and a factor before what it scales
    private fun sum(text: String): Length? {
      val parts =
        text.splitTop('+').map { part ->
          val factors = part.splitTop('*')
          val factor = factors.first().toDoubleOrNull().takeIf { factors.size > 1 } ?: 1.0
          read(factors.last())?.let { factor to it } ?: return null
        }
      val linear = parts.map { (factor, length) -> (length as? Linear)?.let { factor to it } ?: return Sum(parts) }
      return Linear(
        linear.sumOf { (factor, length) -> factor * length.pixels },
        linear.sumOf { (factor, length) -> factor * length.percent }
      )
    }

    private fun List<Length>.allOn(basis: LengthBasis): List<Double>? = map { it.on(basis) ?: return null }
  }
}
