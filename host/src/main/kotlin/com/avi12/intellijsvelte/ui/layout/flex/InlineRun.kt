package com.avi12.intellijsvelte.ui.layout.flex

import com.avi12.intellijsvelte.ui.layout.FlowBox
import com.avi12.intellijsvelte.ui.layout.LayoutItem
import com.avi12.intellijsvelte.ui.layout.Limits
import com.avi12.intellijsvelte.ui.layout.Measures
import com.avi12.intellijsvelte.ui.style.Align
import com.avi12.intellijsvelte.ui.style.AlignKeyword
import com.avi12.intellijsvelte.ui.style.Appearance
import com.avi12.intellijsvelte.ui.style.BoxAlignment
import com.avi12.intellijsvelte.ui.style.Direction
import com.avi12.intellijsvelte.ui.style.Display
import com.avi12.intellijsvelte.ui.style.Size
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.style.TextAlign
import com.avi12.intellijsvelte.ui.style.Wrap
import java.awt.Dimension
import java.awt.Rectangle

/**
 * Neighbours that are `display: inline`, `inline-block` or `inline-flex` in a block panel: they stand on lines like
 * words, on one baseline, wrap at the panel's edge, and sit at the side its `text-align` names.
 */
internal class InlineRun(
  panel: Style,
  items: List<LayoutItem>,
  measures: Measures
) : FlowBox {
  override val style = Style()
  override val horizontal = AxisMargins()
  override val vertical = AxisMargins()

  private val lines = FlexArrangement(lineStyle(panel), items, measures)

  override fun setWidth(): Int? = null

  override fun setHeight(width: Int): Int? = null

  override fun lengthOf(
    size: Size,
    isWidth: Boolean,
    width: Int
  ): Int? = null

  override fun naturalWidth(): Int = lines.sizeAt(null).width

  override fun naturalHeight(width: Int): Int = lines.sizeAt(width).height

  override fun widthLimits(): Limits = Limits(lines.leastAt(null).width, Int.MAX_VALUE, isLeastSet = false)

  override fun heightLimits(width: Int): Limits = Limits(naturalHeight(width), Int.MAX_VALUE, isLeastSet = false)

  override fun baseline(
    width: Int,
    height: Int,
    isLast: Boolean
  ): Int? = lines.baselineAt(Dimension(width, height), isLast)

  override fun place(bounds: Rectangle) = lines.arrange(bounds, isHeightKnown = false)
}

private fun lineStyle(panel: Style) =
  Style(
    display = Display.FLEX,
    direction = Direction.ROW,
    wrap = Wrap.WRAP,
    appearance = Appearance(textAlign = panel.appearance.textAlign),
    alignment =
      BoxAlignment(
        alignContent = Align(AlignKeyword.START),
        justifyContent = Align(sideOf(panel.appearance.textAlign)),
        alignItems = Align(AlignKeyword.BASELINE)
      )
  )

private fun sideOf(align: TextAlign?): AlignKeyword =
  when (align) {
    TextAlign.CENTER -> AlignKeyword.CENTER
    TextAlign.END -> AlignKeyword.END
    TextAlign.LEFT -> AlignKeyword.LEFT
    TextAlign.RIGHT -> AlignKeyword.RIGHT
    else -> AlignKeyword.START
  }
