package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.ide.appearance.IdeAppearance
import com.intellij.ui.scale.JBUIScale
import java.awt.Component
import java.awt.Font
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import javax.swing.Icon

/** The icon of a suggestion that names a font: two letters set in it. A font the machine lacks falls back to the default. */
internal class FontSampleIcon(
  private val family: String
) : Icon {
  override fun getIconWidth(): Int = JBUIScale.scale(WIDTH)

  override fun getIconHeight(): Int = JBUIScale.scale(HEIGHT)

  override fun paintIcon(
    component: Component?,
    graphics: Graphics,
    x: Int,
    y: Int
  ) {
    val canvas = graphics.create() as? Graphics2D ?: return
    try {
      canvas.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON)
      canvas.font = Font(family, Font.PLAIN, 1).deriveFont(JBUIScale.scale(FONT_SIZE))
      canvas.color = IdeAppearance.scheme.defaultForeground
      val metrics = canvas.fontMetrics
      val left = x + (iconWidth - metrics.stringWidth(SAMPLE)) / 2
      val baseline = y + (iconHeight - metrics.height) / 2 + metrics.ascent
      canvas.drawString(SAMPLE, left, baseline)
    } finally {
      canvas.dispose()
    }
  }

  private companion object {
    const val SAMPLE = "Aa"
    const val WIDTH = 22
    const val HEIGHT = 16
    const val FONT_SIZE = 13f
  }
}
