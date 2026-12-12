package com.avi12.intellijsvelte.inlays

import com.intellij.openapi.editor.Inlay
import com.intellij.openapi.editor.markup.TextAttributes
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Graphics
import java.awt.Rectangle

/** Draws a square of a colour inside a line, outlined in the editor's text colour; a theme colour follows the theme. */
internal class ColorInlayRenderer(
  override val item: InlayItem,
  private val color: Color
) : AppInlayRenderer {
  private fun side(inlay: Inlay<*>): Int = (inlay.editor.lineHeight - 2 * JBUI.scale(MARGIN)).coerceAtLeast(1)

  override fun calcWidthInPixels(inlay: Inlay<*>): Int = side(inlay) + 2 * JBUI.scale(MARGIN)

  override fun paint(
    inlay: Inlay<*>,
    graphics: Graphics,
    targetRegion: Rectangle,
    textAttributes: TextAttributes
  ) {
    val side = side(inlay)
    val left = targetRegion.x + JBUI.scale(MARGIN)
    val top = targetRegion.y + (targetRegion.height - side) / 2
    graphics.color = color
    graphics.fillRect(left, top, side, side)
    graphics.color = inlay.editor.colorsScheme.defaultForeground
    graphics.drawRect(left, top, side - 1, side - 1)
  }

  private companion object {
    const val MARGIN = 3
  }
}
