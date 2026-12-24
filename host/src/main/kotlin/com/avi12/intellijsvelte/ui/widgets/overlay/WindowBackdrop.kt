package com.avi12.intellijsvelte.ui.widgets.overlay

import com.intellij.openapi.Disposable
import com.intellij.openapi.ui.AbstractPainter
import com.intellij.openapi.util.Disposer
import com.intellij.openapi.wm.IdeGlassPane
import java.awt.Color
import java.awt.Component
import java.awt.Graphics2D
import java.awt.Rectangle
import java.awt.geom.Area
import javax.swing.JComponent
import javax.swing.SwingUtilities

/** Fills a window with a color, all but [hole]: what lies in the same window over the backdrop. */
internal class BackdropPainter(
  var color: Color,
  private val hole: () -> Component?
) : AbstractPainter() {
  override fun needsRepaint() = true

  override fun executePaint(
    component: Component,
    g: Graphics2D
  ) {
    val area = Area(Rectangle(component.size))
    val inner = hole()?.takeIf { SwingUtilities.isDescendingFrom(it, component) }
    inner?.let { area.subtract(Area(SwingUtilities.convertRectangle(it.parent, it.bounds, component))) }
    val paint = g.create() as Graphics2D
    try {
      paint.color = color
      paint.fill(area)
    } finally {
      paint.dispose()
    }
  }
}

/**
 * What `::backdrop` lays over the window that [owner] is in while its dialog or popup is open. The IDE has no such
 * layer of its own, so nothing is laid without a color.
 */
internal class WindowBackdrop(
  private val owner: JComponent,
  private val content: () -> Component? = { null }
) {
  private var layer: Disposable? = null
  private var painter: BackdropPainter? = null

  /** The color of the backdrop, null for none; it is seen while [isOpen]. */
  var color: Int? = null
    set(value) {
      field = value
      sync()
    }
  var isOpen = false
    set(value) {
      field = value
      sync()
    }

  private fun sync() {
    val wanted = color.takeIf { isOpen }
    val isUnwanted = wanted == null
    if (isUnwanted) {
      layer?.let(Disposer::dispose)
      layer = null
      painter = null
      return
    }
    val laid = painter
    val isNew = laid == null
    if (isNew) {
      lay(Color(wanted, true))
      return
    }
    laid.color = Color(wanted, true)
    owner.rootPane?.repaint()
  }

  private fun lay(wanted: Color) {
    val root = owner.rootPane ?: return
    val glass = root.glassPane as? IdeGlassPane ?: return
    val created = Disposer.newDisposable("::backdrop")
    val drawn = BackdropPainter(wanted, content)
    glass.addPainter(root.layeredPane, drawn, created)
    Disposer.register(created) { root.repaint() }
    layer = created
    painter = drawn
    root.repaint()
  }
}
