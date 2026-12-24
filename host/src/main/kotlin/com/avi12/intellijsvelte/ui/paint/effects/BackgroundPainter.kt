package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.paint.box.BoxFrame
import com.avi12.intellijsvelte.ui.paint.layer.AlphaLayer
import com.avi12.intellijsvelte.ui.paint.layer.cut
import com.avi12.intellijsvelte.ui.paint.layer.layerOn
import com.avi12.intellijsvelte.ui.paint.layer.mask
import com.avi12.intellijsvelte.ui.paint.picture.LayerPainter
import com.avi12.intellijsvelte.ui.paint.picture.PicturePainter
import com.avi12.intellijsvelte.ui.style.box.BlendMode
import com.avi12.intellijsvelte.ui.style.box.BoxArea
import com.avi12.intellijsvelte.ui.style.effects.Attachment
import com.avi12.intellijsvelte.ui.style.effects.BackgroundLayer
import java.awt.Color
import java.awt.Graphics2D
import java.awt.RenderingHints
import java.awt.geom.Rectangle2D
import javax.swing.JComponent

/** The background of an element: its color, then its `background-image` layers, each cut to its own box. */
internal class BackgroundPainter(
  private val child: JComponent,
  private val paint: ElementPaint,
  private val frame: BoxFrame
) {
  private val box = paint.effects.box
  private val pictures = PicturePainter(box.pictures, child.foreground.rgb)

  // One color, or none
  private val color =
    listOfNotNull(paint.background?.let { Color(it, true) }, child.foreground.takeIf { box.isColorCurrent }).take(1)

  fun paint(g: Graphics2D) {
    val layers = paint.effects.backgrounds
    val isMixed = layers.any { it.blend != BlendMode.NORMAL }
    if (isMixed) {
      mixed(g, layers)
      return
    }
    val pen = g.create() as Graphics2D
    try {
      pen.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON)
      color.forEach { fill(pen, it) }
      // The first layer of the list is on top
      layers.asReversed().forEach { layer(pen, it) }
    } finally {
      pen.dispose()
    }
  }

  // The layers mix with each other and the color, not with what is behind the element
  private fun mixed(
    g: Graphics2D,
    layers: List<BackgroundLayer>
  ) {
    val whole = layerOn(g, frame.rectangle)
    whole.fill { pen -> color.forEach { fill(pen, it) } }
    layers.asReversed().forEach { layer ->
      val own = AlphaLayer(whole.area, whole.density)
      own.fill { layer(it, layer) }
      whole.blend(own, layer.blend, 1.0)
    }
    whole.draw(g)
  }

  private fun fill(
    g: Graphics2D,
    color: Color
  ) {
    val isLetters = box.colorClip == BoxArea.TEXT
    if (isLetters) {
      cut(g, BoxArea.TEXT) { pen ->
        pen.color = color
        pen.fill(frame.rectangle)
      }
      return
    }
    g.color = color
    g.fill(frame.outline(box.colorClip))
  }

  private fun layer(
    g: Graphics2D,
    layer: BackgroundLayer
  ) {
    val origin = originOf(layer)
    cut(g, layer.clip) { LayerPainter(pictures).paint(it, layer, origin, frame.rectangle) }
  }

  private fun originOf(layer: BackgroundLayer): Rectangle2D =
    when (layer.attachment) {
      Attachment.SCROLL -> frame.area(layer.origin)
      Attachment.LOCAL -> ScrolledPlaces.contentOf(child) ?: frame.area(layer.origin)
      Attachment.FIXED -> ScrolledPlaces.windowOf(child)
    }

  // A straight edge is cut by the pen; any other as softly as it would be drawn
  private fun cut(
    g: Graphics2D,
    area: BoxArea,
    draw: (Graphics2D) -> Unit
  ) {
    val isLetters = area == BoxArea.TEXT
    val outline = frame.outline(area)
    val isStraight = !isLetters && outline is Rectangle2D
    if (isStraight) {
      val pen = g.create() as Graphics2D
      try {
        pen.clip(outline)
        draw(pen)
      } finally {
        pen.dispose()
      }
      return
    }
    val layer = layerOn(g, frame.rectangle)
    layer.fill(draw)
    if (isLetters) {
      layer.mask(letters(layer))
    } else {
      layer.cut(outline)
    }
    layer.draw(g)
  }

  private fun letters(like: AlphaLayer): AlphaLayer {
    val mask = AlphaLayer(like.area, like.density)
    mask.fill { pen ->
      pen.translate(child.x, child.y)
      pen.clipRect(0, 0, child.width, child.height)
      child.paint(Letters(pen))
    }
    return mask
  }
}
