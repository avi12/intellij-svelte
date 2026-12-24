package com.avi12.intellijsvelte.ui.paint.box

import com.intellij.util.ui.JBUI
import java.awt.Graphics2D
import kotlin.math.hypot
import kotlin.math.roundToInt

/** CSS pixels in the pixels of a component. */
internal fun scaled(pixels: Double): Double = JBUI.scale(pixels.toFloat()).toDouble()

/** How wide a line is in the pixels of a component: whole ones, so it stays sharp, and never none. */
internal fun lineWidth(width: Double): Int {
  val isMissing = width <= 0
  return 0.takeIf { isMissing } ?: scaled(width).roundToInt().coerceAtLeast(1)
}

/** How many device pixels one pixel of a component is where [g] draws. */
internal fun densityOf(g: Graphics2D): Double {
  val place = g.transform
  return hypot(place.scaleX, place.shearY).coerceAtLeast(1.0)
}
