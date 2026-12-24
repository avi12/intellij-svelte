package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.ui.paint.box.RoundedBox
import com.avi12.intellijsvelte.ui.style.box.Corners
import com.intellij.ui.JBColor
import java.awt.Color
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import javax.swing.JComponent
import javax.swing.JProgressBar
import javax.swing.SwingConstants
import javax.swing.plaf.basic.BasicProgressBarUI

private val DEFAULT_TRACK = JBColor.namedColor("ProgressBar.trackColor", JBColor(0xE0E0E0, 0x4E5254))
private val DEFAULT_FILL = JBColor.namedColor("ProgressBar.progressColor", JBColor(0x3574F0, 0x548AF7))

private class Bar(
  val x: Int,
  val y: Int,
  val width: Int,
  val height: Int
) {
  val isEmpty: Boolean
    get() = width <= 0 || height <= 0
}

/** A progress bar whose track, fill and corners come from the stylesheet; the theme's colors fill what it leaves out. */
internal class PaintedProgressBarUI : BasicProgressBarUI() {
  var look = ProgressLook(null, null)

  override fun paintDeterminate(
    g: Graphics,
    c: JComponent
  ) {
    val insets = progressBar.insets
    val track =
      Bar(
        insets.left,
        insets.top,
        progressBar.width - insets.left - insets.right,
        progressBar.height - insets.top - insets.bottom
      )
    if (track.isEmpty) {
      return
    }
    fill(g, track, look.track?.let { Color(it, true) } ?: DEFAULT_TRACK, look.trackCorners)
    val amount = getAmountFull(insets, track.width, track.height)
    val hasProgress = amount > 0
    if (hasProgress) {
      fill(g, filled(track, amount), look.fill?.let { Color(it, true) } ?: DEFAULT_FILL, look.fillCorners)
    }
  }

  // The part of the track that is done, from the side the bar starts at
  private fun filled(
    track: Bar,
    amount: Int
  ): Bar {
    val isVertical = progressBar.orientation == SwingConstants.VERTICAL
    if (isVertical) {
      val top = (track.y + track.height - amount).takeIf { look.isUpward } ?: track.y
      return Bar(track.x, top, track.width, amount)
    }
    val left = track.x.takeIf { progressBar.componentOrientation.isLeftToRight } ?: (track.x + track.width - amount)
    return Bar(left, track.y, amount, track.height)
  }

  override fun paintIndeterminate(
    g: Graphics,
    c: JComponent
  ) {
    val insets = progressBar.insets
    val track =
      Bar(
        insets.left,
        insets.top,
        progressBar.width - insets.left - insets.right,
        progressBar.height - insets.top - insets.bottom
      )
    if (track.isEmpty) {
      return
    }
    fill(g, track, look.track?.let { Color(it, true) } ?: DEFAULT_TRACK, look.trackCorners)
    val box = getBox(null) ?: return
    fill(
      g,
      Bar(box.x, box.y, box.width, box.height),
      look.fill?.let { Color(it, true) } ?: DEFAULT_FILL,
      look.fillCorners
    )
  }

  private fun fill(
    g: Graphics,
    bar: Bar,
    color: Color,
    corners: Corners
  ) {
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = color
      val area = Rectangle2D.Double(bar.x.toDouble(), bar.y.toDouble(), bar.width.toDouble(), bar.height.toDouble())
      pen.fill(RoundedBox.of(area, corners).shape())
    } finally {
      pen.dispose()
    }
  }
}

/** Swaps a progress bar between the theme's look and [PaintedProgressBarUI] as the style asks. */
internal object ProgressPainter {
  fun apply(
    bar: JProgressBar,
    look: ProgressLook
  ) {
    val painted = bar.ui as? PaintedProgressBarUI
    if (look.isDefault) {
      val isRepainted = painted != null
      if (isRepainted) {
        bar.updateUI()
        restartAnimation(bar)
      }
      return
    }
    val ui =
      painted ?: PaintedProgressBarUI().also {
        bar.ui = it
        restartAnimation(bar)
      }
    ui.look = look
    bar.isOpaque = false
    bar.repaint()
  }

  // A look installed on a bar that already spins has no timer yet: switching the flag off and on starts one.
  private fun restartAnimation(bar: JProgressBar) {
    if (bar.isIndeterminate) {
      bar.isIndeterminate = false
      bar.isIndeterminate = true
    }
  }
}
