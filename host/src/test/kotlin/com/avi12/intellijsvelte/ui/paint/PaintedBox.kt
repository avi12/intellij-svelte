package com.avi12.intellijsvelte.ui.paint

import com.avi12.intellijsvelte.json.JsonReader
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPainter
import com.avi12.intellijsvelte.ui.paint.effects.EffectsPanel
import com.avi12.intellijsvelte.ui.paint.effects.ElementPaint
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.box.isBackgroundElsewhere
import java.awt.Color
import java.awt.Rectangle
import java.awt.image.BufferedImage
import javax.swing.JComponent
import javax.swing.JPanel

internal const val RED = 0xFFFF0000.toInt()
internal const val GREEN = 0xFF00FF00.toInt()
internal const val BLUE = 0xFF0000FF.toInt()
internal const val WHITE = 0xFFFFFFFF.toInt()
internal const val BLACK = 0xFF000000.toInt()

private const val SIDE = 40

internal fun styleOf(json: String): Style = Style.parse(JsonReader(json).readDocument())

/** Gives a component the box, the background and the effects of a style, as the host does for one of a panel. */
internal fun dress(
  component: JComponent,
  json: String,
  tag: String = "panel"
) {
  val style = styleOf(json)
  val isElsewhere = style.isBackgroundElsewhere(tag)
  component.isOpaque = style.backgroundColor != null && !isElsewhere
  style.backgroundColor?.let { component.background = Color(it, true) }
  component.border = BoxBorder(BoxLook.from(style), style.padding)
  EffectsPainter.set(
    component,
    ElementPaint(style.effects, background = style.backgroundColor, isBoxPainted = isElsewhere)
  )
}

internal fun pictureOf(
  panel: JComponent,
  scale: Double = 1.0
): BufferedImage {
  val width = (panel.width * scale).toInt()
  val height = (panel.height * scale).toInt()
  val image = BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB)
  val pen = image.createGraphics()
  pen.scale(scale, scale)
  panel.paint(pen)
  pen.dispose()
  return image
}

internal fun whitePanel(side: Int = SIDE): EffectsPanel {
  val panel = EffectsPanel(null)
  panel.background = Color.WHITE
  panel.setSize(side, side)
  return panel
}

/** A white panel of 40 pixels a side with one element in it, 20 pixels a side in the middle unless said otherwise. */
internal fun painted(
  json: String,
  bounds: Rectangle = Rectangle(10, 10, 20, 20)
): BufferedImage {
  val panel = whitePanel()
  val child = JPanel(null)
  child.bounds = bounds
  panel.add(child)
  dress(child, json)
  return pictureOf(panel)
}
