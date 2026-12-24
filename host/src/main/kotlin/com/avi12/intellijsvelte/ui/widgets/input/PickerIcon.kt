package com.avi12.intellijsvelte.ui.widgets.input

import com.avi12.intellijsvelte.ui.style.Style
import com.intellij.util.ui.JBUI
import java.awt.BasicStroke
import java.awt.Color
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Path2D
import javax.swing.JButton
import javax.swing.JComboBox

private const val HALF_WIDTH = 4
private const val HALF_HEIGHT = 2
private const val LINE_WIDTH = 1.4f

/**
 * The arrow of a combo box as `::picker-icon` styles it: in a color of its own, or not there. The theme draws the
 * arrow on a button of its own, which steps aside for this one; a change of the theme makes a new button.
 */
internal class PickerIcon(
  private val box: JComboBox<*>
) {
  private var color: Int? = null
  private var isHidden = false

  fun apply(style: Style) {
    color = style.color
    isHidden = style.isHidden
    yieldButton()
    box.repaint()
  }

  /** Paints the arrow over the box, where a stylesheet colors it. */
  fun paint(graphics: Graphics) {
    val button = yieldButton() ?: return
    val shown = color.takeUnless { isHidden } ?: return
    val pen = graphics.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = Color(shown, true)
      pen.stroke = BasicStroke(JBUI.scale(LINE_WIDTH), BasicStroke.CAP_ROUND, BasicStroke.JOIN_ROUND)
      val center = button.bounds.centerX to button.bounds.centerY
      val across = JBUI.scale(HALF_WIDTH)
      val down = JBUI.scale(HALF_HEIGHT)
      val arrow = Path2D.Double()
      arrow.moveTo(center.first - across, center.second - down)
      arrow.lineTo(center.first, center.second + down)
      arrow.lineTo(center.first + across, center.second - down)
      pen.draw(arrow)
    } finally {
      pen.dispose()
    }
  }

  private fun yieldButton(): JButton? {
    val button = box.components.filterIsInstance<JButton>().firstOrNull()
    button?.isVisible = color == null && !isHidden
    return button
  }
}
