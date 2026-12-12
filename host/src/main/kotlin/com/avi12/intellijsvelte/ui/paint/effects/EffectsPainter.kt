package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.style.effects.Effects
import com.avi12.intellijsvelte.ui.style.effects.Filter
import java.awt.AlphaComposite
import java.awt.Color
import java.awt.Component
import java.awt.Graphics
import java.awt.Graphics2D
import java.awt.Rectangle
import javax.swing.JComponent

private const val PAINT_KEY = "intellij-svelte.effects"

/** What the parent of an element paints around, under and over it. */
internal data class ElementPaint(
  val effects: Effects,
  val radius: Int,
  /** Whether the element paints text and no background, so a text shadow can go behind it. */
  val isTextOnly: Boolean,
  /** The color under the background layers, which the element then does not fill itself. */
  val background: Int? = null
) {
  val isNeeded: Boolean
    get() {
      val hasBox = effects.boxShadows.isNotEmpty() || effects.outline != null
      val hasTextShadow = isTextOnly && effects.textShadows.isNotEmpty()
      val hasPicture = effects.backgrounds.isNotEmpty()
      val isChanged = effects.opacity < 1 || effects.filters.isNotEmpty() || !effects.transform.isNone
      return isChanged || hasBox || hasTextShadow || hasPicture
    }
}

/**
 * Backgrounds, `transform`, `filter`, `opacity`, `box-shadow`, `outline` and `text-shadow`, which Swing has no setting for: an element carries what it
 * asks for, and the panel it is in paints it. Shadows and outlines show within that panel's own bounds.
 */
internal object EffectsPainter {
  fun set(
    component: JComponent,
    paint: ElementPaint
  ) {
    val next = paint.takeIf { it.isNeeded }
    val isComponentGetClientPropertyPAINT = component.getClientProperty(PAINT_KEY) == next
    if (isComponentGetClientPropertyPAINT) {
      return
    }
    component.putClientProperty(PAINT_KEY, next)
    // A shadow reaches beyond the element, so the panel repaints
    component.parent?.repaint()
  }

  fun hasEffects(container: JComponent): Boolean =
    (0 until container.componentCount).any { paintOf(container.getComponent(it)) != null }

  /** Paints a container's children in Swing's order, the first one on top. */
  fun paintChildren(
    container: JComponent,
    g: Graphics
  ) {
    val shown =
      container.components
        .filterIsInstance<JComponent>()
        .filter { it.isVisible }
    for (child in shown.asReversed()) {
      val paint = paintOf(child)
      val isPaintMissing = paint == null
      if (isPaintMissing) {
        plain(g, child)
      } else {
        transformed(g as Graphics2D, child, paint)
      }
    }
  }

  private fun paintOf(component: Component): ElementPaint? =
    (component as? JComponent)?.getClientProperty(PAINT_KEY) as? ElementPaint

  private fun plain(
    g: Graphics,
    child: JComponent
  ) {
    val pen = g.create(child.x, child.y, child.width, child.height)
    try {
      child.paint(pen)
    } finally {
      pen.dispose()
    }
  }

  // A transform changes only what is painted: the layout and the mouse keep the element where it is
  private fun transformed(
    g: Graphics2D,
    child: JComponent,
    paint: ElementPaint
  ) {
    val transform = paint.effects.transform
    if (transform.isNone) {
      faded(g, child, paint)
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.transform(Transforms.of(transform, child.bounds))
      faded(pen, child, paint)
    } finally {
      pen.dispose()
    }
  }

  // Opacity and filters apply to the element with its shadows and outline as one picture, as on the web
  private fun faded(
    g: Graphics2D,
    child: JComponent,
    paint: ElementPaint
  ) {
    val opacity =
      paint.effects.opacity
        .coerceIn(0.0, 1.0)
        .toFloat()
    val filters = paint.effects.filters
    val isPlain = opacity >= 1f && filters.isEmpty()
    if (isPlain) {
      decorated(g, child, paint)
      return
    }
    val isOpacityF = opacity == 0f
    if (isOpacityF) {
      return
    }
    val dropShadows = filters.filterIsInstance<Filter.DropShadow>().map { it.shadow }
    val shadows = paint.effects.boxShadows + paint.effects.textShadows + dropShadows
    val blur = filters.filterIsInstance<Filter.Blurred>().sumOf { it.radius }
    val reach = Decorations.reach(shadows, paint.effects.outline) + scaled(blur * 2).toInt()
    val area = Rectangle(child.bounds).apply { grow(reach, reach) }
    val layer = AlphaLayer(area, g.transform.scaleX.coerceAtLeast(1.0))
    val layerPen = layer.pen()
    try {
      layerPen.font = g.font
      decorated(layerPen, child, paint)
    } finally {
      layerPen.dispose()
    }
    layer.filter(filters)
    val pen = g.create() as Graphics2D
    try {
      pen.composite = AlphaComposite.getInstance(AlphaComposite.SRC_OVER, opacity)
      layer.draw(pen)
    } finally {
      pen.dispose()
    }
  }

  private fun decorated(
    g: Graphics2D,
    child: JComponent,
    paint: ElementPaint
  ) {
    val effects = paint.effects
    val box = child.bounds
    val radius = scaled(paint.radius.toDouble())

    fun colorOf(argb: Int?): Color = argb?.let { Color(it, true) } ?: child.foreground

    // The first shadow of a list is on top, so it is painted last
    val (inner, outer) = effects.boxShadows.asReversed().partition { it.isInset }
    outer.forEach { Decorations.outerShadow(g, box, radius, it, colorOf(it.color)) }
    if (effects.backgrounds.isNotEmpty()) {
      BackgroundPainter.paint(g, box, radius, paint.background, effects.backgrounds)
    }
    if (paint.isTextOnly) {
      effects.textShadows.asReversed().forEach { TextShadows.paint(g, child, it, colorOf(it.color)) }
    }
    plain(g, child)
    inner.forEach { Decorations.innerShadow(g, box, radius, it, colorOf(it.color)) }
    effects.outline?.let { Decorations.outline(g, box, radius, it, colorOf(it.color)) }
  }
}
