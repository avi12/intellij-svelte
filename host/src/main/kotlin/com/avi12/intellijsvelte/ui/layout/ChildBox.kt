package com.avi12.intellijsvelte.ui.layout

import com.avi12.intellijsvelte.ui.layout.flex.AxisMargins
import com.avi12.intellijsvelte.ui.style.Size
import com.avi12.intellijsvelte.ui.style.Style
import com.avi12.intellijsvelte.ui.text.TextMeasures
import java.awt.Rectangle
import kotlin.math.roundToInt

/** One child of a panel, its style read against the panel's content box. */
internal class ChildBox(
  item: LayoutItem,
  within: Room,
  private val measures: Measures
) : FlowBox {
  private val component = item.component
  private val sizes = StyleSizes(item, within, measures)
  override val style: Style = item.style
  override val horizontal: AxisMargins = sizes.horizontal
  override val vertical: AxisMargins = sizes.vertical

  override fun setWidth(): Int? = sizes.width() ?: ratioWidth()

  // As CSS's automatic minimum, a ratio never cuts the content
  private fun ratioWidth(): Int? {
    val ratio = style.box.aspectRatio ?: return null
    val least = measures.leastOf(component).width
    return sizes.height(least)?.let { (it * ratio).roundToInt().coerceAtLeast(least) }
  }

  override fun setHeight(width: Int): Int? =
    sizes.height(width) ?: style.box.aspectRatio?.let { maxOf((width / it).roundToInt(), naturalHeight(width)) }

  override fun lengthOf(
    size: Size,
    isWidth: Boolean,
    width: Int
  ): Int? =
    when {
      isWidth -> sizes.widthOf(size)
      else -> sizes.heightOf(size, width)
    }

  override fun naturalWidth(): Int = measures.naturalOf(component).width

  override fun naturalHeight(width: Int): Int = measures.heightAt(component, width)

  override fun widthLimits(): Limits =
    limitsOf(sizes.leastWidth(), sizes.mostWidth(), setWidth(), measures.leastOf(component).width.keptBy(style))

  override fun heightLimits(width: Int): Limits =
    limitsOf(
      sizes.leastHeight(width),
      sizes.mostHeight(width),
      setHeight(width),
      measures.leastHeightAt(component, width).keptBy(style)
    )

  override fun baseline(
    width: Int,
    height: Int,
    isLast: Boolean
  ): Int? = measures.baselineOf(component, width, height, isLast)

  override fun place(bounds: Rectangle) {
    component.bounds = bounds
    TextMeasures.takeAllRoom(component)
  }
}

// A child with no minimum keeps its content whole, unless its own size or its maximum is smaller
private fun limitsOf(
  least: Int?,
  most: Int?,
  set: Int?,
  content: Int
): Limits {
  val atMost = most ?: Int.MAX_VALUE
  return Limits(least ?: minOf(content, set ?: Int.MAX_VALUE, atMost), atMost, least != null)
}

// What scrolls, or is cut, does not hold a line open
private fun Int.keptBy(style: Style) = takeUnless { style.box.overflow.isContainer } ?: 0
