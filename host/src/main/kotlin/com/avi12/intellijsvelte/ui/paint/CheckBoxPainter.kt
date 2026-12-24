package com.avi12.intellijsvelte.ui.paint

import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Path2D
import java.awt.geom.RoundRectangle2D
import javax.swing.AbstractButton
import javax.swing.Icon
import javax.swing.JCheckBox
import javax.swing.plaf.basic.BasicCheckBoxUI

private const val SIZE = 16
private const val CORNER = 3
private const val TICK_WIDTH = 2f
private const val HALF = 0.5f

// The three points of the tick, in the box's 16 units
private val TICK = listOf(4f to 8.5f, 7f to 11.5f, 12f to 5f)
private val BOX_SELECTED = JBColor.namedColor("Checkbox.Background.Selected", JBColor(0x3574F0, 0x3574F0))

/** The box of a check box in the accent color: a filled square with a tick when selected, an outline when not. */
private class AccentIcon(
  private val accent: Color,
  private val mark: Color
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
      val corner = JBUI.scale(CORNER) * 2f
      val box = RoundRectangle2D.Float(x + HALF, y + HALF, size, size, corner, corner)
      val isEnabled = button.isEnabled
      if (button.model.isSelected) {
        pen.color = accent.takeIf { isEnabled } ?: MARK_DISABLED
        pen.fill(box)
        tick(pen, x, y)
        return
      }
      pen.color = MARK_LINE.takeIf { isEnabled } ?: MARK_DISABLED
      pen.draw(box)
    } finally {
      pen.dispose()
    }
  }

  private fun tick(
    pen: Graphics2D,
    x: Int,
    y: Int
  ) {
    val unit = iconWidth / SIZE.toFloat()
    pen.color = mark
    pen.stroke = BasicStroke(TICK_WIDTH * unit, BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND)
    val path = Path2D.Float()
    TICK.forEachIndexed { index, (across, down) ->
      val px = x + across * unit
      val py = y + down * unit
      val isFirstPoint = index == 0
      if (isFirstPoint) {
        path.moveTo(px, py)
      } else {
        path.lineTo(px, py)
      }
    }
    pen.draw(path)
  }
}

private class AccentCheckBoxUI(
  private val accentIcon: Icon
) : BasicCheckBoxUI() {
  override fun getDefaultIcon() = accentIcon
}

/**
 * Swaps a check box between the theme's look, one whose box has the accent color or whose tick has a color, and one with
 * no mark at all.
 */
internal object CheckBoxPainter {
  fun apply(
    box: JCheckBox,
    accent: Int?,
    mark: Int? = null,
    isBare: Boolean = false
  ) {
    val isDefaultLook = accent == null && mark == null && !isBare
    if (isDefaultLook) {
      if (box.ui is AccentCheckBoxUI) {
        box.updateUI()
      }
      return
    }
    val icon = NoMark.takeIf { isBare } ?: AccentIcon(accent.orElse(BOX_SELECTED), mark.orElse(Color.WHITE))
    box.ui = AccentCheckBoxUI(icon)
    box.isOpaque = false
    box.repaint()
  }

  private fun Int?.orElse(themed: Color): Color = this?.let { Color(it, true) } ?: themed
}
