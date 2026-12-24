package com.avi12.intellijsvelte.ui.layout.position

import com.avi12.intellijsvelte.ui.layout.ChildBox
import com.avi12.intellijsvelte.ui.layout.FlowBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.layout.Room
import com.avi12.intellijsvelte.ui.layout.grid.Stretch
import com.avi12.intellijsvelte.ui.style.Align
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.AxisSizes
import com.avi12.intellijsvelte.ui.style.Size
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.box.BySide
import com.avi12.intellijsvelte.ui.style.position.AxisInsets
import com.intellij.ui.scale.JBUIScale
import java.awt.Component
import java.awt.Dimension
import java.awt.Rectangle
import kotlin.math.roundToInt

/** Where a positioned element goes in one of its styles, and how well that works out. */
internal data class PlacedBox(
  val bounds: Rectangle,
  /** What its insets left it. */
  val room: Dimension,
  val isOverflowing: Boolean
)

/** What a positioned element is placed in and by. */
internal class PlacingContext(
  /** Its containing block, in the coordinates of the component it is a child of. */
  val block: Rectangle,
  val anchorOf: (name: String?) -> Rectangle?,
  /** Where it is on an axis with no inset. */
  val rest: RestPlace = RestPlace(block),
  val measures: Measures = Measures()
) {
  val lengths = AnchorLengths(JBUIScale.scale(1f).toDouble(), anchorOf)
}

/** Works out where `position: absolute` or `fixed` puts one element in one style. */
internal class PositionedBox(
  private val component: Component,
  style: Style,
  private val context: PlacingContext
) {
  private val style = style.withKnownSizes(context.lengths)
  private val anchor = context.anchorOf(null)
  private val area =
    style.placement.anchoring.area
      ?.takeIf { anchor != null }

  fun place(): PlacedBox {
    val box = boxIn(Room(blockOf(true).length, blockOf(false).length))
    val across = request(true, box, style.alignment.justifySelf)
    val limits = box.widthLimits()
    val room = across.room.roundToInt().coerceAtLeast(0)
    val fitted = minOf(box.naturalWidth(), maxOf(room, limits.least))
    val width =
      limits.holdAcross(
        box.setWidth() ?: when {
          across.isFilling -> room
          else -> fitted
        }
      )
    val down = request(false, box, style.alignment.alignSelf)
    val tall = down.room.roundToInt().coerceAtLeast(0)
    val height =
      box.heightLimits(width).holdAcross(
        box.setHeight(width) ?: when {
          down.isFilling -> tall
          else -> box.naturalHeight(width)
        }
      )
    return PlacedBox(
      Rectangle(across.startOf(width).roundToInt(), down.startOf(height).roundToInt(), width, height),
      Dimension(across.room.roundToInt(), down.room.roundToInt()),
      isOverflowing = width > across.room + ROUNDING || height > down.room + ROUNDING
    )
  }

  private fun boxIn(room: Room): FlowBox = ChildBox(LayoutItem(component, style), room, context.measures)

  private fun insetsOn(isAcross: Boolean) =
    style.placement.insets.across
      .takeIf { isAcross } ?: style.placement.insets.down

  private fun spanOn(isAcross: Boolean) = (area?.across).takeIf { isAcross } ?: (area?.down).takeIf { !isAcross }

  private fun blockOf(isAcross: Boolean): Stretch {
    val whole = context.block.along(isAcross)
    val span = spanOn(isAcross)
    val beside = anchor?.along(isAcross)
    return when {
      span != null && beside != null -> span.within(whole, beside)
      insetsOn(isAcross) == AxisInsets() -> context.rest.block.along(isAcross)
      else -> whole
    }
  }

  private fun request(
    isAcross: Boolean,
    box: FlowBox,
    align: Align?
  ): AxisRequest {
    val block = blockOf(isAcross)
    val insets = insetsOn(isAcross)
    return AxisRequest(
      block = block,
      whole = context.block.along(isAcross),
      before = context.lengths.inset(insets.before, block, isAcross, isAfter = false),
      after = context.lengths.inset(insets.after, block, isAcross, isAfter = true),
      margins = box.horizontal.takeIf { isAcross } ?: box.vertical,
      align = insetAlign(align, isAcross && style.box.isRightToLeft),
      span = spanOn(isAcross),
      anchor = anchor?.along(isAcross),
      rest = context.rest.across.takeIf { isAcross } ?: context.rest.down
    )
  }

  private fun insetAlign(
    align: Align?,
    isTurned: Boolean
  ): InsetAlign {
    val start =
      when {
        isTurned -> InsetAlign.END
        else -> InsetAlign.START
      }
    val end =
      when {
        isTurned -> InsetAlign.START
        else -> InsetAlign.END
      }
    return when (align?.keyword) {
      null, AlignKeyword.NORMAL -> InsetAlign.NORMAL
      AlignKeyword.STRETCH -> InsetAlign.STRETCH
      AlignKeyword.CENTER -> InsetAlign.CENTER
      AlignKeyword.ANCHOR_CENTER -> InsetAlign.ANCHOR_CENTER
      AlignKeyword.END, AlignKeyword.FLEX_END, AlignKeyword.SELF_END -> end
      AlignKeyword.LEFT -> InsetAlign.START
      AlignKeyword.RIGHT -> InsetAlign.END
      else -> start
    }
  }

  private companion object {
    const val ROUNDING = 0.5
  }
}

// The sizes and margins that are an `anchor-size()` as the pixels they come to, and `auto` where there is no anchor
private fun Style.withKnownSizes(lengths: AnchorLengths): Style {
  fun known(size: Size?): Size? {
    val measured = (size as? Size.Fixed)?.length?.takeIf { it.isAnchored } ?: return size
    return lengths.settled(measured)?.let(Size::Fixed)
  }

  fun known(sizes: AxisSizes) = AxisSizes(known(sizes.preferred), known(sizes.least), known(sizes.most))
  val margin = box.margin
  return copy(
    box =
      box.copy(
        width = known(box.width),
        height = known(box.height),
        margin = BySide(known(margin.top), known(margin.right), known(margin.bottom), known(margin.left))
      )
  )
}
