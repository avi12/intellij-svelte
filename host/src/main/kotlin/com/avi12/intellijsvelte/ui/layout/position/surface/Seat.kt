package com.avi12.intellijsvelte.ui.layout.position.surface

import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Component
import java.awt.Dimension
import java.awt.event.HierarchyEvent
import java.awt.event.HierarchyListener
import javax.swing.JComponent
import javax.swing.SwingUtilities

private const val SEAT = "intellij-svelte.seat"

/**
 * Keeps the place of an element in its panel while the element itself is shown over the whole surface: in the panel it
 * would be cut at the panel's edges. The element goes wherever the seat does, and leaves the surface with it.
 */
internal class Seat(
  val element: JComponent
) : JComponent(),
  HierarchyListener {
  var style = Style()
    set(value) {
      field = value
      surface?.layer?.arrange()
    }
  private var surface: SurfacePanel? = null

  init {
    element.putClientProperty(SEAT, this)
    addHierarchyListener(this)
  }

  override fun hierarchyChanged(event: HierarchyEvent) {
    val isMoved = event.changeFlags and HierarchyEvent.PARENT_CHANGED.toLong() != 0L
    val isShownOrHidden = event.changeFlags and HierarchyEvent.SHOWING_CHANGED.toLong() != 0L
    if (isMoved) {
      move(SwingUtilities.getAncestorOfClass(SurfacePanel::class.java, this) as? SurfacePanel)
    } else if (isShownOrHidden) {
      surface?.layer?.arrange()
    }
  }

  private fun move(next: SurfacePanel?) {
    val isSame = next === surface
    if (isSame) {
      return
    }
    surface?.layer?.release(this)
    surface = next
    next?.layer?.hold(this)
  }

  /** Gives the element up, to be put back into its panel or away. */
  fun leave() {
    removeHierarchyListener(this)
    move(null)
    element.putClientProperty(SEAT, null)
  }

  override fun getPreferredSize() = Dimension()

  override fun getMinimumSize() = Dimension()

  companion object {
    fun of(element: Component): Seat? = (element as? JComponent)?.getClientProperty(SEAT) as? Seat
  }
}
