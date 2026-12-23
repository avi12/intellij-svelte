package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.style.Size
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Rectangle

/** What stands in the flow of a panel. Every size is of its border box, in pixels. */
internal interface FlowBox {
  /** The style whose flex factors and alignment place it. */
  val style: Style
  val horizontal: AxisMargins
  val vertical: AxisMargins

  /** The width its style gives it, or null when its content or its panel decides. */
  fun setWidth(): Int?

  /** The height its style gives it at a [width], or null when its content or its panel decides. */
  fun setHeight(width: Int): Int?

  /** A size the style asks for in place of the width or the height ([Size] of `flex-basis`), or null for `auto`. */
  fun lengthOf(
    size: Size,
    isWidth: Boolean,
    width: Int
  ): Int?

  fun naturalWidth(): Int

  fun naturalHeight(width: Int): Int

  fun widthLimits(): Limits

  fun heightLimits(width: Int): Limits

  fun baseline(
    width: Int,
    height: Int,
    isLast: Boolean
  ): Int?

  fun place(bounds: Rectangle)
}

/** The least and the most a side may be; [least] is what `auto` comes to when the style sets no minimum. */
internal data class Limits(
  val least: Int,
  val most: Int,
  val isLeastSet: Boolean
) {
  fun hold(length: Int): Int = length.coerceAtMost(most).coerceAtLeast(least)

  /** Holds a length across its line, where only a minimum the style sets counts. */
  fun holdAcross(length: Int): Int = length.coerceAtMost(most).coerceAtLeast(least.takeIf { isLeastSet } ?: 0)
}
