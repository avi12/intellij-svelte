package com.avi12.intellijsvelte.ui.layout.lanes

import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.FlowBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.layout.grid.cells.TrackSpan
import com.avi12.intellijsvelte.ui.layout.grid.tracks.TrackItem
import java.awt.Rectangle

/** The children of a panel with lanes: what they ask across the lanes and along them, their margins included. */
internal class LaneBoxes(
  items: List<LayoutItem>,
  measures: Measures,
  /** Whether the lanes are columns, filled from top to bottom. */
  private val isInColumns: Boolean
) {
  private val boxes: List<FlowBox> = items.map { ChildBox(it, Room(), measures) }

  /** What a child asks of the lanes it may be on. */
  fun ask(
    index: Int,
    lanes: TrackSpan
  ): TrackItem {
    val box = boxes[index]
    val limits = box.widthLimits()
    val width = limits.hold(box.setWidth() ?: box.naturalWidth())
    if (isInColumns) {
      val least = (box.setWidth()?.let(limits::hold) ?: limits.least) + box.horizontal.total
      return TrackItem(lanes, least.toDouble(), least.toDouble(), (width + box.horizontal.total).toDouble())
    }
    val height = (heightAt(box, width) + box.vertical.total).toDouble()
    return TrackItem(lanes, height, height, height)
  }

  /** How long a child is along lanes that are [across] pixels wide. */
  fun lengthOf(
    index: Int,
    across: Int
  ): Int {
    val box = boxes[index]
    return when {
      isInColumns -> heightAt(box, widthIn(box, across)) + box.vertical.total
      else -> box.widthLimits().hold(box.setWidth() ?: box.naturalWidth()) + box.horizontal.total
    }
  }

  private fun heightAt(
    box: FlowBox,
    width: Int
  ): Int = box.heightLimits(width).hold(box.setHeight(width) ?: box.naturalHeight(width))

  private fun widthIn(
    box: FlowBox,
    across: Int
  ): Int = box.widthLimits().holdAcross(box.setWidth() ?: (across - box.horizontal.total).coerceAtLeast(0))

  /** Gives a child its place in [content]: [lane] across the lanes, [place] along them. */
  fun place(
    index: Int,
    lane: Stretch,
    place: LanePlace,
    content: Rectangle,
    isRightToLeft: Boolean
  ) {
    val box = boxes[index]
    val bounds =
      when {
        isInColumns -> {
          Rectangle(lane.start, place.start, widthIn(box, lane.length), place.length - box.vertical.total)
        }

        else -> {
          val width = place.length - box.horizontal.total
          Rectangle(place.start, lane.start, width, box.setHeight(width) ?: (lane.length - box.vertical.total))
        }
      }
    bounds.translate(box.horizontal.before, box.vertical.before)
    val mirrored = (content.width - bounds.x - bounds.width).takeIf { isRightToLeft }
    bounds.setLocation(content.x + (mirrored ?: bounds.x), content.y + bounds.y)
    box.place(bounds)
  }
}
