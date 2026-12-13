package com.avi12.intellijsvelte.completion

import com.avi12.intellijsvelte.ide.appearance.IdeAppearance
import com.intellij.ui.scale.JBUIScale
import java.awt.Component
import java.awt.Font
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.Shape
import java.awt.font.FontRenderContext
import java.awt.geom.AffineTransform
import java.awt.geom.Rectangle2D
import javax.swing.Icon
import kotlin.math.min

/** The letters a font sample shows. */
private const val SAMPLE = "Aa"

/** The size the sample is set at before it is fitted, large enough that rounding inside the font does not show. */
private const val REFERENCE_SIZE = 100f

/**
 * The icon of a suggestion that names a font: two letters set in it, regular, all drawn at one size and centred in
 * the square whatever the font's own size, ascent and side bearings, so a list of fonts lines up. A font the
 * machine lacks falls back to the default.
 */
internal class FontSampleIcon(
  private val family: String
) : Icon {
  override fun getIconWidth(): Int = JBUIScale.scale(SIDE)

  override fun getIconHeight(): Int = JBUIScale.scale(SIDE)

  override fun paintIcon(
    component: Component?,
    graphics: Graphics,
    x: Int,
    y: Int
  ) {
    val canvas = graphics.create() as? Graphics2D ?: return
    try {
      canvas.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      canvas.setRenderingHint(RenderingHints.KEY_STROKE_CONTROL, RenderingHints.VALUE_STROKE_PURE)
      canvas.color = IdeAppearance.scheme.defaultForeground
      val box = sampleBox(x.toDouble(), y.toDouble(), iconWidth.toDouble())
      canvas.fill(fontSampleShape(Font(family, Font.PLAIN, 1), box))
    } finally {
      canvas.dispose()
    }
  }

  private companion object {
    const val SIDE = 16
  }
}

/** Where the letters go in a square of [side] at [x], [y]: as wide as it, and as tall as "Aa" is in most fonts. */
private fun sampleBox(
  x: Double,
  y: Double,
  side: Double
): Rectangle2D {
  val height = side * BOX_HEIGHT_SHARE
  return Rectangle2D.Double(x, y + (side - height) / 2, side, height)
}

/** How much of the square's height the letters may take: "Aa" is about 1.7 times as wide as tall. */
private const val BOX_HEIGHT_SHARE = 0.6

/**
 * "Aa" set in [font], regular, as one outline scaled to the largest size that fits [box] and centred in it by the
 * letters' own ink, not the font's line metrics.
 */
internal fun fontSampleShape(
  font: Font,
  box: Rectangle2D
): Shape {
  val regular = font.deriveFont(Font.PLAIN, REFERENCE_SIZE)
  val outline = regular.createGlyphVector(FontRenderContext(null, true, true), SAMPLE).outline
  val ink = outline.bounds2D
  if (ink.isEmpty) {
    return Rectangle2D.Double()
  }
  val scale = min(box.width / ink.width, box.height / ink.height)
  val placed = AffineTransform()
  placed.translate(box.centerX, box.centerY)
  placed.scale(scale, scale)
  placed.translate(-ink.centerX, -ink.centerY)
  return placed.createTransformedShape(outline)
}
