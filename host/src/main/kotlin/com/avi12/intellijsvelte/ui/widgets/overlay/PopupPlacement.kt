package com.avi12.intellijsvelte.ui.widgets.overlay

import java.awt.Dimension
import java.awt.Point
import java.awt.Rectangle

/** The side of its anchor a popup prefers; mirrors `PopupPlacement` in `src/protocol/names/popup.ts`. */
internal enum class PopupPlacement(
  val wireName: String
) {
  BOTTOM("bottom"),
  TOP("top")
}

/**
 * Where a popup of [size] goes for an anchor at [anchor], both inside [window] and in screen coordinates: on the side
 * [placement] names and starting with the anchor, on the other side or ending with it where there is no room, and
 * never past an edge.
 */
internal fun popupLocation(
  anchor: Rectangle,
  size: Dimension,
  window: Rectangle,
  placement: PopupPlacement
): Point {
  val isRoomAfter = anchor.x + size.width <= window.x + window.width
  val preferredX = anchor.x.takeIf { isRoomAfter } ?: (anchor.x + anchor.width - size.width)
  val below = anchor.y + anchor.height
  val above = anchor.y - size.height
  val isRoomBelow = below + size.height <= window.y + window.height
  val isRoomAbove = above >= window.y
  val isTopWanted = placement == PopupPlacement.TOP && isRoomAbove
  val isAbove = isTopWanted || !isRoomBelow
  val preferredY = above.takeIf { isAbove } ?: below
  return Point(
    preferredX.coerceIn(window.x, (window.x + window.width - size.width).coerceAtLeast(window.x)),
    preferredY.coerceIn(window.y, (window.y + window.height - size.height).coerceAtLeast(window.y))
  )
}
