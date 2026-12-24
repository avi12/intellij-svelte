package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.layer.layerOn
import com.avi12.intellijsvelte.ui.paint.space.PlanePainter
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Rectangle
import javax.swing.JComponent

private const val PAINT_KEY = "intellij-svelte.effects"

/**
 * Backgrounds, corners, transforms, filters, masks, shadows and all else Swing has no setting for: an element carries
 * what it asks for, and the panel it is in paints it. What is beyond that panel's own bounds does not show.
 */
internal object EffectsPainter {
  fun set(
    component: JComponent,
    paint: ElementPaint
  ) {
    val next = paint.takeIf { it.isNeeded }
    val isUnchanged = component.getClientProperty(PAINT_KEY) == next
    if (isUnchanged) {
      return
    }
    component.putClientProperty(PAINT_KEY, next)
    // A shadow reaches beyond the element, so the panel repaints
    component.parent?.repaint()
  }

  fun paintOf(component: Component): ElementPaint? =
    (component as? JComponent)?.getClientProperty(PAINT_KEY) as? ElementPaint

  fun hasEffects(container: JComponent): Boolean =
    (0 until container.componentCount).any { paintOf(container.getComponent(it)) != null }

  fun shownIn(container: JComponent): List<JComponent> =
    container.components
      .filterIsInstance<JComponent>()
      .filter { it.isVisible }

  /** Paints a container's children in Swing's order, the first one on top. */
  fun paintChildren(
    container: JComponent,
    g: Graphics
  ) {
    val pen = g as Graphics2D
    val isAlone = pen.getRenderingHint(PlanePainter.Alone) == true
    if (isAlone) {
      return
    }
    val shown = shownIn(container)
    if (shown.any(::isMixed)) {
      mixed(container, pen, shown)
    } else {
      shown.asReversed().forEach { child(pen, container, it) }
    }
  }

  private fun isMixed(child: JComponent) = paintOf(child)?.effects?.box?.isMixed == true

  private fun child(
    g: Graphics2D,
    container: JComponent,
    child: JComponent
  ) {
    val paint = paintOf(child)
    val isPlain = paint == null
    if (isPlain) {
      ElementPainter.plain(g, child)
    } else {
      PlanePainter(container, child, paint).paint(g)
    }
  }

  // Children that mix with what is behind them need it as pixels, so the whole content is drawn apart on a copy of it
  private fun mixed(
    container: JComponent,
    g: Graphics2D,
    shown: List<JComponent>
  ) {
    val whole = Rectangle(container.size)
    val reach = shown.maxOf { child -> paintOf(child)?.let { ElementPainter(child, it).reach } ?: 0 }
    val dirty = g.clipBounds?.apply { grow(reach, reach) }?.intersection(whole) ?: whole
    if (dirty.isEmpty) {
      return
    }
    val group = layerOn(g, dirty)
    Backdrop.paintInto(group, container)
    shown.asReversed().forEach { child ->
      val paint = paintOf(child)?.takeIf { it.effects.box.isMixed }
      val isApart = paint != null
      if (isApart) {
        MixedElement(container, child, paint).paint(group)
      } else {
        group.fill { child(it, container, child) }
      }
    }
    group.draw(g)
  }
}
