package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.box.BoxFrame
import com.avi12.intellijsvelte.ui.paint.box.BoxShadows
import com.avi12.intellijsvelte.ui.paint.box.OutlinePainter
import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.paint.layer.cut
import com.avi12.intellijsvelte.ui.paint.layer.filter
import com.avi12.intellijsvelte.ui.paint.layer.layerOn
import com.avi12.intellijsvelte.ui.paint.picture.NineSlicePainter
import com.avi12.intellijsvelte.ui.paint.picture.PicturePainter
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.effects.Filter
import com.intellij.ui.JBColor
import java.awt.Color
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import javax.swing.JComponent

/** Paints one element with all its panel paints for it, in the coordinates of that panel. */
internal class ElementPainter(
  private val child: JComponent,
  private val paint: ElementPaint
) {
  private val effects = paint.effects
  private val box = effects.box
  private val text: Color = child.foreground ?: JBColor.foreground()
  private val pictures = PicturePainter(box.pictures, text.rgb)
  val frame = frameOf(child, paint)

  /** How far beyond its box anything of the element reaches. */
  val reach: Int
    get() {
      val dropShadows = effects.filters.filterIsInstance<Filter.DropShadow>().map { it.shadow }
      val shadows = effects.boxShadows + effects.textShadows + dropShadows
      val blur = effects.filters.filterIsInstance<Filter.Blurred>().sumOf { it.radius }
      val image = box.borderImage?.let { NineSlicePainter.reach(it, frame.rectangle, frame.widths) } ?: 0
      return BoxShadows.reach(shadows, effects.outline) + scaled(blur * 2).toInt() + image
    }

  /** All the element is drawn on. */
  val area: Rectangle2D
    get() =
      frame.rectangle.let {
        Rectangle2D.Double(it.x - reach, it.y - reach, it.width + reach * 2.0, it.height + reach * 2.0)
      }

  /** Opacity, filters, outlines and masks apply to the element with its shadows as one picture, as on the web. */
  fun paint(g: Graphics2D) {
    if (!paint.isApart) {
      decorated(g)
      return
    }
    val isClear = effects.opacity <= 0
    if (isClear) {
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.composite = PicturePainter.faded(effects.opacity)
      picture(g).draw(pen)
    } finally {
      pen.dispose()
    }
  }

  /** The element as one picture, filtered, cut and masked. */
  private fun picture(g: Graphics2D): AlphaLayer {
    val layer = layerOn(g, area)
    layer.fill(::decorated)
    layer.filter(effects.filters, text)
    box.clipPath?.let { layer.cut(frame.outlineOf(it)) }
    box.clip?.takeIf { paint.isPositioned }?.let { layer.cut(frame.outlineOf(it)) }
    val masks = MaskPainter(frame, pictures)
    masks.apply(layer, box.masks)
    box.maskBorder?.let { masks.apply(layer, it) }
    return layer
  }

  private fun colorOf(argb: Int?): Color = argb?.let { Color(it, true) } ?: text

  private fun decorated(g: Graphics2D) {
    // The first shadow of a list is on top, so it is painted last
    val outer = effects.boxShadows.asReversed().filter { !it.isInset }
    outer.forEach { BoxShadows.outer(g, frame, it, colorOf(it.color)) }
    if (paint.hasBackground) {
      BackgroundPainter(child, paint, frame).paint(g)
    }
    if (paint.isBoxPainted) {
      edge(g)
    }
    if (paint.isTextOnly) {
      effects.textShadows.asReversed().forEach { TextShadows.paint(g, child, it, colorOf(it.color)) }
    }
    if (paint.isCornerCut) {
      CornerCut(child, frame).paint(g)
    } else {
      plain(g, child)
    }
    // A component that fills its own box would cover what is painted before it
    if (!paint.isBoxPainted) {
      edge(g)
    }
    effects.outline?.let { OutlinePainter.paint(g, frame, it, text) }
    paint.marker?.paint(g, child)
  }

  // The shadows inside the box, and a border the component has no room for in its own: a picture, or one along a shape
  private fun edge(g: Graphics2D) {
    effects.boxShadows.asReversed().filter { it.isInset }.forEach {
      BoxShadows.inner(g, frame, it, colorOf(it.color))
    }
    val image = box.borderImage
    val isPicture = image != null
    if (isPicture) {
      NineSlicePainter(pictures).paint(g, image, frame.rectangle, frame.widths)
    } else if (frame.isShaped) {
      shapedLine(g)
    }
  }

  private fun shapedLine(g: Graphics2D) {
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      pen.color = box.borders.top.color
        ?.let { colorOf(it.argb) } ?: JBColor.border()
      pen.fill(frame.outline(BoxArea.BORDER_LINE))
    } finally {
      pen.dispose()
    }
  }

  companion object {
    fun frameOf(
      child: JComponent,
      paint: ElementPaint
    ) = BoxFrame(
      Rectangle2D.Double(child.x.toDouble(), child.y.toDouble(), child.width.toDouble(), child.height.toDouble()),
      paint.effects.box,
      child.insets,
      paint.margin
    )

    /** Paints a component where its parent has it. */
    fun plain(
      g: Graphics2D,
      child: JComponent
    ) {
      val pen = g.create(child.x, child.y, child.width, child.height)
      try {
        child.paintUnbuffered(pen)
      } finally {
        pen.dispose()
      }
    }
  }
}
