package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.gaps.Gaps
import com.avi12.intellijsvelte.ui.style.Style
import java.awt.Component
import java.awt.Dimension
import java.awt.Rectangle

/** A component a panel lays out, and the style that says how. */
internal class LayoutItem(
  val component: Component,
  val style: Style
)

/** The content box of a panel, in pixels: null on an axis that only its content decides, so no percentage reads it. */
internal data class Room(
  val width: Int? = null,
  val height: Int? = null
)

/**
 * How one kind of panel (`display`) measures and places the children in its flow. Sizes are of the panel's content
 * box: [FlexLayout] adds the padding and the border, and picks the arrangement.
 */
internal interface Arrangement {
  /** What the content asks for in a [width], or with as much width as it likes when that is null. */
  fun sizeAt(width: Int?): Dimension

  /** The least the content can be squeezed to. */
  fun leastAt(width: Int?): Dimension

  /** Gives every child its bounds inside [content]. [isHeightKnown] is whether a height in percent reads its height. */
  fun arrange(
    content: Rectangle,
    isHeightKnown: Boolean
  )

  /** The gaps between the children in a content box of [size], for the lines `column-rule` and `row-rule` draw in them. */
  fun gapsIn(size: Dimension): Gaps? = null

  /** How far the (first or last) line of text is below the top of a content box of [size]; null with no text in it. */
  fun baselineAt(
    size: Dimension,
    isLast: Boolean
  ): Int? = null
}
