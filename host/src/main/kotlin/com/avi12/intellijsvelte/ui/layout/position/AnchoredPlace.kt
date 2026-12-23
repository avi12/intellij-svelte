package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.position.DefaultAnchor
import java.awt.Component
import java.awt.Rectangle
import javax.swing.JComponent

/** Whether the element is placed by another one, which may be anywhere in its surface. */
internal val Style.isAnchored: Boolean
  get() {
    val insets = placement.insets
    val lengths = listOf(insets.across.before, insets.across.after, insets.down.before, insets.down.after)
    return placement.anchoring.area != null || lengths.any { it?.isAnchored == true }
  }

/** What an element out of the flow is placed in. */
internal class OutOfFlow(
  /** The component it is a child of. */
  val space: Component,
  /** Its containing block, a box of [space]. */
  val block: Rectangle,
  val rest: RestPlace = RestPlace(block)
)

/** Puts one element out of the flow into [place]; [again] is called when an element it is placed by has moved. */
internal fun placeOutOfFlow(
  element: Component,
  style: Style,
  place: OutOfFlow,
  again: () -> Unit
) {
  val space = place.space
  val anchoring = style.placement.anchoring
  val search = AnchorSearch(element, anchoring.anchor)
  val context = PlacingContext(place.block, { search.find(it)?.boundsIn(space) }, place.rest)
  val placed = PositionOptions(element, style).place(context)
  val isHidden =
    isHidden(style, search, space) || (anchoring.visibility.isHiddenWhenOverflowing && placed.isOverflowing)
  // Hidden without a change of `isVisible`, which says what the app and `display: none` want
  element.bounds =
    when {
      isHidden -> Rectangle(placed.bounds.x, placed.bounds.y, 0, 0)
      else -> placed.bounds
    }
  (element as? JComponent)?.let { AnchorWatch.follow(it, search.used, again) }
}

private fun isHidden(
  style: Style,
  search: AnchorSearch,
  space: Component
): Boolean {
  val anchoring = style.placement.anchoring
  val hasDefault = anchoring.anchor != DefaultAnchor.None
  val visibility = anchoring.visibility
  if (!hasDefault) {
    return false
  }
  val anchor = search.find(null) ?: return visibility.isHiddenWithoutAnchor
  return visibility.isHiddenWithAnchor && anchor.width > 0 && anchor.height > 0 && anchor.visibleIn(space).isEmpty
}
