package com.avi12.intellijsvelte.ui.paint.effects

import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.effects.Effects
import com.avi12.intellijsvelte.ui.text.OutsideMarker

/** What the parent of an element paints around, under and over it, and does to its picture. */
internal data class ElementPaint(
  val effects: Effects,
  /** The mark of a list item, which stands beside the element. */
  val marker: OutsideMarker? = null,
  /** Whether the element paints text and no background, so a text shadow can go behind it. */
  val isTextOnly: Boolean = false,
  /** The color under the background layers, which the element then does not fill itself. */
  val background: Int? = null,
  /** Whether the parent paints the background and the shadows inside it, the element leaving its box clear. */
  val isBoxPainted: Boolean = effects.backgrounds.isNotEmpty(),
  /** Whether the element fills its own box, so its corners have to be cut out of what it paints. */
  val isOwnFill: Boolean = false,
  /** Whether it is placed out of the flow, which the older `clip` asks for. */
  val isPositioned: Boolean = false,
  val margin: BySide<Double> = BySide.all(0.0)
) {
  private val box
    get() = effects.box

  /** Whether the background is anything to paint. */
  val hasBackground: Boolean
    get() = isBoxPainted && (background != null || box.isColorCurrent || effects.backgrounds.isNotEmpty())

  /** Whether the corners are cut out of what the element paints. */
  val isCornerCut: Boolean
    get() = (isOwnFill || box.isContentCut) && (!box.corners.isSquare || box.borderShapes.isNotEmpty())

  val isCut: Boolean
    get() = box.isCut && (isPositioned || box.copy(clip = null).isCut)

  /** Whether the element is drawn as one picture before it is put over what is behind it. */
  val isApart: Boolean
    get() = effects.opacity < 1 || effects.filters.isNotEmpty() || isCut

  /** Whether what is inside mixes with this element alone, not with what is behind it. */
  val isIsolating: Boolean
    get() = isFlattened || !effects.transform.isNone

  /** Whether the element is one picture, so nothing in it can stand out of its plane. */
  val isFlattened: Boolean
    get() = isApart || box.isIsolated || box.isMixed

  val isNeeded: Boolean
    get() {
      val hasShadow = effects.boxShadows.isNotEmpty() || (isTextOnly && effects.textShadows.isNotEmpty())
      val hasLine = effects.outline != null || box.borderImage != null || box.borderShapes.isNotEmpty()
      val hasSpace = effects.eye != null || effects.transform.isPreserved
      val hasMarker = marker != null
      return hasMarker || isIsolating || hasShadow || hasLine || hasSpace || hasBackground || isCornerCut
    }
}
