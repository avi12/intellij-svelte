package com.avi12.intellijsvelte.ui.widgets.overlay

import com.avi12.intellijsvelte.ui.layout.position.surface.SurfacePanel
import java.awt.BorderLayout
import java.awt.Dimension
import java.awt.Point
import javax.swing.JComponent
import javax.swing.JPanel
import javax.swing.SwingUtilities
import javax.swing.Timer
import kotlin.math.abs

/** What the popup holds, which tells its [owner] once for every change of the size its content asks for. */
internal class ContentHolder(
  var owner: AnchoredPopup?
) : JPanel(BorderLayout()) {
  private var fittedSize: Dimension? = null
  private var isScheduled = false

  fun show(content: JComponent) {
    removeAll()
    add(SurfacePanel().also { it.content = content }, BorderLayout.CENTER)
    revalidate()
    repaint()
  }

  override fun invalidate() {
    super.invalidate()
    // The superclass invalidates while it is still being built, before there is a content to measure
    val isIdle = componentCount > 0 && !isScheduled
    if (!isIdle) {
      return
    }
    isScheduled = true
    SwingUtilities.invokeLater {
      isScheduled = false
      val wanted = preferredSize
      val former = fittedSize
      fittedSize = wanted
      val isResized = former != null && former != wanted
      if (isResized) {
        owner?.refit()
      }
    }
  }
}

/** An open popup whose widget is gone, held for [wait] in case a new widget takes it. */
internal class Orphan(
  val holder: ContentHolder,
  private val key: Point?,
  val wait: Timer
) {
  fun isBeside(other: Point) =
    key?.let { abs(it.x - other.x) <= SAME_PLACE && abs(it.y - other.y) <= SAME_PLACE } == true
}
