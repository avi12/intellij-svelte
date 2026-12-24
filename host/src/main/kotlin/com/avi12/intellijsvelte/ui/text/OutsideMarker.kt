package com.avi12.intellijsvelte.ui.text

import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.style.Part
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.font.TextFonts
import com.intellij.DynamicBundle
import java.awt.Graphics2D
import javax.swing.JComponent

/** The mark of a list item that stands before its box, where the panel around it leaves room: its style and its text. */
internal data class OutsideMarker(
  val style: Style
) {
  /** Draws the mark beside [child], on the baseline of its first line, in the coordinates of the panel. */
  fun paint(
    g: Graphics2D,
    child: JComponent
  ) {
    val text = textFor(child, g)
    val isLeft = child.componentOrientation.isLeftToRight
    val left = (child.x - text.naturalWidth).takeIf { isLeft } ?: (child.x + child.width).toDouble()
    val baseline = text.baselineAt(text.naturalWidth, isLast = false) ?: 0.0
    val own = Measures().baselineOf(child, child.width, child.height, isLast = false) ?: baseline.toInt()
    val pen = g.create() as Graphics2D
    try {
      TextRoom.prepare(pen)
      pen.translate(left, child.y + own - baseline)
      text.paint(pen, text.naturalWidth, text.naturalHeight, child.foreground)
    } finally {
      pen.dispose()
    }
  }

  // The mark is generated content of a text that has nothing else
  private fun textFor(
    child: JComponent,
    g: Graphics2D
  ): StyledText {
    val font = TextFonts.derive(child.font ?: g.font, style)
    val height = child.getFontMetrics(font).height.toDouble()
    val shown = Style(parts = mapOf(Part.BEFORE to style))
    val source = TextSource("", shown, font, height, DynamicBundle.getLocale())
    return StyledText(source, child.getFontMetrics(font).fontRenderContext, !child.componentOrientation.isLeftToRight)
  }

  companion object {
    fun of(style: Style): OutsideMarker? {
      val marker = style.part(Part.MARKER)
      val isOutside = marker.content != null && marker.text.content?.isInside != true
      return OutsideMarker(marker).takeIf { isOutside }
    }
  }
}
