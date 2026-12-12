package com.avi12.intellijsvelte.ui.style.effects

import java.awt.FontMetrics
import java.awt.font.FontRenderContext

/**
 * A font's metrics with another line height, the difference split above and below the letters. A Swing text view
 * places its lines and its caret by these, which is the one way to give it a line height.
 */
internal class LineMetrics(
  private val natural: FontMetrics,
  private val line: Int
) : FontMetrics(natural.font) {
  override fun getAscent(): Int = natural.ascent + Math.floorDiv(line - natural.height, 2)

  override fun getDescent(): Int = line - ascent

  override fun getLeading(): Int = 0

  override fun getHeight(): Int = line

  override fun getFontRenderContext(): FontRenderContext = natural.fontRenderContext

  override fun charWidth(codePoint: Int): Int = natural.charWidth(codePoint)

  override fun charWidth(ch: Char): Int = natural.charWidth(ch)

  override fun charsWidth(
    data: CharArray,
    off: Int,
    len: Int
  ): Int = natural.charsWidth(data, off, len)

  override fun stringWidth(text: String): Int = natural.stringWidth(text)

  override fun getWidths(): IntArray = natural.widths
}
