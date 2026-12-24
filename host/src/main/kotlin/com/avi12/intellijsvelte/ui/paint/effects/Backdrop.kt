package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import java.awt.Component
import java.awt.Graphics2D
import java.awt.Point
import java.awt.Rectangle
import javax.swing.JComponent

/** Something behind a panel, and where its own origin is in the panel's coordinates. */
private class Behind(
  val component: JComponent,
  val x: Int,
  val y: Int
)

/**
 * What is behind the content of a panel: the backgrounds of the panel and of those around it, up to the first that is
 * opaque or keeps to itself. Swing paints straight to the window, which cannot be read back, so they are painted again.
 */
internal object Backdrop {
  fun paintInto(
    layer: AlphaLayer,
    container: JComponent
  ) = layer.fill { pen -> chainOf(container).asReversed().forEach { paint(pen, it) } }

  private fun chainOf(container: JComponent): List<Behind> {
    val chain = mutableListOf<Behind>()
    val place = Point()
    var next: Component? = container
    while (next is JComponent) {
      chain.add(Behind(next, place.x, place.y))
      val isLast = next.isOpaque || EffectsPainter.paintOf(next)?.isIsolating == true
      if (isLast) {
        break
      }
      place.translate(-next.x, -next.y)
      next = next.parent
    }
    return chain
  }

  private fun paint(
    g: Graphics2D,
    behind: Behind
  ) {
    val component = behind.component
    if (component.isOpaque) {
      g.color = component.background
      g.fill(Rectangle(behind.x, behind.y, component.width, component.height))
    }
    val paint = EffectsPainter.paintOf(component)?.takeIf { it.hasBackground } ?: return
    val pen = g.create() as Graphics2D
    try {
      // Its frame is where its own parent has it
      pen.translate(behind.x - component.x, behind.y - component.y)
      BackgroundPainter(component, paint, ElementPainter.frameOf(component, paint)).paint(pen)
    } finally {
      pen.dispose()
    }
  }
}
