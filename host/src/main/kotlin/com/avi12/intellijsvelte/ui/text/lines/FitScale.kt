package com.avi12.intellijsvelte.ui.text.lines

import com.avi12.intellijsvelte.ui.style.text.TextFit

/** `text-fit`: how much larger or smaller the letters of each line are drawn for it to fill the width. */
internal class FitScale(
  private val fit: TextFit?,
  private val width: Double?
) {
  fun of(widths: List<Double>): List<Double> {
    val widest = widths.max()
    return widths.map { scaleOf(it.takeIf { fit?.isPerLine == true } ?: widest) }
  }

  private fun scaleOf(natural: Double): Double {
    val isFitted = fit != null && width != null && natural > 0 && width > 0
    if (!isFitted) {
      return 1.0
    }
    val scale = width / natural
    if (fit.isGrowing) {
      return scale.coerceIn(1.0, fit.limit?.coerceAtLeast(1.0) ?: Double.MAX_VALUE)
    }
    return scale.coerceIn(fit.limit?.coerceIn(0.0, 1.0) ?: 0.0, 1.0)
  }
}
