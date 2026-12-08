package com.avi12.intellijsvelte.ui.widgets.canvas.paint

import java.awt.Font
import java.awt.GraphicsEnvironment
import java.awt.Shape
import java.awt.font.FontRenderContext
import java.awt.font.TextAttribute
import java.awt.font.TextLayout
import java.awt.geom.AffineTransform
import java.awt.geom.Point2D
import java.awt.geom.Rectangle2D
import java.text.AttributedString

private const val HANGING_SHARE = 0.8f
private const val SMALL_CAP_SHARE = 0.75f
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

/** [text] laid out in the font and text settings of [state]; it must not be empty. */
private fun layoutOf(
  text: String,
  state: PaintState
): TextLayout {
  val style = state.textStyle
  val isSmallCaps = style.caps in SMALL_CAPS
  val isAllCaps = style.caps in ALL_SMALL_CAPS
  val shown = text.uppercase().takeIf { isSmallCaps && text.uppercase().length == text.length } ?: text
  val size = state.font.size2D
  val styled = AttributedString(shown)
  val direction = TextAttribute.RUN_DIRECTION_RTL.takeIf { style.isRightToLeft } ?: TextAttribute.RUN_DIRECTION_LTR
  styled.addAttribute(TextAttribute.RUN_DIRECTION, direction)
  // A font attribute hides every other one, so spacing and size are the font's own: one font for each kind of letter
  val fonts = HashMap<Pair<Boolean, Boolean>, Font>()
  text.forEachIndexed { index, character ->
    val isSpace = character == ' '
    val isShrunk = isSmallCaps && (isAllCaps || character.isLowerCase())
    val font =
      fonts.getOrPut(isSpace to isShrunk) {
        val own = size.times(SMALL_CAP_SHARE).takeIf { isShrunk } ?: size
        val spacing = style.letterSpacing + (style.wordSpacing.takeIf { isSpace } ?: 0f)
        state.font.deriveFont(style.attributes() + (TextAttribute.TRACKING to spacing / own)).deriveFont(own)
      }
    styled.addAttribute(TextAttribute.FONT, font, index, index + 1)
  }
  return TextLayout(styled.iterator, MEASURE_CONTEXT)
}

/** Where the left end of the alphabetic baseline lies, counted from the point a text of [width] is drawn at. */
private fun anchorOf(
  layout: TextLayout,
  state: PaintState,
  width: Double
): Point2D.Double {
  val isRightToLeft = state.textStyle.isRightToLeft
  val atStart = width.takeIf { isRightToLeft } ?: 0.0
  val left =
    when (state.textAlign) {
      TextAlign.LEFT -> 0.0
      TextAlign.RIGHT -> -width
      TextAlign.START -> -atStart
      TextAlign.END -> atStart - width
      TextAlign.CENTER -> -width / 2
    }
  val rise =
    when (state.textBaseline) {
      TextBaseline.ALPHABETIC -> 0f
      TextBaseline.TOP -> layout.ascent
      TextBaseline.HANGING -> layout.ascent * HANGING_SHARE
      TextBaseline.MIDDLE -> (layout.ascent - layout.descent) / 2
      TextBaseline.IDEOGRAPHIC, TextBaseline.BOTTOM -> -layout.descent
    }
  return Point2D.Double(left, rise.toDouble())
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
  val layout = layoutOf(text, state)
  val advance = layout.advance.toDouble()
  val isSqueezed = maxWidth >= 0 && advance > maxWidth
  val squeeze = (maxWidth / advance).takeIf { isSqueezed } ?: 1.0
  val anchor = anchorOf(layout, state, advance * squeeze)
  val place = AffineTransform.getTranslateInstance(x + anchor.x, y + anchor.y)
  place.scale(squeeze, 1.0)
  return layout.getOutline(place)
}

/** The values of the web's `TextMetrics` for [text] under the settings of [state]. */
internal fun measureText(
  text: String,
  state: PaintState
): Map<String, Float> {
  val isEmpty = text.isEmpty()
  val layout = layoutOf(" ".takeIf { isEmpty } ?: text, state)
  val width = layout.advance.takeUnless { isEmpty } ?: 0f
  val anchor = anchorOf(layout, state, width.toDouble())
  val bounds = layout.bounds.takeUnless { isEmpty } ?: Rectangle2D.Float()
  val line = state.font.getLineMetrics(text, MEASURE_CONTEXT)
  // Down from the text baseline the settings name to the alphabetic one
  val down = anchor.y.toFloat()
  return mapOf(
    "width" to width,
    "actualBoundingBoxLeft" to -(anchor.x + bounds.minX).toFloat(),
    "actualBoundingBoxRight" to (anchor.x + bounds.maxX).toFloat(),
    "actualBoundingBoxAscent" to -(down + bounds.minY.toFloat()),
    "actualBoundingBoxDescent" to down + bounds.maxY.toFloat(),
    "fontBoundingBoxAscent" to line.ascent - down,
    "fontBoundingBoxDescent" to line.descent + down,
    "emHeightAscent" to line.ascent - down,
    "emHeightDescent" to line.descent + down,
    "alphabeticBaseline" to -down,
    "hangingBaseline" to line.ascent * HANGING_SHARE - down,
    "ideographicBaseline" to -line.descent - down
  )
}
