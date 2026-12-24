package com.avi12.intellijsvelte.ui.paint.box

import com.avi12.intellijsvelte.ui.style.box.BorderLine
import com.avi12.intellijsvelte.ui.style.box.Borders
import com.avi12.intellijsvelte.ui.style.box.BoxColor
import com.avi12.intellijsvelte.ui.style.box.LineStyle
import com.avi12.intellijsvelte.ui.style.effects.Outline
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Graphics2D

/** The width of the IDE's focus ring in CSS pixels, which an `auto` outline is. */
private const val FOCUS_RING = 2.0

/** Draws a line around a box that takes no room. */
internal object OutlinePainter {
  /** [text] is the color of the element's text, which an outline with no color takes. */
  fun paint(
    g: Graphics2D,
    frame: BoxFrame,
    outline: Outline,
    text: Color
  ) {
    val isRing = outline.style == LineStyle.AUTO
    val width = FOCUS_RING.takeIf { isRing } ?: outline.width
    val ring =
      JBUI.CurrentTheme.Focus
        .focusColor()
        .takeIf { isRing }
    val color = outline.color?.let { Color(it, true) } ?: ring ?: text
    val line = BorderLine(width, LineStyle.SOLID.takeIf { isRing } ?: outline.style, BoxColor.CURRENT)
    val box = frame.box.grown(scaled(outline.offset) + lineWidth(width))
    val pen = g.create() as Graphics2D
    try {
      BorderPainter(pen, box, Borders(line, line, line, line)) { color }.paint()
    } finally {
      pen.dispose()
    }
  }
}
