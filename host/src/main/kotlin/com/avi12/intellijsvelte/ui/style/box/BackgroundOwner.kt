package com.avi12.intellijsvelte.ui.style.box

import com.avi12.intellijsvelte.ui.Tag
import com.avi12.intellijsvelte.ui.style.Style

/** The components that fill their own box in their native way, whatever is asked for around them. */
private val OWN_FILL =
  setOf(
    Tag.TEXT_FIELD,
    Tag.PASSWORD_FIELD,
    Tag.NUMBER_FIELD,
    Tag.TEXT_AREA,
    Tag.SEARCH_FIELD,
    Tag.COMBO_BOX,
    Tag.LIST,
    Tag.TREE,
    Tag.TABLE,
    Tag.TABS,
    Tag.TAB,
    Tag.HTML_PANE,
    Tag.WEB_VIEW,
    Tag.POPUP,
    Tag.TOOLTIP,
    Tag.DIALOG,
    Tag.PROGRESS_BAR
  )

/** Those of them that fill it to the corners; a progress bar rounds its own. */
internal val SQUARE_FILL = OWN_FILL - Tag.PROGRESS_BAR

/**
 * Whether the panel around an element paints its background, since the element's own fill is a plain rectangle: one with
 * pictures, cut corners, a box of its own to be cut to, or a shadow that falls on it.
 */
internal fun Style.isBackgroundElsewhere(tag: String): Boolean {
  if (tag in OWN_FILL) {
    return false
  }
  val box = effects.box
  val hasPicture = effects.backgrounds.isNotEmpty() || box.borderImage?.isFilled == true
  val hasColor = backgroundColor != null || box.isColorCurrent
  // A button rounds its own fill
  val hasCorners = !box.corners.isSquare && tag != Tag.BUTTON
  val hasShape = box.borderShapes.isNotEmpty() || box.borderImage != null || box.colorClip != BoxArea.BORDER
  val hasInnerShadow = effects.boxShadows.any { it.isInset }
  return hasPicture || (hasColor && (hasCorners || hasShape || hasInnerShadow || box.isColorCurrent))
}
