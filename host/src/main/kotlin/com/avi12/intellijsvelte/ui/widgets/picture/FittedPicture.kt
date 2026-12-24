package com.avi12.intellijsvelte.ui.widgets.picture

import com.avi12.intellijsvelte.ui.paint.box.scaled
import com.avi12.intellijsvelte.ui.style.box.ObjectFit
import com.avi12.intellijsvelte.ui.style.box.PictureLook
import java.awt.geom.Rectangle2D

/** Where a picture is drawn, and the box it is cut to. */
internal data class FittedPicture(
  /** The whole picture, of which only a part may be in the box. */
  val area: Rectangle2D,
  val box: Rectangle2D
)

/** Fits a picture of [width] by [height] pixels into [box], as `object-fit`, `object-position` and `object-view-box` say. */
internal fun PictureLook.fitted(
  width: Double,
  height: Double,
  box: Rectangle2D
): FittedPicture {
  val left = view?.left?.of(width, scaled(1.0)) ?: 0.0
  val top = view?.top?.of(height, scaled(1.0)) ?: 0.0
  val shownWidth = maxOf(1.0, width - left - (view?.right?.of(width, scaled(1.0)) ?: 0.0))
  val shownHeight = maxOf(1.0, height - top - (view?.bottom?.of(height, scaled(1.0)) ?: 0.0))
  val across = box.width / shownWidth
  val down = box.height / shownHeight
  val (scaleX, scaleY) =
    when (fit ?: ObjectFit.CONTAIN) {
      ObjectFit.FILL -> across to down
      ObjectFit.CONTAIN -> minOf(across, down).let { it to it }
      ObjectFit.COVER -> maxOf(across, down).let { it to it }
      ObjectFit.NONE -> 1.0 to 1.0
      ObjectFit.SCALE_DOWN -> minOf(1.0, across, down).let { it to it }
    }
  val shown = Rectangle2D.Double(0.0, 0.0, shownWidth * scaleX, shownHeight * scaleY)
  shown.x = box.x + position.x.of(box.width - shown.width, scaled(1.0))
  shown.y = box.y + position.y.of(box.height - shown.height, scaled(1.0))
  val area = Rectangle2D.Double(shown.x - left * scaleX, shown.y - top * scaleY, width * scaleX, height * scaleY)
  return FittedPicture(area, shown.createIntersection(box))
}
