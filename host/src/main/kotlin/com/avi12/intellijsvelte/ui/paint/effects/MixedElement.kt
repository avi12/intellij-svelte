package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.paint.layer.cut
import com.avi12.intellijsvelte.ui.paint.layer.filter
import com.avi12.intellijsvelte.ui.paint.picture.PicturePainter
import com.avi12.intellijsvelte.ui.paint.space.PlanePainter
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.effects.Filter
import java.awt.geom.Rectangle2D
import javax.swing.JComponent

/** An element with a `mix-blend-mode` or a `backdrop-filter`, put into a picture of all that is behind it. */
internal class MixedElement(
  container: JComponent,
  child: JComponent,
  paint: ElementPaint
) {
  private val effects = paint.effects
  private val box = effects.box
  private val plane = PlanePainter(container, child, paint)
  private val frame = plane.painter.frame

  fun paint(group: AlphaLayer) {
    if (box.backdrop.isNotEmpty()) {
      behind(group)
    }
    val part = plane.boundsOf(plane.painter.area)?.createIntersection(group.area) ?: return
    if (part.isEmpty) {
      return
    }
    val own = group.beside(part)
    own.fill(plane::paint)
    group.blend(own, box.blend, 1.0)
  }

  // What shows through the element, filtered and cut to its box
  private fun behind(group: AlphaLayer) {
    val outline = plane.outlineOf(frame.outline(BoxArea.BORDER))
    val blur = box.backdrop.filterIsInstance<Filter.Blurred>().sumOf { it.radius }
    val reach = scaled(blur * 2) + 1
    val bounds = outline.bounds2D
    val wide =
      Rectangle2D.Double(bounds.x - reach, bounds.y - reach, bounds.width + reach * 2, bounds.height + reach * 2)
    val part = wide.createIntersection(group.area)
    if (part.isEmpty) {
      return
    }
    val copy = group.beside(part)
    copy.fill { group.draw(it) }
    copy.filter(box.backdrop)
    copy.cut(outline)
    box.clipPath?.let { copy.cut(plane.outlineOf(frame.outlineOf(it))) }
    group.fill {
      it.composite = PicturePainter.faded(effects.opacity)
      copy.draw(it)
    }
  }
}
