package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.style.SideBorder
import com.avi12.intellijsvelte.ui.style.SideBorders
import com.intellij.ui.JBColor
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Graphics2D
import java.awt.Rectangle

/** Borders whose sides differ: each a straight band along its edge. */
internal object SidePainter {
  fun paint(
    pen: Graphics2D,
    sides: SideBorders,
    box: Rectangle
  ) {
    fun band(
      side: SideBorder,
      area: (Int) -> Rectangle
    ) {
      val thickness = JBUI.scale(side.width ?: 0)
      val isThickness = thickness <= 0
      if (isThickness) {
        return
      }
      pen.color = side.color?.let { Color(it, true) } ?: JBColor.border()
      pen.fill(area(thickness))
    }

    band(sides.top) { Rectangle(box.x, box.y, box.width, it) }
    band(sides.bottom) { Rectangle(box.x, box.y + box.height - it, box.width, it) }
    band(sides.left) { Rectangle(box.x, box.y, it, box.height) }
    band(sides.right) { Rectangle(box.x + box.width - it, box.y, it, box.height) }
  }
}
