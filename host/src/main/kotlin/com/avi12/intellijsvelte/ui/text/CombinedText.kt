package com.avi12.intellijsvelte.ui.text

import java.awt.Color
import java.awt.Graphics2D

/** `text-combine-upright: all`: a short text that runs across inside a vertical one, in the square of one letter. */
internal class CombinedText(
  private val text: DrawnText,
  private val square: Double
) : DrawnText by text {
  // A longer text is drawn narrower, never wider
  private val scale = (square / text.naturalWidth.coerceAtLeast(1.0)).coerceAtMost(1.0)
  override val naturalWidth = maxOf(square, text.naturalHeight)
  override val narrowestWidth = naturalWidth
  override val naturalHeight = square

  override fun heightAt(width: Double): Double = square

  override fun isCutAt(width: Double): Boolean = false

  override fun paint(
    g: Graphics2D,
    width: Double,
    height: Double,
    color: Color
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.translate((width - text.naturalWidth * scale) / 2, (height - text.naturalHeight) / 2)
      pen.scale(scale, 1.0)
      text.paint(pen, text.naturalWidth, text.naturalHeight, color)
    } finally {
      pen.dispose()
    }
  }
}
