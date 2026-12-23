package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.layout.FlowBox
import com.avi12.intellijsvelte.ui.style.Visibility
import com.avi12.intellijsvelte.ui.style.isHeightOpen

/** Reads the children of a panel as [FlexItem]s, turned to the way the panel lays them out. */
internal class FlexItems(
  private val flow: PanelFlow,
  private val sizes: FlowSizes
) {
  /** [box] in a panel whose content is [width] pixels wide. */
  fun of(
    box: FlowBox,
    width: Int
  ): FlexItem {
    val item =
      when {
        flow.isRow -> inRow(box)
        else -> inColumn(box, sizes.usedWidth(box, width))
      }
    return item.copy(
      grow = box.style.grow,
      shrink = box.style.shrink,
      place = sizes.placeOf(box),
      isUnsafe = sizes.isUnsafe(box),
      isCollapsed = !flow.isBlock && box.style.box.visibility == Visibility.COLLAPSE,
      mainMargins = item.mainMargins.takeIf { !flow.main.isFlipped } ?: item.mainMargins.flipped(),
      crossMargins = item.crossMargins.takeIf { !flow.cross.isFlipped } ?: item.crossMargins.flipped()
    )
  }

  private fun inRow(box: FlowBox): FlexItem {
    val limits = box.widthLimits()
    val content = box.setWidth() ?: box.naturalWidth()
    return FlexItem(
      base = sizes.basisOf(box, content) ?: content,
      least = limits.least,
      most = limits.most,
      mainMargins = box.horizontal,
      crossMargins = box.vertical,
      crossAt = { width, room ->
        val height = box.setHeight(width) ?: box.naturalHeight(width)
        val isKept = sizes.isUnsafe(box) || room == null
        box.heightLimits(width).holdAcross(height.takeIf { isKept } ?: minOf(height, room ?: height))
      },
      // A ratio leaves a height open to stretching; a height in the style does not
      stretchTo = { width, room ->
        box.heightLimits(width).holdAcross(room).takeIf { box.setHeight(width) == null || box.style.isHeightOpen }
      },
      baselineAt = { width, height -> baselineOf(box, width, height) }
    )
  }

  private fun inColumn(
    box: FlowBox,
    width: Int
  ): FlexItem {
    val limits = box.heightLimits(width)
    val content = box.setHeight(width) ?: box.naturalHeight(width)
    return FlexItem(
      base = sizes.basisOf(box, width) ?: content,
      least = limits.least,
      most = limits.most,
      mainMargins = box.vertical,
      crossMargins = box.horizontal,
      crossAt = { _, _ -> width },
      stretchTo = { _, room -> box.widthLimits().holdAcross(room).takeIf { box.setWidth() == null } }
    )
  }

  private fun baselineOf(
    box: FlowBox,
    width: Int,
    height: Int
  ): Int? {
    val isLast = sizes.placeOf(box) == CrossPlace.LAST_BASELINE
    val below = box.baseline(width, height, isLast) ?: return null
    // Lines that stack from the bottom measure from there
    return (height - below).takeIf { flow.cross.isFlipped } ?: below
  }
}
