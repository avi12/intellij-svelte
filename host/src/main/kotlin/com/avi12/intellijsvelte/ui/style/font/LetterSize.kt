package com.avi12.intellijsvelte.ui.style.font

import com.avi12.intellijsvelte.ui.style.text.SizeAdjust
import java.awt.Font
import java.awt.font.FontRenderContext
import java.util.concurrent.ConcurrentHashMap

private const val MEASURED_SIZE = 200f

/** How large the letters of a font are beside its size, for `font-size-adjust` and the edges of `text-box-trim`. */
internal object LetterSize {
  private val context = FontRenderContext(null, true, true)
  private val measured by lazy { ConcurrentHashMap<Pair<String, String>, Double>() }

  /** The share of the font's size a measure takes: `ex-height`, `cap-height`, `ch-width`, `ic-width` or `ic-height`. */
  fun ratioOf(
    font: Font,
    metric: String
  ): Double =
    measured.computeIfAbsent("${font.fontName} ${font.style}" to metric) {
      measure(font.deriveFont(MEASURED_SIZE), metric) / MEASURED_SIZE
    }

  /** The size at which the letters of [font] have the measure asked for. */
  fun adjusted(
    font: Font,
    adjust: SizeAdjust
  ): Font {
    // `from-font` is the measure of the text's own font, which is known only to the letters of another one
    val wanted = adjust.ratio ?: return font
    val own = ratioOf(font, adjust.metric)
    return font.takeIf { own <= 0 } ?: font.deriveFont((font.size2D * wanted / own).toFloat())
  }

  private fun measure(
    font: Font,
    metric: String
  ): Double =
    when (metric) {
      "cap-height" -> heightOf(font, "H")
      "ch-width" -> font.getStringBounds("0", context).width
      "ic-width", "ic-height" -> font.getStringBounds("水", context).width
      else -> heightOf(font, "x")
    }

  private fun heightOf(
    font: Font,
    letter: String
  ): Double = -font.createGlyphVector(context, letter).visualBounds.minY
}
