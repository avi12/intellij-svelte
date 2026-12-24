package com.avi12.intellijsvelte.ui.layout.floats

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.rowGapIn
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.columns.FlowSide
import java.awt.Dimension
import java.awt.Rectangle

/**
 * A block panel with floats in it: [FloatPlacer] over its children, each laid out in the room it is given as the only
 * child of a block panel ([alone]). A panel always holds its floats, as one with `display: flow-root` does.
 */
internal class FloatArrangement(
  panel: Style,
  private val items: List<LayoutItem>,
  private val measures: Measures,
  private val alone: (LayoutItem) -> Arrangement
) : Arrangement {
  private val isRightToLeft = panel.box.isRightToLeft
  private val gap = panel.rowGapIn(null)
  private val children = items.map(alone)

  override fun sizeAt(width: Int?): Dimension {
    val held = width ?: naturalWidth()
    val placer = FloatPlacer(held, gap)
    items.indices.forEach { placer.place(boxOf(it, held)) }
    return Dimension(held, placer.height)
  }

  override fun leastAt(width: Int?): Dimension {
    val least = children.maxOfOrNull { it.leastAt(null).width } ?: 0
    return Dimension(least, sizeAt(width ?: least).height)
  }

  override fun arrange(
    content: Rectangle,
    isHeightKnown: Boolean
  ) {
    val placer = FloatPlacer(content.width, gap)
    for (index in items.indices) {
      val bounds = placer.place(boxOf(index, content.width))
      val top = bounds.y
      bounds.translate(content.x, content.y)
      flowingIn(index, content.width)?.place(bounds, placer.bands, top) ?: children[index].arrange(bounds, false)
    }
  }

  override fun baselineAt(
    size: Dimension,
    isLast: Boolean
  ): Int? {
    val placer = FloatPlacer(size.width, gap)
    val found =
      items.indices.mapNotNull { index ->
        val bounds = placer.place(boxOf(index, size.width))
        val isInFlow = items[index].style.flow.float == null
        children[index].takeIf { isInFlow }?.baselineAt(bounds.size, isLast)?.let { it + bounds.y }
      }
    return when {
      isLast -> found.lastOrNull()
      else -> found.firstOrNull()
    }
  }

  // The floats beside each other with the widest of the rest beside them
  private fun naturalWidth(): Int {
    var beside = 0
    var widest = 0
    items.forEachIndexed { index, item ->
      val own = children[index].sizeAt(null).width
      val isCleared = item.style.flow.clear != null
      if (isCleared) {
        beside = 0
      }
      val isFloat = item.style.flow.float != null
      widest = maxOf(widest, beside + own)
      beside += own.takeIf { isFloat } ?: 0
    }
    return widest
  }

  private fun flowingIn(
    index: Int,
    room: Int
  ): FlowingChild? = items[index].takeIf { it.style.flow.float == null }?.let { FlowingChild.of(it, room, measures) }

  private fun boxOf(
    index: Int,
    room: Int
  ): FloatedBox {
    val flowStyle = items[index].style.flow
    val side = flowStyle.float
    val child = children[index]
    // A float is as wide as it asks to be, and never wider than the panel
    val width =
      side?.let {
        minOf(
          child.sizeAt(null).width,
          room
        ).coerceAtLeast(minOf(child.leastAt(null).width, room))
      }
    val outline = flowStyle.shape?.let { FloatOutlines(items[index], it, room, measures) }
    return FloatedBox(
      float = side?.let { SideFloat(sideOf(it)) { size -> outline?.of(size) } },
      clears = sidesOf(flowStyle.clear),
      width = width,
      least = child.leastAt(null).width,
      heightAt = { child.sizeAt(it).height },
      flowingAt = flowingIn(index, room)?.let { it::heightIn }
    )
  }

  private fun sideOf(float: FlowSide): FloatedBox.Side =
    FloatedBox.Side.LEFT.takeIf { float.isLeft(isRightToLeft) } ?: FloatedBox.Side.RIGHT

  private fun sidesOf(clear: FlowSide?): Set<FloatedBox.Side> {
    clear ?: return emptySet()
    return setOfNotNull(
      FloatedBox.Side.LEFT.takeIf { clear.isLeft(isRightToLeft) },
      FloatedBox.Side.RIGHT.takeIf { clear.isRight(isRightToLeft) }
    )
  }
}
