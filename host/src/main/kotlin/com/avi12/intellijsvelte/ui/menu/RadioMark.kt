package com.avi12.intellijsvelte.ui.menu

import com.intellij.ui.JBColor
import com.intellij.util.ui.GraphicsUtil
import com.intellij.util.ui.JBUI
import java.awt.Component
import java.awt.Graphics
import javax.swing.Icon

private const val SIZE = 16
private const val RING = 10
private const val DOT = 4

/** The mark of a radio item: the IDE's menus draw check marks only. */
internal class RadioMark(
  private val isSelected: Boolean
) : Icon {
  override fun getIconWidth(): Int = JBUI.scale(SIZE)

  override fun getIconHeight(): Int = JBUI.scale(SIZE)

  override fun paintIcon(
    component: Component?,
    graphics: Graphics,
    x: Int,
    y: Int
  ) {
    val canvas = graphics.create()
    GraphicsUtil.setupAAPainting(canvas)
    canvas.color = component?.foreground ?: JBColor.foreground()
    val ring = JBUI.scale(RING)
    val ringAt = JBUI.scale(SIZE - RING) / 2
    canvas.drawOval(x + ringAt, y + ringAt, ring, ring)
    if (isSelected) {
      val dot = JBUI.scale(DOT)
      val dotAt = ringAt + (ring - dot) / 2
      canvas.fillOval(x + dotAt, y + dotAt, dot + 1, dot + 1)
    }
    canvas.dispose()
  }
}
