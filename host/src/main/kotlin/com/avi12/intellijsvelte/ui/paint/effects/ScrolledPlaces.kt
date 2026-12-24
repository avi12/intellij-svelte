package com.avi12.intellijsvelte.ui.paint.effects

import java.awt.Component
import java.awt.Rectangle
import java.awt.geom.Rectangle2D
import javax.swing.JComponent
import javax.swing.JScrollPane
import javax.swing.JViewport
import javax.swing.SwingUtilities

/** The boxes `background-attachment` places a picture in, in the coordinates of the element's parent. */
internal object ScrolledPlaces {
  /** All that an element scrolls, where it is scrolled to; null for one that does not scroll. */
  fun contentOf(child: JComponent): Rectangle2D? {
    val port = (child as? JScrollPane)?.viewport ?: return null
    repaintWhole(port)
    val view = port.view ?: return null
    return SwingUtilities.convertRectangle(port, view.bounds, child.parent)
  }

  /** The tool window, the dialog or the popup the element is in. */
  fun windowOf(child: JComponent): Rectangle2D {
    var root: Component = child
    var above = child.parent
    while (above is JComponent) {
      (above as? JViewport)?.let(::repaintWhole)
      if (above is EffectsPanel) {
        root = above
      }
      above = above.parent
    }
    return SwingUtilities.convertRectangle(root, Rectangle(root.size), child.parent)
  }

  // A scroll otherwise moves the pixels there are, and a picture that stays would move with them
  private fun repaintWhole(port: JViewport) {
    val isMovingPixels = port.scrollMode != JViewport.SIMPLE_SCROLL_MODE
    if (isMovingPixels) {
      port.scrollMode = JViewport.SIMPLE_SCROLL_MODE
    }
  }
}
