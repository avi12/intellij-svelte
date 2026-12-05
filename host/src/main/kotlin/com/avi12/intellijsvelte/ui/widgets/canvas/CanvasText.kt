package com.avi12.intellijsvelte.ui.widgets.canvas

import java.awt.Font
import java.awt.GraphicsEnvironment
import java.awt.Shape
import java.awt.font.FontRenderContext
import java.awt.font.TextLayout
import java.awt.geom.AffineTransform

private const val HANGING_SHARE = 0.8f
private val GENERIC =
  mapOf(
    "sans-serif" to Font.SANS_SERIF,
    "serif" to Font.SERIF,
    "monospace" to Font.MONOSPACED,
    "system-ui" to Font.DIALOG
  )
private val INSTALLED: Set<String> by lazy {
  GraphicsEnvironment.getLocalGraphicsEnvironment().availableFontFamilyNames.toSet()
}
internal val MEASURE_CONTEXT = FontRenderContext(null, true, true)

/** The first family of a list that this machine has, at the size asked. */
internal fun fontOf(
  families: String,
  isBold: Boolean,
  isItalic: Boolean,
  size: Float
): Font {
  val family =
    families.split(',').firstNotNullOfOrNull { name -> GENERIC[name] ?: name.takeIf { it in INSTALLED } }
      ?: Font.SANS_SERIF
  val bold = Font.BOLD.takeIf { isBold } ?: Font.PLAIN
  val italic = Font.ITALIC.takeIf { isItalic } ?: Font.PLAIN
  return Font(family, bold or italic, 1).deriveFont(size)
}

/** The outline of [text] placed as `fillText` places it, squeezed into [maxWidth] when that is not negative. */
internal fun textOutline(
  text: String,
  state: PaintState,
  x: Double,
  y: Double,
  maxWidth: Double
): Shape? {
  if (text.isEmpty()) {
    return null
  }
  val layout = TextLayout(text, state.font, MEASURE_CONTEXT)
  val advance = layout.advance.toDouble()
  val isSqueezed = maxWidth >= 0 && advance > maxWidth
  val squeeze = (maxWidth / advance).takeIf { isSqueezed } ?: 1.0
  val width = advance * squeeze
  val left =
    when (state.textAlign) {
      TextAlign.START, TextAlign.LEFT -> x
      TextAlign.END, TextAlign.RIGHT -> x - width
      TextAlign.CENTER -> x - width / 2
    }
  val rise =
    when (state.textBaseline) {
      TextBaseline.ALPHABETIC -> 0f
      TextBaseline.TOP -> layout.ascent
      TextBaseline.HANGING -> layout.ascent * HANGING_SHARE
      TextBaseline.MIDDLE -> (layout.ascent - layout.descent) / 2
      TextBaseline.IDEOGRAPHIC, TextBaseline.BOTTOM -> -layout.descent
    }
  val place = AffineTransform.getTranslateInstance(left, y + rise)
  place.scale(squeeze, 1.0)
  return layout.getOutline(place)
}

/** The values of the web's `TextMetrics` for [text]. */
internal fun measureText(
  text: String,
  font: Font
): Map<String, Float> {
  val line = font.getLineMetrics(text, MEASURE_CONTEXT)
  val layout = text.takeIf { it.isNotEmpty() }?.let { TextLayout(it, font, MEASURE_CONTEXT) }
  val bounds = layout?.bounds
  return mapOf(
    "width" to (layout?.advance ?: 0f),
    "actualBoundingBoxAscent" to (bounds?.let { -it.y.toFloat() } ?: 0f),
    "actualBoundingBoxDescent" to (bounds?.let { (it.y + it.height).toFloat() } ?: 0f),
    "fontBoundingBoxAscent" to line.ascent,
    "fontBoundingBoxDescent" to line.descent
  )
}
