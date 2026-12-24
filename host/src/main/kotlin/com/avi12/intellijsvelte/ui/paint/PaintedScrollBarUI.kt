package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.interaction.scroll.Gutters
import com.avi12.intellijsvelte.ui.style.ScrollbarWidth
import com.intellij.util.ui.JBUI
import java.awt.Color
import java.awt.Dimension
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.RenderingHints
import java.awt.geom.RoundRectangle2D
import javax.swing.JButton
import javax.swing.JComponent
import javax.swing.JScrollBar
import javax.swing.JScrollPane
import javax.swing.plaf.basic.BasicScrollBarUI

private const val AUTO_THICKNESS = 12
private const val THIN_THICKNESS = 6
private const val THUMB_INSET = 1
private const val HIDDEN = "intellij-svelte.scrollbarsHidden"
private val DEFAULT_THUMB = Color(0x80, 0x80, 0x80, 0x90)

/** A scroll bar with the stylesheet's thumb and track and no arrow buttons; `thin` makes it narrow. */
internal class PaintedScrollBarUI : BasicScrollBarUI() {
  var look = ScrollbarLook(null, null, ScrollbarWidth.AUTO)

  override fun createDecreaseButton(orientation: Int) = emptyButton()

  override fun createIncreaseButton(orientation: Int) = emptyButton()

  override fun getPreferredSize(c: JComponent): Dimension {
    val isThin = look.width == ScrollbarWidth.THIN
    val thickness = JBUI.scale(THIN_THICKNESS.takeIf { isThin } ?: AUTO_THICKNESS)
    val isVertical = (c as? JScrollBar)?.orientation == JScrollBar.VERTICAL
    return Dimension(thickness, 1).takeIf { isVertical } ?: Dimension(1, thickness)
  }

  override fun paintTrack(
    g: Graphics,
    c: JComponent,
    trackBounds: Rectangle
  ) {
    val track = look.track ?: return
    g.color = Color(track, true)
    g.fillRect(trackBounds.x, trackBounds.y, trackBounds.width, trackBounds.height)
  }

  override fun paintThumb(
    g: Graphics,
    c: JComponent,
    thumbBounds: Rectangle
  ) {
    val isThumbHidden = thumbBounds.isEmpty || !scrollbar.isEnabled
    if (isThumbHidden) {
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = look.thumb?.let { Color(it, true) } ?: DEFAULT_THUMB
      val inset = JBUI.scale(THUMB_INSET).toFloat()
      val arc = minOf(thumbBounds.width, thumbBounds.height).toFloat()
      pen.fill(
        RoundRectangle2D.Float(
          thumbBounds.x + inset,
          thumbBounds.y + inset,
          thumbBounds.width - 2 * inset,
          thumbBounds.height - 2 * inset,
          arc,
          arc
        )
      )
    } finally {
      pen.dispose()
    }
  }

  private fun emptyButton() =
    JButton().apply {
      preferredSize = Dimension(0, 0)
      minimumSize = Dimension(0, 0)
      maximumSize = Dimension(0, 0)
    }
}

/** Gives a scroll pane's bars the stylesheet's look, and takes it back when the style stops asking. */
internal object ScrollbarPainter {
  fun apply(
    pane: JScrollPane,
    look: ScrollbarLook
  ) {
    val isHidden = look.width == ScrollbarWidth.NONE
    val isUntouched = !isHidden && pane.getClientProperty(HIDDEN) == null
    if (!isUntouched) {
      pane.putClientProperty(HIDDEN, true.takeIf { isHidden })
      pane.verticalScrollBarPolicy =
        JScrollPane.VERTICAL_SCROLLBAR_NEVER.takeIf { isHidden } ?: Gutters.policyOf(pane)
      pane.horizontalScrollBarPolicy =
        JScrollPane.HORIZONTAL_SCROLLBAR_NEVER.takeIf { isHidden } ?: JScrollPane.HORIZONTAL_SCROLLBAR_AS_NEEDED
    }
    for (bar in listOf(pane.verticalScrollBar, pane.horizontalScrollBar)) {
      paint(bar, look)
    }
    pane.revalidate()
  }

  private fun paint(
    bar: JScrollBar,
    look: ScrollbarLook
  ) {
    val painted = bar.ui as? PaintedScrollBarUI
    if (look.isDefault) {
      val isRepainted = painted != null
      if (isRepainted) {
        bar.updateUI()
      }
      return
    }
    val ui = painted ?: PaintedScrollBarUI().also { bar.ui = it }
    ui.look = look
    bar.revalidate()
    bar.repaint()
  }
}
