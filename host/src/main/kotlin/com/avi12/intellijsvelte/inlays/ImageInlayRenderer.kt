package com.avi12.intellijsvelte.inlays

import com.avi12.intellijsvelte.language.images.ImageIcons
import com.avi12.intellijsvelte.language.images.ImageSource
import com.intellij.openapi.editor.Inlay
import com.intellij.openapi.editor.markup.TextAttributes
import com.intellij.util.ui.JBUI
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Rectangle
import kotlin.math.roundToInt

/** Draws one of the app's pictures inside a line, centred on it and never taller than it. */
internal class ImageInlayRenderer(
  override val item: InlayItem,
  private val image: ImageSource
) : AppInlayRenderer {
  // Fetched at each use, never kept: a drawing made before a scheme switch or a swap is not drawn after it
  private val icon get() = ImageIcons.icon(image, item.width, item.height)

  override fun calcWidthInPixels(inlay: Inlay<*>): Int =
    (icon.iconWidth * fit(inlay)).roundToInt().coerceAtLeast(1) + 2 * JBUI.scale(MARGIN)

  override fun paint(
    inlay: Inlay<*>,
    graphics: Graphics,
    targetRegion: Rectangle,
    textAttributes: TextAttributes
  ) {
    val canvas = graphics.create() as? Graphics2D ?: return
    try {
      val fit = fit(inlay)
      val top = targetRegion.y + (targetRegion.height - icon.iconHeight * fit) / 2
      canvas.translate((targetRegion.x + JBUI.scale(MARGIN)).toDouble(), top)
      canvas.scale(fit, fit)
      icon.paintIcon(inlay.editor.contentComponent, canvas, 0, 0)
    } finally {
      canvas.dispose()
    }
  }

  /** How much the picture shrinks to fit the line; 1 for one that fits. */
  private fun fit(inlay: Inlay<*>): Double {
    val lineHeight = inlay.editor.lineHeight
    val isMeasurable = lineHeight > 0 && icon.iconHeight > 0
    return (lineHeight.toDouble() / icon.iconHeight).takeIf { isMeasurable }?.coerceAtMost(1.0) ?: 1.0
  }

  private companion object {
    const val MARGIN = 2
  }
}
