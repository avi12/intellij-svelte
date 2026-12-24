package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.LineStyle
import java.awt.Color

private const val SHADE = 0.55
private const val FULL = 255
private const val DARKEST = 85
private const val LIFT = 80

/** The two tones of a line that looks carved or raised. */
internal data class Tones(
  val dark: Color,
  val light: Color
) {
  companion object {
    /** A color too dark to have a darker tone gives a lighter one instead, so both can be told apart. */
    fun of(color: Color): Tones {
      val isDarkest = maxOf(color.red, color.green, color.blue) < DARKEST
      if (isDarkest) {
        val lifted = Color(color.red + LIFT, color.green + LIFT, color.blue + LIFT, color.alpha)
        return Tones(color, lifted)
      }
      return Tones(shaded(color), color)
    }

    private fun shaded(color: Color) =
      Color(
        (color.red * SHADE).toInt().coerceIn(0, FULL),
        (color.green * SHADE).toInt().coerceIn(0, FULL),
        (color.blue * SHADE).toInt().coerceIn(0, FULL),
        color.alpha
      )
  }
}

/** The colors of the outer and the inner half of a side, by its style: light falls from the top left. */
internal fun halvesOf(
  style: LineStyle,
  color: Color,
  isTopOrLeft: Boolean
): Pair<Color, Color> {
  val tones = Tones.of(color)
  val sunken = tones.dark.takeIf { isTopOrLeft } ?: tones.light
  val raised = tones.light.takeIf { isTopOrLeft } ?: tones.dark
  return when (style) {
    LineStyle.INSET -> sunken to sunken
    LineStyle.OUTSET -> raised to raised
    LineStyle.GROOVE -> sunken to raised
    LineStyle.RIDGE -> raised to sunken
    else -> color to color
  }
}
