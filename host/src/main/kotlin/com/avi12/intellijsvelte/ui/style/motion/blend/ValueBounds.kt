package com.avi12.intellijsvelte.ui.style.motion.blend

import com.avi12.intellijsvelte.ui.style.StyleKey
import kotlin.math.roundToInt

/** What a value of a style key can be, which a curve that overshoots does not know. */
internal object ValueBounds {
  private val wholeNumbers =
    setOf(
      StyleKey.Z_INDEX,
      StyleKey.ORDER,
      StyleKey.READING_ORDER,
      StyleKey.FONT_WEIGHT,
      StyleKey.COLUMN_COUNT,
      StyleKey.LINE_CLAMP,
      StyleKey.GRID_ROW_START,
      StyleKey.GRID_ROW_END,
      StyleKey.GRID_COLUMN_START,
      StyleKey.GRID_COLUMN_END
    )
  private val shares = setOf(StyleKey.OPACITY, StyleKey.FILL_OPACITY, StyleKey.STROKE_OPACITY)
  private val aboveZero =
    Regex("padding.*|.*([wW]idth|[hH]eight|[rR]adius|[gG]ap|[sS]ize|[bB]lur|Grow|Shrink)")
  private val layered = Regex("(background|mask)(?!Color|Border)[A-Z].*")

  fun hold(
    key: String,
    number: Double
  ): Double =
    when {
      key in shares -> number.coerceIn(0.0, 1.0)
      key in wholeNumbers -> number.roundToInt().toDouble()
      aboveZero.matches(key) -> number.coerceAtLeast(0.0)
      else -> number
    }

  /** Whether a list has one item per layer, so a short one repeats. */
  fun isLayered(key: String): Boolean = layered.matches(key)
}
