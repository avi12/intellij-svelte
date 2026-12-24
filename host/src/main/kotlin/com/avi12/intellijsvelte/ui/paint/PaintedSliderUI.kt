package com.avi12.intellijsvelte.ui.paint

import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Dimension
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Ellipse2D
import java.awt.geom.RoundRectangle2D
import javax.swing.JSlider
import javax.swing.plaf.basic.BasicSliderUI

private const val TRACK_HEIGHT = 4f
private const val THUMB = 14

private val TRACK = JBColor.namedColor("Slider.trackColor", JBColor(0xC9CCD6, 0x5A5D63))

/** A slider whose filled part and thumb are the accent color. */
internal class PaintedSliderUI(
  slider: JSlider
) : BasicSliderUI(slider) {
  var accent: Color = TRACK

  override fun getThumbSize() = Dimension(JBUI.scale(THUMB), JBUI.scale(THUMB))

  override fun paintTicks(g: Graphics) = Unit

  override fun paintFocus(g: Graphics) = Unit

  override fun paintTrack(g: Graphics) =
    drawn(g) { pen ->
      val height = JBUI.scale(TRACK_HEIGHT)
      val top = trackRect.y + (trackRect.height - height) / 2
      val reached = thumbRect.x + thumbRect.width / 2
      val end = trackRect.x + trackRect.width
      val isFilledFromEnd = !slider.componentOrientation.isLeftToRight

      fun bar(
        from: Int,
        to: Int,
        color: Color
      ) {
        pen.color = color
        pen.fill(RoundRectangle2D.Float(from.toFloat(), top, (to - from).toFloat(), height, height, height))
      }
      bar(trackRect.x, end, TRACK)
      val color = accent.takeIf { slider.isEnabled } ?: MARK_DISABLED
      if (isFilledFromEnd) {
        bar(reached, end, color)
      } else {
        bar(trackRect.x, reached, color)
      }
    }

  override fun paintThumb(g: Graphics) =
    drawn(g) { pen ->
      pen.color = accent.takeIf { slider.isEnabled } ?: MARK_DISABLED
      val place = thumbRect
      pen.fill(
        Ellipse2D.Float(place.x.toFloat(), place.y.toFloat(), place.width.toFloat(), place.height.toFloat())
      )
    }

  private fun drawn(
    g: Graphics,
    paint: (Graphics2D) -> Unit
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      paint(pen)
    } finally {
      pen.dispose()
    }
  }
}

/** Swaps a slider between the theme's look and one in the accent color. */
internal object SliderPainter {
  fun apply(
    slider: JSlider,
    accent: Int?
  ) {
    val painted = slider.ui as? PaintedSliderUI
    val isDefaultLook = accent == null
    val isPainted = painted != null
    if (isDefaultLook) {
      if (isPainted) {
        slider.updateUI()
      }
      return
    }
    val ui = painted ?: PaintedSliderUI(slider).also { slider.ui = it }
    ui.accent = Color(accent, true)
    slider.repaint()
  }
}
