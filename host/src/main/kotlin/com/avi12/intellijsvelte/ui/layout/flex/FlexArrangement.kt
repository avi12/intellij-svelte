package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.layout.Arrangement
import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.FlowBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.gaps.FlexGaps
import com.avi12.intellijsvelte.ui.layout.gaps.Gaps
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Dimension
import java.awt.Rectangle

/**
 * `display: flex`, and `block`, which is a column that never wraps: [FlexFlow] over the panel's children, in the order
 * they are laid out. In a block panel, neighbours that are `inline` stand on lines of their own ([InlineRun]).
 */
internal class FlexArrangement(
  panel: Style,
  private val items: List<LayoutItem>,
  private val measures: Measures
) : Arrangement {
  private val flow = PanelFlow(panel)
  private val sizes = FlowSizes(flow)
  private val flexItems = FlexItems(flow, sizes)

  override fun sizeAt(width: Int?): Dimension {
    val boxes = boxesIn(Room(width))
    val held = width ?: naturalWidth(boxes)
    val places = FlexFlow.place(boxes.map { flexItems.of(it, held) }, flow.rulesFor(Room(held)))
    // The room a line was given is what it fills; what it asks for is no more than its children do
    val across = Dimension(places.mainExtent.takeIf { width != null } ?: held, places.crossExtent)
    return flow.along(across, Dimension(held, places.mainExtent))
  }

  override fun leastAt(width: Int?): Dimension {
    val boxes = boxesIn(Room(width)).filterNot(flow::isCollapsed)
    val widths = boxes.map { it.horizontal.total + sizes.leastWidth(it) }
    if (flow.isWrapping) {
      val widest = widths.maxOrNull() ?: 0
      return Dimension(widest, sizeAt(width ?: widest).height)
    }
    val heights = boxes.map { it.vertical.total + it.heightLimits(sizes.usedWidth(it, width)).least }
    val between = gaps(boxes.size, width)
    return flow.along(
      Dimension(widths.sum() + between, heights.maxOrNull() ?: 0),
      Dimension(widths.maxOrNull() ?: 0, heights.sum() + between)
    )
  }

  override fun arrange(
    content: Rectangle,
    isHeightKnown: Boolean
  ) {
    val boxes = boxesIn(Room(content.width, content.height.takeIf { isHeightKnown }))
    placed(boxes, content.size).forEachIndexed { index, bounds ->
      bounds.translate(content.x, content.y)
      boxes[index].place(bounds)
    }
  }

  override fun baselineAt(
    size: Dimension,
    isLast: Boolean
  ): Int? {
    val boxes = boxesIn(Room(size.width))
    val bounds = placed(boxes, size)
    val found =
      bounds.asSequence().mapIndexedNotNull { index, box ->
        boxes[index].baseline(box.width, box.height, isLast)?.let { box.y + it }
      }
    return found.lastOrNull().takeIf { isLast } ?: found.firstOrNull()
  }

  private fun placed(
    boxes: List<FlowBox>,
    size: Dimension
  ): List<Rectangle> =
    placesIn(boxes, size).boxes.map {
      flow.along(
        Rectangle(it.main, it.cross, it.mainSize, it.crossSize),
        Rectangle(it.cross, it.main, it.crossSize, it.mainSize)
      )
    }

  private fun placesIn(
    boxes: List<FlowBox>,
    size: Dimension
  ): FlexPlaces =
    FlexFlow.place(boxes.map { flexItems.of(it, size.width) }, flow.rulesFor(Room(size.width, size.height)))

  override fun gapsIn(size: Dimension): Gaps? {
    val places = placesIn(boxesIn(Room(size.width)), size)
    return FlexGaps(places, flow.isRow, flow.along(size.width, size.height)).all().takeIf { !flow.isBlock }
  }

  // Neighbours that are inline share lines, in a block panel alone
  private fun boxesIn(room: Room): List<FlowBox> {
    val boxes = mutableListOf<FlowBox>()
    var isInRun = false
    items.forEachIndexed { index, item ->
      val isInline = flow.isBlock && item.style.box.isInline
      val isRunStart = isInline && !isInRun
      isInRun = isInline
      if (isRunStart) {
        val run = items.drop(index).takeWhile { it.style.box.isInline }
        boxes += InlineRun(flow.panel, run, measures)
      }
      if (!isInline) {
        boxes += ChildBox(item, room, measures)
      }
    }
    return boxes
  }

  // The panel's width when nothing holds it: its children beside each other, or the widest of them
  private fun naturalWidth(boxes: List<FlowBox>): Int {
    val widths = boxes.filterNot(flow::isCollapsed).map { it.horizontal.total + sizes.askedWidth(it) }
    return flow.along(widths.sum() + gaps(widths.size, null), widths.maxOrNull() ?: 0)
  }

  private fun gaps(
    count: Int,
    width: Int?
  ): Int = flow.rulesFor(Room(width)).mainGap * (count - 1).coerceAtLeast(0)
}
