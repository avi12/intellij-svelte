package com.avi12.intellijsvelte.ui.layout.position.surface

import com.avi12.intellijsvelte.ui.layout.FlexLayout
import com.avi12.intellijsvelte.ui.layout.contentBounds
import com.avi12.intellijsvelte.ui.layout.position.OutOfFlow
import com.avi12.intellijsvelte.ui.layout.position.RestPlace
import com.avi12.intellijsvelte.ui.layout.position.boundsIn
import com.avi12.intellijsvelte.ui.layout.position.styleOfChild
import com.avi12.intellijsvelte.ui.layout.position.upInMarkup
import com.avi12.intellijsvelte.ui.style.Position
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Rectangle
import javax.swing.JViewport
import javax.swing.SwingUtilities

/** What the element of this seat is placed in, in the pixels of the [layer] that shows it. */
internal fun Seat.placeIn(layer: TopLayer): OutOfFlow = OutOfFlow(layer, blockIn(layer), restIn(layer))

// With no offset it stays where its panel would have it
private fun Seat.restIn(layer: TopLayer): RestPlace {
  val panel = parent
  val content = SwingUtilities.convertRectangle(panel, panel.contentBounds(), layer)
  return RestPlace.of((panel.layout as? FlexLayout)?.panel ?: Style(), style, content)
}

// `fixed` is placed in what is seen of the surface, `absolute` in the nearest positioned panel around it
private fun Seat.blockIn(layer: TopLayer): Rectangle {
  val isFixed = style.placement.position == Position.FIXED
  val panel =
    parent
      .upInMarkup()
      .takeWhile { it !== layer.parent }
      .firstOrNull { !isFixed && it.styleOfChild()?.placement?.isPositioned == true }
  return panel?.boundsIn(layer) ?: layer.seen()
}

private fun TopLayer.seen(): Rectangle {
  val viewport = parent?.parent as? JViewport
  return viewport?.viewRect?.intersection(bounds) ?: Rectangle(size)
}
