package com.avi12.intellijsvelte.ui.paint

import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Ellipse2D
import javax.swing.AbstractButton
import javax.swing.Icon
import javax.swing.JRadioButton
import javax.swing.plaf.basic.BasicRadioButtonUI

private const val SIZE = 16
private const val DOT = 6f
private const val HALF = 0.5f

/** The mark of a radio in the accent color: a filled disc with a light dot when chosen, a ring when not. */
private class AccentDisc(
  private val accent: Color
) : Icon {
  override fun getIconWidth() = JBUI.scale(SIZE)

  override fun getIconHeight() = JBUI.scale(SIZE)

  override fun paintIcon(
    c: Component?,
    g: Graphics,
    x: Int,
    y: Int
  ) {
    val button = c as? AbstractButton ?: return
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      val size = iconWidth - 1f
      val disc = Ellipse2D.Float(x + HALF, y + HALF, size, size)
      val isEnabled = button.isEnabled
      if (!button.model.isSelected) {
        pen.color = MARK_LINE.takeIf { isEnabled } ?: MARK_DISABLED
        pen.draw(disc)
        return
      }
      pen.color = accent.takeIf { isEnabled } ?: MARK_DISABLED
      pen.fill(disc)
      pen.color = Color(readableOn(pen.color.rgb), true)
      val dot = JBUI.scale(DOT)
      val inset = (iconWidth - dot) / 2
      pen.fill(Ellipse2D.Float(x + inset, y + inset, dot, dot))
    } finally {
      pen.dispose()
    }
  }
}

private class MarkedRadioUI(
  private val mark: Icon
) : BasicRadioButtonUI() {
  override fun getDefaultIcon() = mark
}

/** Swaps a radio between the theme's look, one whose mark is the accent color, and one with no mark. */
internal object RadioPainter {
  fun apply(
    radio: JRadioButton,
    accent: Int?,
    isBare: Boolean
  ) {
    val isDefaultLook = accent == null && !isBare
    if (isDefaultLook) {
      if (radio.ui is MarkedRadioUI) {
        radio.updateUI()
      }
      return
    }
    radio.ui = MarkedRadioUI(NoMark.takeIf { isBare } ?: AccentDisc(Color(accent ?: 0, true)))
    radio.isOpaque = false
    radio.repaint()
  }
}
