package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.layout.FlowBox
import com.avi12.intellijsvelte.ui.style.Align
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.OverflowSafety
import com.avi12.intellijsvelte.ui.style.isWidthFirm

/** How wide the children of a panel want to be, may be and get, by the way the panel lays them out. */
internal class FlowSizes(
  private val flow: PanelFlow
) {
  /** The width a child asks for when nothing holds its panel, within its own limits. */
  fun askedWidth(box: FlowBox): Int {
    val limits = box.widthLimits()
    val content = box.setWidth() ?: box.naturalWidth()
    val basis = basisOf(box, content).takeIf { flow.isRow } ?: return limits.hold(content)
    // A child that grows ends at least as wide as its content; one that does not, at its basis
    return limits.hold(maxOf(content, basis).takeIf { box.style.grow > 0 } ?: basis)
  }

  fun leastWidth(box: FlowBox): Int {
    val isRigid = flow.isRow && !flow.isWrapping && box.style.shrink <= 0
    return askedWidth(box).takeIf { isRigid } ?: box.widthLimits().least
  }

  /** The size `flex-basis` gives, or null for `auto` and for a share of a panel whose size is not known. */
  fun basisOf(
    box: FlowBox,
    width: Int
  ): Int? =
    box.style.box.flexBasis
      ?.let { box.lengthOf(it, flow.isRow, width) }

  /** The width a child of a column gets in [room] pixels: its own, all of it when it stretches, else what it asks for. */
  fun usedWidth(
    box: FlowBox,
    room: Int?
  ): Int {
    val set = box.setWidth()
    val inside = room?.let { (it - box.horizontal.total).coerceAtLeast(0) }
    val isFilling = set == null && placeOf(box) == CrossPlace.STRETCH && box.horizontal.autoCount == 0
    val isStretched = !flow.isRow && isFilling
    val isKept = set != null && (isUnsafe(box) || box.style.isWidthFirm)
    val asked = set ?: inside.takeIf { isStretched } ?: box.naturalWidth()
    return box.widthLimits().holdAcross(asked.takeIf { isKept || inside == null } ?: minOf(asked, inside ?: asked))
  }

  fun isUnsafe(box: FlowBox): Boolean = alignOf(box).safety == OverflowSafety.UNSAFE

  fun placeOf(box: FlowBox): CrossPlace {
    val place = placeOf(alignOf(box), flow.cross, box.style.box.isRightToLeft)
    // Lines of text run across a column, so its children share no baseline; a table is as wide as its cells ask
    val isOnItsOwn = place.isBaseline || (box.style.display == Display.TABLE && place == CrossPlace.STRETCH)
    val isAtStart = !flow.isRow && isOnItsOwn
    return CrossPlace.START.takeIf { isAtStart } ?: place
  }

  /** `justify-self` places a child across a block panel, and what a flex panel reads when that says nothing. */
  private fun alignOf(box: FlowBox): Align {
    val own = box.style.alignment
    val panel = flow.panel.alignment
    val across = own.justifySelf ?: panel.justifyItems.takeIf { it.keyword != AlignKeyword.NORMAL }
    return across.takeIf { flow.isBlock } ?: own.alignSelf ?: panel.alignItems
  }
}
